# Database

MSSQL database `BoardGameTracker`. All objects are defined in `database/*.sql`; this is the source of truth.
Scripts are idempotent (`IF OBJECT_ID ... IS NULL` for tables, `CREATE OR ALTER` for code, `DROP INDEX IF EXISTS` for indexes).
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
| `08_seed.sql` | Sample data (skipped if Players not empty) |
| `09_tests.sql` | Demo/test queries; mutations are rolled back |
| `deploy_all.sql` | SQLCMD `:r` of 00–08 |
| `reset_database.sql` | Drops the DB |

```
sqlcmd -S localhost -E -C -I -b -i database/reset_database.sql
sqlcmd -S localhost -E -C -I -b -i database/deploy_all.sql
sqlcmd -S localhost -E -C -I -W -i database/09_tests.sql
```
Run from the repository root (`:r` paths are relative to the working directory).

## Schema
```
Games 1───* GameSessions 1───* SessionParticipants *───1 Players
  │                              (CASCADE on session delete)   │
  └──────────* PlayerGameStats *───────────────────────────────┘
AppUsers *───0..1 Players
```
| Table | Key columns |
|---|---|
| `Players` | PlayerId, Nickname (unique), TotalGames, TotalWins, WinRate (cached, maintained by procs) |
| `Games` | GameId, Name (unique), MinPlayers, MaxPlayers, Description |
| `GameSessions` | SessionId, GameId, PlayedAt, Status (`InProgress`/`Finished`), FinishedAt (set iff Finished), Notes |
| `SessionParticipants` | (SessionId, PlayerId), Score NULL, IsWinner |
| `PlayerGameStats` | (PlayerId, GameId), GamesPlayed, Wins, WinRate, LastRecalculatedAt — rows exist only when GamesPlayed > 0 |
| `AppUsers` | UserId, Username (unique), PasswordHash (BCrypt, made by API), Role (`Admin`/`User`), PlayerId NULL |

WinRate values are percentages `DECIMAL(5,2)` (0–100). Only `Finished` sessions count toward stats.

## Indexes
- `IX_GameSessions_GameId_PlayedAt` (GameId, PlayedAt DESC) INCLUDE Status — session lists by game.
- `IX_GameSessions_Finished` filtered `Status = 'Finished'` (GameId, FinishedAt) — stats calculations.
- `IX_SessionParticipants_PlayerId` INCLUDE (Score, IsWinner) — player history / winrates.
- `IX_PlayerGameStats_GameId_WinRate` — leaderboard.
- `IX_AppUsers_PlayerId` filtered `PlayerId IS NOT NULL`.

## Views
- `vw_SessionSummary` — session + GameName, ParticipantCount, TopScore, Winners (comma list).
- `vw_PlayerOverallStats` — player totals, TotalLosses, WinRate, DistinctGamesPlayed.

## Functions
| Object | Type | Notes |
|---|---|---|
| `fn_GetPlayerMostWonGameId(@PlayerId)` → INT | scalar | **Task 2.1.** Game with most wins; ties → most recent win, then lower GameId; NULL if no wins |
| `fn_GetPlayerWinRate(@PlayerId, @GameId = NULL)` → DECIMAL | scalar | Live calculation; NULL game = overall |
| `fn_GetSessionParticipantCount(@SessionId)` → INT | scalar | |
| `fn_GetPlayerHistory(@PlayerId)` | inline TVF | Sessions of a player with score/win |
| `fn_GetGameLeaderboard(@GameId)` | inline TVF | `RANK()` by WinRate, Wins from PlayerGameStats |
| `fn_GetEveryNthPlayerScore(@SessionId, @Step)` | multi-statement TVF, **cursor** | **Task 2.3.** Participants ordered by Score DESC, PlayerId; returns rows at positions Step, 2·Step, … Empty if session not Finished or Step < 1 |

## Procedures
| Procedure | Notes |
|---|---|
| `usp_RecalculateWinratesForSession @SessionId, @ReturnResult = 1` | **Task 2.2, cursor procedure.** Cursor over session participants → `usp_RecalculatePlayerStats` each. Returns updated stats unless `@ReturnResult = 0` |
| `usp_RecalculatePlayerStats @PlayerId, @GameId` | MERGE into PlayerGameStats + refresh Players totals |
| `usp_RecalculateAllStats` | Rebuilds all stats set-based; returns `vw_PlayerOverallStats` |
| `usp_CreateGameSession @GameId, @PlayerIds ('1,2,3'), @PlayedAt, @Notes, @SessionId OUTPUT` | Validates game, player count range, players exist; returns `SessionId` row |
| `usp_AddParticipant @SessionId, @PlayerId, @Score = NULL` | Only InProgress sessions |
| `usp_SetParticipantScore @SessionId, @PlayerId, @Score` | Only InProgress sessions |
| `usp_RemoveParticipant @SessionId, @PlayerId` | Only InProgress; last participant blocked by trigger |
| `usp_FinishSession @SessionId` | Requires all scores + MinPlayers; winners = max score (ties allowed) |
| `usp_ReopenSession @SessionId` | Finished → InProgress, clears winners |
| `usp_DeleteSession @SessionId` | Deletes (cascade) and recalculates stats of affected players |

## Triggers
| Trigger | Notes |
|---|---|
| `trg_SessionParticipants_PreventLastRemoval` (AFTER DELETE) | **Task 2.4.** Error 50010 if an existing session is left with 0 participants. Whole-session deletes are allowed (parent row is already gone during cascade) |
| `trg_SessionParticipants_MaxPlayers` (AFTER INSERT) | Error 50013 if participants > Games.MaxPlayers |
| `trg_GameSessions_AfterStatusChange` (AFTER UPDATE) | Cursor over sessions whose Status changed → `usp_RecalculateWinratesForSession @ReturnResult = 0` |

## Custom error numbers (`THROW`)
The API maps 50000–50099 to HTTP 400 with the message.
| # | Meaning |
|---|---|
| 50001 | Game session not found |
| 50002 | Game not found |
| 50003 | Player count outside game range |
| 50004 | Player(s) not found |
| 50005 | Session finished, cannot be modified |
| 50006 | Player already in session |
| 50007 | Player not in session |
| 50008 | Not enough participants to finish |
| 50009 | Session already finished |
| 50010 | Cannot remove last participant (trigger) |
| 50011 | Missing scores when finishing |
| 50012 | Session not finished (reopen) |
| 50013 | Max players exceeded (trigger) |

Built-in errors the API also maps: 2627/2601 unique violation → 409, 547 FK/CHECK violation → 409.
