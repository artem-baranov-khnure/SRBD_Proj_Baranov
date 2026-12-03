# Database

MSSQL database `BoardGameTracker` on **LocalDB** (`(localdb)\MSSQLLocalDB`). All objects are defined in `database/*.sql`; this is the source of truth.
Scripts are plain `CREATE` statements and assume the database is empty: to change anything, drop the database and deploy again.

## Settings
`ANSI_NULLS` and `QUOTED_IDENTIFIER` are not set in the scripts. Both are ON by default in SSMS and in .NET (SqlClient) connections.
`sqlcmd` is the exception: it turns `QUOTED_IDENTIFIER` OFF unless you pass `-I`. Filtered indexes need it ON, and procedures keep the value they were created with, so always run `sqlcmd` with `-I`.

## Scripts (run in order)
| File | Purpose |
|---|---|
| `01_tables.sql` | Database + tables + PK/FK/CHECK/UNIQUE/DEFAULT |
| `02_indexes.sql` | Non-clustered indexes |
| `03_views.sql` | Views |
| `04_scalar_functions.sql` | Scalar functions |
| `05_table_functions.sql` | Table-valued functions |
| `06_procedures.sql` | Stored procedures |
| `07_triggers.sql` | Triggers |
| `deploy_all.sql` | SQLCMD `:r` of 01–07 (schema only, no data) |
| `reset_database.sql` | Drops the database if it exists |
| `demo.sql` | Demo calls for the variant tasks and all triggers on the seeded data (not part of deploy); reopens and re-finishes session 6, the trigger errors change nothing |

npm scripts in `client/` (they run `sqlcmd` from the repository root):
```
npm run db:create      # deploy_all.sql
npm run db:drop        # reset_database.sql
npm run db:recreate    # drop + create
```
Sample data is **not** in SQL: the API seeds an empty database on startup (`Data/DataSeeder.cs`) through the repositories, so seeding runs through the same procedures and triggers as the app.

## Schema
```
Games 1───* Sessions 1───* SessionParticipants *───1 Players 1───1 AppUsers
  │             │ CreatedByPlayerId ─────────────────────────┘ │
  │             └ (CASCADE to participants on delete)          │
  └──────────* PlayerGameStats *───────────────────────────────┘
Sessions ··· SessionAudit (filled by trigger, no FK so history survives deletes)
```
| Table | Key columns |
|---|---|
| `Players` | PlayerId, GamesPlayed, Wins, WinRate (cached totals, maintained by `usp_RecalculatePlayerStats`) |
| `AppUsers` | UserId, Username (unique), PasswordHash (BCrypt, made by API), UserRole (`Admin`/`User`), PlayerId (unique, NOT NULL, cascade) |
| `Games` | GameId, Name (unique), MinPlayers, MaxPlayers, Description |
| `Sessions` | SessionId, GameId, CreatedByPlayerId, PlayedAt, SessionStatus (`InProgress`/`Finished`), FinishedAt (set iff Finished), Notes |
| `SessionParticipants` | (SessionId, PlayerId), ParticipationStatus, InvitedByPlayerId, Score, IsWinner |
| `PlayerGameStats` | (PlayerId, GameId), GamesPlayed, Wins, WinRate — cached; rows exist only when GamesPlayed > 0 |
| `SessionAudit` | AuditId, SessionId, Operation (`Insert`/`Update`/`Delete`), ChangedAt |

Every user is a player: `usp_RegisterUser` creates the `Players` row and the `AppUsers` row together. A player's display name is `AppUsers.Username`.

### Participation status (`SessionParticipants.ParticipationStatus`)
| Value | Meaning |
|---|---|
| `Invited` | Invitation pending; reserves a seat; no score |
| `Declined` | Invitation declined (or auto-declined when the session finished); no seat, no score; can be re-invited |
| `Participant` | Plays; has a score; counts toward stats |
| `Editor` | Same as Participant **plus** may edit the session (invite/remove players, set scores, change roles, edit details, finish/reopen/delete) |

"Active" = `Participant` or `Editor`; every stats calculation filters on active rows.
`CK_SessionParticipants_ActiveOnly` forbids Score/IsWinner on non-active rows.

### Session status
`Sessions.SessionStatus` stores `InProgress` / `Finished`. `vw_SessionSummary` (and the functions built on it) returns a derived `SessionStatus`: an `InProgress` session whose `PlayedAt` is in the future is reported as **`Planned`**. All timestamps are stored in **UTC** (`SYSUTCDATETIME()`).

