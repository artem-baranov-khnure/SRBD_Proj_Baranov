# Backend

ASP.NET Core 8 Web API in the repository root (`SRBD_Proj_Baranov.csproj`). Data access is **Dapper only** (no EF).
All business rules live in the database (see `docs/database.md`); the API is a thin layer that calls tables, views, functions and procedures.

## Run
```
dotnet run --launch-profile http     # http://localhost:5082, Swagger: /swagger
```
Requires the schema deployed on LocalDB (`cd client; npm run db:create`, connection string `ConnectionStrings:Default`). On startup `DataSeeder` fills an **empty** database (no users) when `Seed:Enabled` is true (`appsettings.Development.json`): admin `admin`/`admin123`, players `artem, olena, max, iryna, dmytro, sofia, taras, andriy` with password `player123`, 7 games, 18 sessions. Logins and game names are English; descriptions and notes are Ukrainian.
Session dates are **relative to the seeding day**, so reseed (`npm run db:recreate` + restart the API) shortly before a demo to keep planned sessions in the future.

### Demo data (log in as `artem`, then as `admin`)
| What | Where |
|---|---|
| Stats, most-won game (Catan 2 = Carcassonne 2 wins → tie broken by most recent win → Carcassonne) | Home |
| 2 pending invitations (Azul by sofia, Splendor by olena) → join / decline | Home, bell |
| Ticket to Ride, in progress: artem + olena are editors, all scores set, dmytro invited → finish (invite auto-declined, winner, stats trigger), reopen, demote/promote olena, edit details | artem's open sessions |
| Catan, in progress: artem only editor, max without score, iryna invited, taras declined → finish disabled (2 of 3 players, missing score); re-invite taras fills the last seat; demote/leave as last editor → 50010 | artem's open sessions |
| 7 Wonders, in progress by max: artem is a plain participant → no edit rights, Leave | artem's open sessions |
| Carcassonne, planned (+3 days) by artem, olena invited | artem's open sessions |
| 12 finished sessions: 7-player 7 Wonders (every N-th score), Carcassonne tie (two winners), Ticket to Ride with an auto-declined invite | history, leaderboard |
| Admin: edit any session, every N-th score / recalc winrates panel, users & roles, delete `andriy` (no sessions) or game `Codenames` (unplayed); deleting `artem` or `Catan` → 409 (50018 / 50017) | admin |

## Structure
| Path | Purpose |
|---|---|
| `Program.cs` | DI, JWT bearer, enums as strings in JSON, CORS (`Cors:Origins`), Swagger, seeding |
| `Data/SqlConnectionFactory.cs` | Creates `SqlConnection` from `ConnectionStrings:Default` |
| `Data/UtcDateTimeConverter.cs` | JSON converter: DB times (UTC, no offset) are written with `Z`; incoming times are converted to UTC |
| `Data/PagingExtensions.cs` | `QueryPageAsync` (count + `OFFSET/FETCH` page in one round trip) and `Pick` for whitelisted sort clauses |
| `Data/DataSeeder.cs` | Seeds an empty DB through the repositories (`Seed:*` options in `SeedOptions`, rows as `SeedSession`; seed times are local and converted to UTC) |
| `Middleware/DbExceptionMiddleware.cs` | Converts exceptions to ProblemDetails (first in pipeline) |
| `Auth/JwtOptions.cs`, `Auth/JwtTokenService.cs` | JWT config + token creation (claims: sub, NameIdentifier, Name, Role, `playerId`) |
| `Auth/CurrentUser.cs` | `User.GetPlayerId()`, `IsAdmin()`, `GetSessionActor()` (admin → `null` actor = bypass editor check) |
| `Models/Entities/*.cs` | Read models (property names = SQL column names) + `ParticipationStatus` enum |
| `Models/Requests/*.cs` | Request records with DataAnnotations validation |
| `Models/Queries/*.cs` | List query parameters bound with `[FromQuery]` (`PageQuery` base: `page`, `pageSize`) |
| `Models/Responses/*.cs` | `AuthResponse`, `UserDto`, `WinRateResponse`, `PagedResult<T>` |
| `Repositories/*Repository.cs` | One per area; SQL text, `CommandType.StoredProcedure` for procs, `SELECT dbo.fn_...` for functions |
| `Controllers/*Controller.cs` | Thin controllers |
| `SRBD_Proj_Baranov.http` | Sample request for every endpoint |

Convention: **one type per file**, file named after the type. All model files use the `SRBD_Proj_Baranov.Models` namespace regardless of subfolder.

Package note: `Microsoft.Data.SqlClient` is pinned to 6.1.x — 7+/8.x have no net8.0 build.
Dapper note: enum parameters must be passed as `.ToString()` (Dapper sends enums as ints); reading string columns into enums works.

## Lists: filtering, sorting, paging
All list endpoints filter, sort and page **in SQL**; the client never sorts or filters data itself.
- Query: `page` (1-based, default 1), `pageSize` (default 12, max 100), plus endpoint filters and `sort`.
- Response: `{ items, totalCount, page, pageSize }`.
- `sort` values map to fixed `ORDER BY` clauses in the repository (unknown value = default); user input never reaches the SQL text.

## Auth & permissions
- JWT bearer; global fallback policy requires an authenticated user.
- `[AllowAnonymous]`: `POST /api/auth/login`, `POST /api/auth/register` (creates user + player, role `User`).
- Every user acts as their player (`playerId` claim). Session permissions are checked **in the DB** via the actor parameter: editors of a session may manage it; admins (`Role = Admin`) pass a NULL actor and can manage any session.
- Admin-only: games catalog writes, deleting players, `/api/users/*`, `stats/recalculate-all`. An admin cannot delete their own player or change their own role (400).
- Config: `Jwt:Issuer`, `Jwt:Audience`, `Jwt:Key` (≥ 32 chars), `Jwt:ExpiresMinutes`.
- Login/register response: `{ token, expiresAt, user: { userId, username, role, playerId } }`.

