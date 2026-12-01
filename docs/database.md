# Database

MSSQL database `BoardGameTracker`. All objects are defined in `database/*.sql`; this is the source of truth.
Scripts are idempotent (`IF OBJECT_ID ... IS NULL` for tables, `CREATE OR ALTER` for code, `DROP INDEX IF EXISTS` before recreating indexes).
Table changes are not migrated in place: after changing `01_tables.sql`, reset and redeploy.
Every script starts with `SET QUOTED_IDENTIFIER ON` (required by filtered indexes) — always run `sqlcmd` with `-I`.

## Scripts (run in order)
| File | Purpose |
|---|---|
| `00_create_database.sql` | Create DB if missing |
| `01_tables.sql` | Tables + PK/FK/CHECK/UNIQUE/DEFAULT |
| `02_indexes.sql` | Non-clustered indexes |
| `03_views.sql` | Views |
| `04_scalar_functions.sql` | Scalar functions |
| `05_table_functions.sql` | Table-valued functions |
| `06_procedures.sql` | Stored procedures |
| `07_triggers.sql` | Triggers |
| `09_tests.sql` | Demo/test queries; mutations are rolled back. Needs the backend seed |
| `deploy_all.sql` | SQLCMD `:r` of 00–07 (schema only, no data) |
| `reset_database.sql` | Drops the DB |

Sample data is **not** in SQL: the API seeds an empty database on startup (`Data/DataSeeder.cs`) through the repositories, so seeding runs through the same procedures and triggers as the app.

```
sqlcmd -S localhost -E -C -I -b -i database/reset_database.sql
sqlcmd -S localhost -E -C -I -b -i database/deploy_all.sql
dotnet run --launch-profile http          # seeds on first start
sqlcmd -S localhost -E -C -I -W -i database/09_tests.sql
```
Run from the repository root (`:r` paths are relative to the working directory).

## Schema
```
Games 1───* Sessions 1───* SessionParticipants *───1 Players 1───1 AppUsers
  │             │ CreatedByPlayerId ─────────────────────────┘ │
  │             └ (CASCADE to participants on delete)          │
  └──────────* PlayerGameStats *───────────────────────────────┘
```
| Table | Key columns |
|---|---|
| `Players` | PlayerId, GamesPlayed, Wins, WinRate (cached, maintained by procs) |
| `Games` | GameId, Name (unique), MinPlayers, MaxPlayers, Description |
| `Sessions` | SessionId, GameId, CreatedByPlayerId, PlayedAt, Status (`InProgress`/`Finished`), FinishedAt (set iff Finished), Notes |
| `SessionParticipants` | (SessionId, PlayerId), **ParticipationStatus**, InvitedByPlayerId, Score, IsWinner |
| `PlayerGameStats` | (PlayerId, GameId), GamesPlayed, Wins, WinRate — rows exist only when GamesPlayed > 0 |
| `AppUsers` | UserId, Username (unique), PasswordHash (BCrypt, made by API), Role (`Admin`/`User`), PlayerId (unique, NOT NULL, cascade) |

Every user is a player: `usp_RegisterUser` creates the `Players` row and the `AppUsers` row together. A player's display name is `AppUsers.Username` (there is no separate nickname); `AppUsers.CreatedAt` is the join date.

### Participation status (`SessionParticipants.ParticipationStatus`)
One enum per participation row (`CK_SessionParticipants_ParticipationStatus`):
| Value | Meaning |
|---|---|
| `Invited` | Invitation pending; reserves a seat; no score |
| `Declined` | Invitation declined (or auto-declined when the session finished); no seat, no score; can be re-invited |
| `Participant` | Plays; has a score; counts toward stats |
| `Editor` | Same as Participant **plus** may edit the session (invite/remove players, set scores, change roles, edit details, finish/reopen/delete) |

"Active" = `Participant` or `Editor`; every stats calculation filters on active rows.
`CK_SessionParticipants_ActiveOnly` forbids Score/IsWinner on non-active rows.
Flow: creator → `Editor`; invitees → `Invited` → (`Participant` | `Declined`); editors can promote/demote between `Participant` and `Editor`.

