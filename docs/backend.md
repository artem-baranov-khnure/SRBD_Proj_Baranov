# Backend

ASP.NET Core 8 Web API in the repository root (`SRBD_Proj_Baranov.csproj`). Data access is **Dapper only** (no EF).
All business rules live in the database (see `docs/database.md`); the API is a thin layer that calls tables, views, functions and procedures.

## Run
```
dotnet run --launch-profile http     # http://localhost:5082, Swagger: /swagger
```
Requires the DB deployed (`database/deploy_all.sql`). On startup an Admin user is created from `Seed:AdminUsername/AdminPassword` (`appsettings.Development.json`, default `admin` / `admin123`) if no admin exists.

## Structure
| Path | Purpose |
|---|---|
| `Program.cs` | DI, JWT bearer, CORS (`Cors:Origins`), Swagger with bearer auth, middleware order |
| `Data/SqlConnectionFactory.cs` | Creates `SqlConnection` from `ConnectionStrings:Default` |
| `Middleware/DbExceptionMiddleware.cs` | Converts exceptions to ProblemDetails (first in pipeline) |
| `Auth/JwtTokenService.cs` | `JwtOptions` + token creation (claims: sub, NameIdentifier, Name, Role) |
| `Auth/AdminSeeder.cs` | Seeds first admin (BCrypt hash) |
| `Models/Entities.cs` | Read models mapped by Dapper (property names = SQL column names) |
| `Models/Requests.cs` | Request records with DataAnnotations validation |
| `Repositories/*Repository.cs` | One per area; SQL text, `CommandType.StoredProcedure` for procs, `SELECT dbo.fn_...` for functions |
| `Controllers/*Controller.cs` | Thin controllers |
| `SRBD_Proj_Baranov.http` | Sample request for every endpoint |

Package note: `Microsoft.Data.SqlClient` is pinned to 6.1.x — 7+/8.x have no net8.0 build and throw "not supported on this platform".

## Auth
- JWT bearer; global fallback policy requires an authenticated user.
- `[AllowAnonymous]`: `POST /api/auth/login`, `POST /api/auth/register` (new users get role `User`).
- Writes / recalculations: `[Authorize(Roles = "Admin")]`. Reads: any logged-in user.
- Config: `Jwt:Issuer`, `Jwt:Audience`, `Jwt:Key` (≥ 32 chars, set in Development config), `Jwt:ExpiresMinutes`.
- Response of login/register: `{ token, expiresAt, user: { userId, username, role, playerId, createdAt } }`.

## Error handling (`DbExceptionMiddleware`)
Responses are `application/problem+json` (`title`, `status`, `detail`, `instance`, `sqlErrorNumber`).
| Source | HTTP |
|---|---|
| `SqlException` 50000–50099 (custom `THROW`) | 400, `detail` = DB message |
| 2627 / 2601 unique violation | 409 |
| 547 FK / CHECK violation | 409 |
| other `SqlException` | 500 (message only in Development) |
| any other exception | 500 |
Model validation errors use the default `[ApiController]` 400 ValidationProblemDetails.

## Endpoints (all under `/api`)
| Method & route | Role | DB object |
|---|---|---|
| POST `auth/register`, POST `auth/login` | anon | `AppUsers` |
| GET `auth/me` | any | `AppUsers` |
| GET `users`, PUT `users/{id}/role` | Admin | `AppUsers` |
| GET `players`, GET `players/{id}` | any | `Players` |
| POST/PUT/DELETE `players[/{id}]` | Admin | `Players` |
| GET `players/{id}/most-won-game` (204 if none) | any | `fn_GetPlayerMostWonGameId` (task 2.1) |
| GET `players/{id}/history` | any | `fn_GetPlayerHistory` |
| GET `players/{id}/winrate?gameId=` | any | `fn_GetPlayerWinRate` |
| GET `games`, GET `games/{id}` | any | `Games` |
| POST/PUT/DELETE `games[/{id}]` | Admin | `Games` |
| GET `games/{id}/leaderboard` | any | `fn_GetGameLeaderboard` |
| GET `sessions?gameId=&status=` , GET `sessions/{id}` | any | `vw_SessionSummary` + participants |
| POST `sessions` `{gameId, playerIds[], playedAt?, notes?}` | Admin | `usp_CreateGameSession` |
| PUT `sessions/{id}` `{playedAt, notes}` | Admin | `GameSessions` |
| DELETE `sessions/{id}` | Admin | `usp_DeleteSession` |
| POST `sessions/{id}/participants` `{playerId, score?}` | Admin | `usp_AddParticipant` |
| PUT `sessions/{id}/participants/{playerId}` `{score}` | Admin | `usp_SetParticipantScore` |
| DELETE `sessions/{id}/participants/{playerId}` | Admin | `usp_RemoveParticipant` + trigger (task 2.4) |
| POST `sessions/{id}/finish` / `reopen` | Admin | `usp_FinishSession` / `usp_ReopenSession` |
| POST `sessions/{id}/recalculate-winrates` | Admin | `usp_RecalculateWinratesForSession` (task 2.2) |
| GET `sessions/{id}/every-nth-score?step=2` | any | `fn_GetEveryNthPlayerScore` (task 2.3); 400 if not finished / step < 1 |
| GET `stats/players` | any | `vw_PlayerOverallStats` |
| POST `stats/recalculate-all` | Admin | `usp_RecalculateAllStats` |

Session mutation endpoints return the updated session details.

## Adding a feature
1. Add/alter the DB object in `database/` and redeploy.
2. Add a model in `Models/`, a repository method, a controller action.
3. Add a sample to `SRBD_Proj_Baranov.http` and update this file.