## Error handling (`DbExceptionMiddleware`)
All texts that reach the client are Ukrainian: ProblemDetails titles/details, `ClientErrorMapping` titles (`Program.cs`), DataAnnotations `ErrorMessage`s and DB `THROW` messages.
Responses are `application/problem+json` (`title`, `status`, `detail`, `instance`, `sqlErrorNumber`).
| Source | HTTP |
|---|---|
| `SqlException` 50020 (not an editor) | 403 |
| `SqlException` 50001/50002/50004 (not found) | 404 |
| `SqlException` 50015/50017/50018 (handled duplicate / in-use errors) | 409 |
| `SqlException` 50000–50099 (custom `THROW`) | 400, `detail` = DB message |
| 2627 / 2601 unique violation | 409 |
| 547 FK / CHECK violation | 409 |
| other `SqlException` / any exception | 500 (message only in Development) |

## Endpoints (all under `/api`)
| Method & route | Who | DB object |
|---|---|---|
| POST `auth/register`, POST `auth/login` | anon | `usp_RegisterUser`, `AppUsers` |
| GET `auth/me` | any | `AppUsers` |
| GET `users?search=&role=` (paged), POST `users`, PUT `users/{id}/role` | Admin | `AppUsers`, `usp_RegisterUser` |
| GET `players?search=&sort=name\|winRate\|wins\|games&exclude=1&exclude=2` (paged), GET `players/{id}` | any | `Players` + `AppUsers` (name) |
| PUT `players/{id}` `{username}` (rename = change username) | self / Admin | `AppUsers` |
| DELETE `players/{id}` | Admin | `usp_DeletePlayer` (cascades the account; 409 if the player has sessions) |
| GET `players/{id}/most-won-game` (204 if none) | any | `fn_GetPlayerMostWonGameId` |
| GET `players/{id}/history?gameId=&result=all\|won\|lost\|open\|planned` (paged) | any | `fn_GetPlayerHistory` |
| GET `players/{id}/games` (games the player took part in) | any | `Games` + `fn_GetPlayerHistory` |
| GET `players/{id}/winrate?gameId=` | any | `fn_GetPlayerWinRate` |
| GET `games?search=&players=&sort=name\|popular\|recent` (paged, with sessionCount, lastPlayedAt; `players=6` = 6+) | any | `Games` |
| GET `games/lookup` (all games, for selects), GET `games/{id}` | any | `Games` |
| POST/PUT `games[/{id}]` | Admin | `Games` |
| DELETE `games/{id}` | Admin | `usp_DeleteGame` (409 if the game has sessions) |
| GET `games/{id}/leaderboard` | any | `fn_GetGameLeaderboard` |
| GET `invitations` | any (own) | `fn_GetPlayerInvitations` |
| GET `sessions?gameId=&status=Planned\|InProgress\|Finished\|Open&playerId=&mine=&search=&sort=newest\|oldest\|upcoming\|status\|game\|players` (paged) | any | `vw_SessionSummary` (Planned = not started yet, Open = not finished) |
| GET `sessions/{id}` (participants ordered and ranked with `place`, + `myStatus`, `canEdit`) | any | `vw_SessionSummary` + participants |
| POST `sessions` `{gameId, invitePlayerIds[], playedAt?, notes?}` | any (becomes Editor) | `usp_CreateSession` |
| PUT `sessions/{id}` `{playedAt, notes}` | editor | `usp_UpdateSessionDetails` |
| DELETE `sessions/{id}` | editor | `usp_DeleteSession` |
| POST `sessions/{id}/invites` `{playerId}` | editor | `usp_InvitePlayer` |
| POST `sessions/{id}/respond` `{accept}` | invitee | `usp_RespondToInvitation` |
| POST `sessions/{id}/leave` | participant | `usp_LeaveSession` |
| DELETE `sessions/{id}/participants/{playerId}` | editor | `usp_RemoveParticipant` (+ last-editor trigger) |
| PUT `sessions/{id}/participants/{playerId}/score` `{score}` | editor | `usp_SetParticipantScore` |
| PUT `sessions/{id}/participants/{playerId}/status` `{participationStatus: Participant|Editor}` | editor | `usp_SetParticipationStatus` |
| POST `sessions/{id}/finish` / `reopen` | editor | `usp_FinishSession` / `usp_ReopenSession` |
| POST `sessions/{id}/recalculate-winrates` | any | `usp_RecalculateSessionWinRates` |
| GET `sessions/{id}/game-winrates` | any | `fn_GetSessionWinRates` (per-game winrates) |
| GET `sessions/{id}/every-nth-score?step=2` | any | `fn_GetEveryNthPlayerScore`; 400 if not finished / step < 1 |
| GET `stats/players?search=&sort=winRate\|wins\|games&minGames=` (paged leaderboard, `place` = `RANK()` by the sort metric, ranked before search) | any | `vw_PlayerOverallStats` |
| POST `stats/recalculate-all` | Admin | `usp_RecalculateAllStats` |

"editor" = Editor of that session or Admin. Session mutation endpoints return the updated session details.

## Adding a feature
1. Add/alter the DB object in `database/` and redeploy.
2. Add a model in `Models/` (own file), a repository method, a controller action.
3. Add a sample to `SRBD_Proj_Baranov.http` and update this file.
