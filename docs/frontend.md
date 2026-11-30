# Frontend

Angular 22 (standalone components, signals, zoneless) + Angular Material, in `client/`.
Every backend endpoint is reachable from the UI.

## Run
```
cd client
npm install
npm start          # http://localhost:4200, expects API at http://localhost:5082
npm run build      # output: client/dist/client
```
API base URL: `src/app/api/api.config.ts`. The API allows CORS from `http://localhost:4200` (`Cors:Origins` in `appsettings.json`).

## Structure (`client/src/app`)
| Path | Purpose |
|---|---|
| `app.ts/.html/.scss` | Shell: toolbar + sidenav (only when logged in), router outlet |
| `app.routes.ts` | Lazy routes; all except `/login` behind `authGuard`, `/users` behind `adminGuard` |
| `app.config.ts` | Router (with component input binding), HttpClient + interceptors |
| `api/models.ts` | TypeScript interfaces matching API JSON (camelCase) |
| `api/*.api.ts` | One injectable per backend area (`PlayersApi`, `GamesApi`, `SessionsApi`, `StatsApi`, `UsersApi`) |
| `core/auth.service.ts` | Login/register/logout, JWT + user kept in signals and `localStorage` (`bgt_auth`), `isAdmin` |
| `core/interceptors.ts` | `authInterceptor` adds Bearer token; `errorInterceptor` shows ProblemDetails `detail` in a snackbar, logs out on 401, then completes the request without emitting |
| `core/guards.ts` | `authGuard`, `adminGuard` |
| `shared/confirm-dialog.ts` | Confirm dialog + `confirm()` helper |
| `pages/*` | Feature pages (below) |
| `src/styles.scss` | Material theme (`mat.theme`) + shared utility classes (`page-header`, `cards`, `clickable`, `status-*`) |

Because `errorInterceptor` swallows errors, page code only handles success (`subscribe(next)`); use `finalize` for cleanup that must run on failure too.

## Pages → endpoints
| Route | Page | Uses |
|---|---|---|
| `/login` | Login / Register tabs | `auth/login`, `auth/register` |
| `/sessions` | Filterable list, "New session" dialog (admin) | `GET sessions`, `POST sessions` |
| `/sessions/:id` | Details edit, participants (score edit/add/remove), Finish/Reopen/Delete, Recalculate winrates (2.2), Every N-th score (2.3); removing the last participant shows the trigger error (2.4) | all `sessions/{id}/*` |
| `/players` | List + create/edit/delete dialogs (admin) | `players` CRUD |
| `/players/:id` | Totals, most won game (2.1), win rate by game, history | `most-won-game`, `winrate`, `history` |
| `/games` | List + create/edit/delete dialogs (admin) | `games` CRUD |
| `/games/:id` | Leaderboard, link to filtered sessions | `games/{id}/leaderboard` |
| `/stats` | Overall player stats, "Recalculate all" (admin) | `stats/players`, `stats/recalculate-all` |
| `/users` | Role management (admin) | `users`, `users/{id}/role` |

Admin-only controls are hidden with `auth.isAdmin()`; the API enforces roles regardless.

## Conventions
- Components are standalone with inline templates (session detail uses `session-detail.html`).
- State in `signal`s; data loaded in `ngOnInit` via the API services.
- Route params arrive as `input()` (`id`, `gameId` query param).
- Keep comments minimal.