### Naming
- Tables are plural nouns; keys are `<Entity>Id`; role FKs to a player are `<Role>PlayerId` (`CreatedByPlayerId`, `InvitedByPlayerId`).
- Columns avoid T-SQL/ODBC keywords (`SessionStatus`, `UserRole`, `Operation`, `Place` instead of `Status`, `Role`, `Action`, `Position`).
- Stats use the same column names everywhere: `GamesPlayed`, `Wins`, `Losses`, `WinRate`; rank columns are called `Place`.
- Constraints: `PK_/FK_/UQ_/CK_/DF_<Table>_<Column or meaning>`; indexes `IX_<Table>_<Columns or filter>`.
- Code objects: `vw_` views, `fn_` functions, `usp_` procedures, `trg_<Table>_<Purpose>` triggers.

WinRate values are percentages `DECIMAL(5,2)` (0–100). Only `Finished` sessions count toward stats.

## Views
- `vw_SessionSummary` — session + GameName, derived SessionStatus, Min/MaxPlayers, CreatedByUsername, ParticipantCount, InvitedCount, TopScore, PlayerNames, WinnerNames (one grouped pass over participants).
- `vw_PlayerGameResults` — **live** GamesPlayed/Wins/WinRate per player and game from finished sessions. The single source for every stats calculation.
- `vw_PlayerOverallStats` — cached player totals, Losses, DistinctGamesPlayed.

## Functions
| Object | Type | Notes |
|---|---|---|
| `fn_GetPlayerMostWonGameId(@PlayerId)` → INT | scalar | Game with most wins; ties → most recently played win, then lower GameId; NULL if no wins |
| `fn_GetPlayerWinRate(@PlayerId, @GameId = NULL)` → DECIMAL | scalar | Live, from `vw_PlayerGameResults`; NULL game = overall |
| `fn_GetSessionParticipantCount(@SessionId)` → INT | scalar | Active participants |
| `fn_IsSessionEditor(@SessionId, @PlayerId)` → BIT | scalar | Used for permission checks |
| `fn_GetPlayerHistory(@PlayerId)` | inline TVF | Sessions the player is active in (from `vw_SessionSummary`) |
| `fn_GetPlayerInvitations(@PlayerId)` | inline TVF | Pending invitations in unfinished sessions |
| `fn_GetGameLeaderboard(@GameId)` | inline TVF | `Place` = `RANK()` by WinRate, Wins from PlayerGameStats |
| `fn_GetSessionWinRates(@SessionId)` | inline TVF | Live per-game winrate of each active player of the session |
| `fn_GetEveryNthPlayerScore(@SessionId, @Step)` | multi-statement TVF, **cursor** | Active players ordered by Score DESC; returns places Step, 2·Step, … Empty if not Finished or Step < 1 |

## Procedures
`@ActorPlayerId` = the player performing the action. Editor-only procedures call `usp_AssertSessionEditable`, which throws 50020 unless the actor is an Editor. `NULL` actor = trusted caller (the API passes NULL for admins).

Atomicity: every procedure runs with `SET XACT_ABORT ON`; procedures that write more than once wrap the writes in a transaction inside `TRY/CATCH` that rolls back and re-throws, so a failure never leaves partial data or an open transaction, even when the caller has its own `TRY/CATCH`.

