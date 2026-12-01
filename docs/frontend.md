# Frontend

Angular 22 (standalone components, signals, zoneless) + Angular Material, in `client/`.
Minimal, flat UI: cards and bordered lists (no data tables), text-first with few icons, one accent colour; every backend endpoint is reachable from the UI.

## Run
```
cd client
npm install
npm start          # http://localhost:4200, expects API at http://localhost:5082
npm run build      # output: client/dist/client
```
API base URL: `src/app/api/api.config.ts`. Dev logins: `admin`/`admin123`, `artem` (or any seeded player)/`player123`.

## Structure (`client/src/app`)
| Path | Purpose |
|---|---|
| `app.ts/.html/.scss` | Shell: top bar (text nav with underlined active link, invitations bell with badge + quick join/decline, user menu) and a single router outlet |
| `app.routes.ts` | Lazy routes; all except `/login` behind `authGuard`, `/users` behind `adminGuard` |
| `app.config.ts` | Router (component input binding), HttpClient + interceptors |
| `api/models.ts` | Interfaces matching API JSON; `ParticipationStatus`, `isActive()` |
| `api/*.api.ts` | One injectable per backend area (`PlayersApi`, `GamesApi`, `SessionsApi` incl. invitations, `StatsApi`, `UsersApi`) |
| `core/auth.service.ts` | Login/register/logout; JWT + user (with `playerId`, `username`) in signals and `localStorage` (`bgt_auth`) |
| `core/invitations.store.ts` | Pending invitations signal (refreshed on login and every navigation), `respond()` |
| `core/interceptors.ts` | `authInterceptor` adds Bearer token; `errorInterceptor` shows ProblemDetails `detail` in a snackbar, logs out on 401, then completes the request without emitting |
| `core/guards.ts` | `authGuard`, `adminGuard` |
| `shared/avatar.ts` | `app-avatar` (initials, colour from name), `app-avatar-stack` |
| `shared/chips.ts` | `app-session-status` (Planned = hollow dot, In progress, Finished), `app-role-chip` (dot + text status label) |
| `shared/player-picker.ts` | Autocomplete + chips multi-select of players (`[(selected)]`, `exclude`, `max`) |
| `shared/session-card.ts` | Session summary card used on Home, Sessions and Game pages |
| `shared/confirm-dialog.ts` | Confirm dialog + `confirm()` helper |
| `pages/sessions/new-session.ts` | `injectNewSession()` → opens the create dialog and navigates to the new session |
| `src/styles.scss` | Minimal Material theme (felt green accent, Instrument Sans, density -2, design tokens `--ink`, `--muted`, `--line`, `--felt`, `--win`) and shared classes: `page`, `back`, `page-header`, `toolbar-row`, `grid`, `tile`, `list`/`list-row`, `stat-tiles`, `pill-*`, `winrate-bar`, `empty` |

Because `errorInterceptor` swallows errors, page code only handles success; use `finalize`/`complete` for cleanup that must run on failure too.

## Pages
| Route | Page |
|---|---|
| `/login` | Log in / create account |
| `/` | Home: my stats (incl. most-won game), invitation cards (Join/Decline), my open sessions, recent results |
| `/sessions` | Search (server-side `search`), Everyone's/Mine, status toggle (All/Planned/In progress/Finished), game filter, sort (newest, oldest, upcoming first = planned soonest on top, status, game, players) |
| `/sessions/:id` | Session screen: role banner (invited → Join/Decline; participant → Leave), editor actions (Invite, Finish with readiness checklist, Reopen, Edit details, Delete), scoreboard with live placement, ± score editing, role menu (make editor / remove), **per-game winrate per player** (`game-winrates`), pending/declined invitations (cancel / invite again), admin-only "Admin tools" panel (every N-th score, recalculate winrates) |
| `/games` | Card grid: search, sort (A–Z / most played / recent), player-count filter, Play → new session; admin add/edit/delete |
| `/games/:id` | Stats, leaderboard, recent sessions, start a session |
| `/players` | Card grid with search and sort (name / win rate / wins / games); admin delete |
| `/players/:id` | Profile, stat tiles, win rate by game (chips → `winrate`), history with game/result filters (incl. Planned); rename (self/admin) |
| `/leaderboard` | Podium + ranked list; rank by win rate/wins/games, minimum games filter, search; admin "Recalculate all" |
| `/users` | Admin: search, role filter, role toggle, create user |

UI permissions mirror the API (`session.canEdit`, `auth.isAdmin()`); the API/DB enforce them regardless.

## Conventions
- Standalone components, mostly inline templates (session detail uses `.html` + `.scss`).
- State in `signal`s / `computed`; filtering and sorting are `computed` over loaded data (sessions search is server-side and debounced).
- Two-way bind form controls to signals with `[ngModel]="x()" (ngModelChange)="x.set($event)"`.
- Route params arrive as `input()` (`id`, `gameId` query param).
- Form fields default to `outline` with dynamic subscript (`MAT_FORM_FIELD_DEFAULT_OPTIONS`); use `class="compact"` (40px) in toolbars and a placeholder instead of a label for search inputs.
- Don't show database object names (functions/procedures) in the UI.
- Keep comments minimal.