### Session status
`Sessions.Status` stores `InProgress` / `Finished`. `vw_SessionSummary` and `fn_GetPlayerHistory` return a derived status: an `InProgress` session whose `PlayedAt` is later than `SYSUTCDATETIME()` (it has not started yet) is reported as **`Planned`**. All timestamps (`PlayedAt`, `FinishedAt`, `AppUsers.CreatedAt`) are stored in **UTC** (`SYSUTCDATETIME()`); the API marks them as UTC and the client converts to and from the user's time zone. Planned sessions behave like in-progress ones (invites, editing, finishing).

### Naming
- Tables are plural nouns; keys are `<Entity>Id`; foreign keys to a player that describe a role are `<Role>PlayerId` (`CreatedByPlayerId`, `InvitedByPlayerId`).
- Two different enums are kept apart by name: `Sessions.Status` (session lifecycle) and `SessionParticipants.ParticipationStatus` (a player's part in it).
- Stats use the same column names everywhere: `GamesPlayed`, `Wins`, `Losses`, `WinRate`; rank columns are called `Place`.
- Constraints: `PK_/FK_/UQ_/CK_/DF_<Table>_<Column or meaning>`; indexes `IX_<Table>_<Columns or filter>`.
- Code objects: `vw_` views, `fn_` functions, `usp_` procedures, `trg_<Table>_<Purpose>` triggers.

WinRate values are percentages `DECIMAL(5,2)` (0–100). Only `Finished` sessions count toward stats.

## Indexes
- `IX_Sessions_GameId_PlayedAt` (GameId, PlayedAt DESC) INCLUDE Status — session lists by game.
- `IX_Sessions_Finished` filtered `Status = 'Finished'` — stats calculations.
- `IX_Sessions_CreatedBy` filtered `CreatedByPlayerId IS NOT NULL`.
- `IX_SessionParticipants_PlayerId_ParticipationStatus` INCLUDE (Score, IsWinner) — history, winrates, "my sessions".
- `IX_SessionParticipants_Invited` filtered `ParticipationStatus = 'Invited'` — a player's pending invitations.
- `IX_PlayerGameStats_GameId_WinRate` — leaderboard.

## Views
- `vw_SessionSummary` — session + GameName, derived Status (see below), Min/MaxPlayers, CreatedByUsername, ParticipantCount (active), InvitedCount, TopScore, PlayerNames, WinnerNames.
- `vw_PlayerOverallStats` — player totals, Losses, WinRate, DistinctGamesPlayed.

## Functions
| Object | Type | Notes |
|---|---|---|
| `fn_GetPlayerMostWonGameId(@PlayerId)` → INT | scalar | **Task 2.1.** Game with most wins; ties → most recent win, then lower GameId; NULL if no wins |
| `fn_GetPlayerWinRate(@PlayerId, @GameId = NULL)` → DECIMAL | scalar | Live calculation; NULL game = overall |
| `fn_GetSessionParticipantCount(@SessionId)` → INT | scalar | Active participants |
| `fn_IsSessionEditor(@SessionId, @PlayerId)` → BIT | scalar | Used for permission checks |
| `fn_GetPlayerHistory(@PlayerId)` | inline TVF | Sessions the player is active in, with ParticipationStatus/score/win |
| `fn_GetPlayerInvitations(@PlayerId)` | inline TVF | Pending invitations in unfinished sessions |
| `fn_GetGameLeaderboard(@GameId)` | inline TVF | `Place` = `RANK()` by WinRate, Wins from PlayerGameStats |
| `fn_GetSessionWinRates(@SessionId)` | inline TVF | **Per-game winrate** of each active player for that session's game, calculated live from finished sessions (shown on the session screen) |
| `fn_GetEveryNthPlayerScore(@SessionId, @Step)` | multi-statement TVF, **cursor** | **Task 2.3.** Active players ordered by Score DESC, PlayerId; returns positions Step, 2·Step, … Empty if not Finished or Step < 1 |

## Procedures
`@ActorPlayerId` = the player performing the action. Editor-only procedures call `usp_AssertSessionEditable`, which throws 50020 unless the actor is an Editor. `NULL` actor = trusted caller (the API passes NULL for admins).

| Procedure | Notes |
|---|---|
| `usp_RegisterUser @Username, @PasswordHash, @Role` | Creates Player + AppUser; returns the user row |
| `usp_AssertSessionEditable @SessionId, @ActorPlayerId, @RequireInProgress = 1` | 50001 / 50020 / 50005 |
| `usp_CreateSession @GameId, @CreatedByPlayerId, @InvitePlayerIds ('2,3'), @PlayedAt, @Notes, @SessionId OUTPUT` | Creator = Editor, invitees = Invited; 1 + invites ≤ MaxPlayers |
| `usp_UpdateSessionDetails @SessionId, @PlayedAt, @Notes, @ActorPlayerId` | Editor; allowed on finished sessions |
| `usp_InvitePlayer @SessionId, @PlayerId, @ActorPlayerId` | Editor; new row or Declined → Invited |
| `usp_RespondToInvitation @SessionId, @PlayerId, @Accept` | The invited player; Invited → Participant/Declined |
| `usp_LeaveSession @SessionId, @PlayerId` | Active player removes themself (last editor blocked by trigger) |
| `usp_RemoveParticipant @SessionId, @PlayerId, @ActorPlayerId` | Editor; removes any row (also cancels invites) |
| `usp_SetParticipantRole @SessionId, @PlayerId, @Role, @ActorPlayerId` | Editor; Participant ↔ Editor |
| `usp_SetParticipantScore @SessionId, @PlayerId, @Score, @ActorPlayerId` | Editor; active players only |
| `usp_FinishSession @SessionId, @ActorPlayerId` | Editor; needs MinPlayers active + all scores; pending invites → Declined; winners = max score (ties allowed) |
| `usp_ReopenSession @SessionId, @ActorPlayerId` | Editor; Finished → InProgress, clears winners |
| `usp_DeleteSession @SessionId, @ActorPlayerId` | Editor; deletes (cascade) and recalculates stats of affected players |
| `usp_RecalculateSessionWinRates @SessionId, @ReturnResult = 1` | **Task 2.2, cursor procedure.** Cursor over all rows of the session → `usp_RecalculatePlayerStats` each |
| `usp_RecalculatePlayerStats @PlayerId, @GameId` | MERGE into PlayerGameStats + refresh Players totals |
| `usp_RecalculateAllStats` | Rebuilds all stats set-based; returns `vw_PlayerOverallStats` |

## Triggers
| Trigger | Notes |
|---|---|
| `trg_SessionParticipants_PreventLastEditorRemoval` (AFTER DELETE, UPDATE) | **Task 2.4, adapted.** Error 50010 if an existing session would be left without an Editor — covers delete, leave and demotion. An editor is also a participant, so the last participant can never be removed either. Whole-session deletes are allowed (parent row already gone during cascade) |
| `trg_SessionParticipants_MaxPlayers` (AFTER INSERT, UPDATE) | Error 50013 if non-declined rows (active + invited) > Games.MaxPlayers |
| `trg_Sessions_AfterStatusChange` (AFTER UPDATE) | Cursor over sessions whose Status changed → `usp_RecalculateSessionWinRates @ReturnResult = 0` |

## Custom error numbers (`THROW`)
The API maps 50020 to HTTP 403, other 50000–50099 to 400 with the message.
| # | Meaning |
|---|---|
| 50001 | Game session not found |
| 50002 | Game not found |
| 50003 | Too many players for the game (create) |
| 50004 | Player(s) not found |
| 50005 | Session finished, cannot be modified |
| 50006 | Player already invited or playing |
| 50007 | Player is not an active participant |
| 50008 | Not enough players to finish |
| 50010 | Cannot remove the last editor (trigger) |
| 50011 | Missing scores when finishing |
| 50012 | Session not finished (reopen) |
| 50013 | Max players exceeded (trigger) |
| 50014 | No pending invitation |
| 50016 | Role must be Participant or Editor |
| 50020 | Actor is not an editor of the session |

Built-in errors the API also maps: 2627/2601 unique violation → 409, 547 FK/CHECK violation → 409.