| Procedure | Notes |
|---|---|
| `usp_RegisterUser @Username, @PasswordHash, @UserRole` | Creates Player + AppUser; returns the user row. **Handles** duplicate username (2601/2627) → 50015 |
| `usp_DeletePlayer @PlayerId` | **Handles** FK violation 547 → 50018 (player has sessions) |
| `usp_DeleteGame @GameId` | **Handles** FK violation 547 → 50017 (game has sessions) |
| `usp_RecalculatePlayerStats @PlayerId = NULL` | Rebuilds PlayerGameStats rows from `vw_PlayerGameResults` and the Players totals (DELETE + INSERT + UPDATE). NULL = all players |
| `usp_RecalculateAllStats` | Calls the above for everyone; returns `vw_PlayerOverallStats` |
| `usp_RecalculateSessionWinRates @SessionId` | **Cursor** over the session's players → `usp_RecalculatePlayerStats`; returns their winrates |
| `usp_AssertSessionEditable @SessionId, @ActorPlayerId = NULL, @RequireInProgress = 1` | 50001 / 50020 / 50005 |
| `usp_CreateSession @GameId, @CreatedByPlayerId, @InvitePlayerIds ('2,3'), @PlayedAt, @Notes` | Creator = Editor, invitees = Invited; returns SessionId. Player limit enforced by trigger |
| `usp_UpdateSessionDetails @SessionId, @PlayedAt, @Notes, @ActorPlayerId` | Editor; allowed on finished sessions |
| `usp_InvitePlayer @SessionId, @PlayerId, @ActorPlayerId, @InvitedByPlayerId = NULL` | Editor; new row or Declined → Invited; inviter defaults to the actor (the API passes the admin's own player) |
| `usp_RespondToInvitation @SessionId, @PlayerId, @Accept` | Invited → Participant/Declined |
| `usp_LeaveSession @SessionId, @PlayerId` | Active player removes themself (last editor blocked by trigger) |
| `usp_RemoveParticipant @SessionId, @PlayerId, @ActorPlayerId` | Editor; removes any row (also cancels invites) |
| `usp_SetParticipationStatus @SessionId, @PlayerId, @ParticipationStatus, @ActorPlayerId` | Editor; Participant ↔ Editor |
| `usp_SetParticipantScore @SessionId, @PlayerId, @Score, @ActorPlayerId` | Editor; active players only |
| `usp_FinishSession @SessionId, @ActorPlayerId` | Editor; needs MinPlayers active + all scores; pending invites → Declined; winners = top score (ties allowed) |
| `usp_ReopenSession @SessionId, @ActorPlayerId` | Editor; Finished → InProgress, clears winners |
| `usp_DeleteSession @SessionId, @ActorPlayerId` | Editor; deletes (cascade); stats are recalculated by `trg_Sessions_RecalculateStats` |

## Triggers
| Trigger | Kind | Notes |
|---|---|---|
| `trg_SessionParticipants_KeepLastEditor` (AFTER UPDATE, DELETE) | business rule | 50010 if an existing session would be left without an Editor (delete, leave, demotion). Whole-session deletes pass: the parent row is already gone during the cascade |
| `trg_SessionParticipants_MaxPlayers` (AFTER INSERT, UPDATE) | business rule | 50013 if non-declined rows (active + invited) > Games.MaxPlayers; checked only for sessions where a seat was taken (new row or Declined → other), so lowering a game's MaxPlayers never blocks score/role edits |
| `trg_Sessions_RecalculateStats` (AFTER UPDATE, DELETE) | computed columns | Collects affected players into a table variable, then a **cursor** → `usp_RecalculatePlayerStats`. Update: players of sessions that became / stopped being Finished or changed GameId while Finished. Delete of Finished sessions: participants are already gone (cascade), so everyone with cached stats in those games. Keeps Players / PlayerGameStats in sync for any statement |
| `trg_Sessions_Audit` (AFTER INSERT, UPDATE, DELETE) | audit | One `SessionAudit` row per affected session (`inserted FULL JOIN deleted`) |

All triggers are set-based over `inserted`/`deleted` (or loop over every affected player), so multi-row statements are handled: e.g. a single `DELETE`/`UPDATE` touching several sessions is rejected if any of them would lose its last editor or exceed MaxPlayers, and stats stay correct after multi-row reopen/delete.

## Custom error numbers (`THROW`)
Error messages are Ukrainian (`N'...'` literals); scripts are UTF-8, so `sqlcmd` needs `-f 65001`.
The API maps 50020 → 403, 50001/50002/50004 → 404, 50015/50017/50018 → 409, other 50000–50099 → 400, always with the DB message.
| # | Meaning |
|---|---|
| 50001 | Game session not found |
| 50002 | Game not found |
| 50004 | Player not found |
| 50005 | Session finished, cannot be modified |
| 50006 | Player already invited or playing |
| 50007 | Player is not an active participant |
| 50008 | Not enough players to finish |
| 50010 | Cannot remove the last editor (trigger) |
| 50011 | Missing scores when finishing |
| 50012 | Session not finished (reopen) |
| 50013 | Max players exceeded (trigger) |
| 50014 | No pending invitation |
| 50015 | Username already taken (handled 2601/2627) |
| 50016 | Status must be Participant or Editor |
| 50017 | Game has sessions, cannot be deleted (handled 547) |
| 50018 | Player has sessions, cannot be deleted (handled 547) |
| 50020 | Actor is not an editor of the session |

Built-in errors the API also maps: 2627/2601 unique violation → 409, 547 FK/CHECK violation → 409.
