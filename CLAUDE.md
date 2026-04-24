# CLAUDE.md

Guidance for Claude Code working in this repository.

## Project Overview

**FieldEx** — field sales management SaaS (Involves Stage competitor). Tracks mercaderistas, points of sale (PDVs), visits, surveys, goals, and products. Multi-tenant, role-based access: Director > Supervisor > Mercaderista.

## Commands

### Backend (.NET 9 — run from `backend/`)
```bash
dotnet run --project src/wonderd3v.Web --launch-profile http  # http://localhost:5000, Swagger at /swagger
dotnet test
dotnet test tests/wonderd3v.UnitTests
dotnet test tests/wonderd3v.IntegrationTests
dotnet test tests/wonderd3v.FunctionalTests

# EF Core migration (from backend/src/wonderd3v.Web/)
dotnet ef migrations add MIGRATIONNAME -c AppDbContext -p ../wonderd3v.Infrastructure/wonderd3v.Infrastructure.csproj -s wonderd3v.Web.csproj -o Data/Migrations
dotnet ef database update -c AppDbContext -p ../wonderd3v.Infrastructure/wonderd3v.Infrastructure.csproj -s wonderd3v.Web.csproj
```

### Frontend (React 19 + Vite — run from `frontend/`)
```bash
npm run dev       # http://localhost:5173
npm run build     # TypeScript check + production build
npm run lint
```

### Mobile (React Native + Expo SDK 54 — run from `mobile/`)
```bash
npx expo start            # Metro bundler — scan QR with Expo Go (Android) or press 'a' for emulator
npx expo start --android  # Launch directly on Android emulator

# Build APK for sideload (requires EAS account):
eas build -p android --profile preview
```

**Demo creds (mercaderista only):** `ana.rodriguez` / `123456`

**Physical device setup:** Copy `.env.example` → `.env`, set `API_BASE_URL` to your LAN IP.
Android emulator uses `10.0.2.2` by default (already in `app.json` extra).

### Infrastructure
```bash
docker compose up   # PostgreSQL — auto-migrates and seeds on backend startup
```

## Architecture

### Backend — Clean Architecture (Ardalis template)

```
backend/src/
├── wonderd3v.Core           # Domain models, interfaces — no external deps
│   └── FieldExAggregate/    # Tenant, User, PointOfSale, Product, Visit, Survey, Goal
├── wonderd3v.Infrastructure # EF Core (PostgreSQL/Npgsql), AppDbContext, FieldExSeedData.cs
│   └── Data/Migrations/     # Single migration: 20260410122530_InitialCreate
├── wonderd3v.UseCases       # MediatR (legacy, minimal use)
└── wonderd3v.Web            # FastEndpoints API, JWT, Program.cs
    └── FieldEx/             # Auth/ Dashboard/ Goals/ Itineraries/ Monitor/ PDVs/ Products/ Surveys/ Users/ Visits/ Coverage/
```

**Key conventions:**
- All endpoints under `backend/src/wonderd3v.Web/FieldEx/` grouped by feature
- Routes prefixed `/api/fieldex/`
- Auth: `Claims("tenantId")` on every protected endpoint; `Roles("Director","Supervisor")` for write operations
- JWT: issuer/audience = `"fieldex"`, key from `Jwt:Key` (default `"fieldex-super-secret-key-change-in-prod-2024"`)
- CORS allows `localhost:5173` and `localhost:3000`
- `TreatWarningsAsErrors=true` in all projects — fix all warnings, zero tolerance
- Enum deserialization in FastEndpoints is enabled (fix applied in bff282e)

### Mobile — React Native + Expo SDK 54

```
mobile/
├── app/
│   ├── _layout.tsx           # Root: QueryClient + SafeArea + AuthProvider + NavigationGuard
│   ├── index.tsx             # Route guard → /login or /(tabs)/visits
│   ├── login.tsx             # Login screen (Mercaderista only — rejects Director/Supervisor)
│   └── (tabs)/
│       ├── _layout.tsx       # Tab bar + logout button
│       ├── visits.tsx        # Today's visits list (FlatList + pull-to-refresh)
│       └── visit/[id].tsx    # Visit detail: Detalles tab + Tareas tab
├── components/
│   ├── TaskList.tsx          # Renders VisitTask[] for a visit
│   ├── TaskRow.tsx           # One task: Checklist/Numeric/Text/Photo inputs + complete button
│   ├── PhotoCapture.tsx      # Camera + gallery upload; thumbnail grid with delete
│   ├── AuthedImage.tsx       # expo-image with Authorization header (for /uploads/* JWT guard)
│   ├── VisitCard.tsx         # Visit row in list
│   ├── StatusPill.tsx        # Status badge (visit + task statuses)
│   ├── PrimaryButton.tsx     # Loading/disabled button
│   └── ConnectivityBanner.tsx # Error banner + retry
└── lib/
    ├── api.ts                # axios client + mercaderista API functions + types
    ├── auth.ts               # SecureStore helpers (token + user)
    ├── authContext.tsx       # AuthContext: token, user, login, logout
    ├── queryClient.ts        # QueryClient (retry:1, no windowFocus refetch)
    └── env.ts                # API_BASE_URL from app.json extra (or 10.0.2.2 default)
```

**Key conventions:**
- Auth stored in `expo-secure-store` (key: `fieldex.jwt`, `fieldex.user`)
- Login rejects non-Promoter roles with explicit error message
- Today's date always passed explicitly as `?date=YYYY-MM-DD` (avoids server timezone drift)
- Photo uploads: `FormData` with field name `file`, one photo per request
- Authenticated images: `expo-image` with `headers: { Authorization }` prop
- NativeWind v4 (Tailwind v3.4) for styling — use `className` props on all RN elements
- `NavigationGuard` in `_layout.tsx` watches `token` + `loading` and redirects appropriately
- Mercaderistas NEVER use the web frontend — mobile is the only client for field flows

### Frontend — React 19 + TypeScript + Vite

```
frontend/src/
├── lib/api.ts      # ALL API calls + ALL shared TypeScript types (single source of truth)
├── pages/          # One file per route (see page inventory below)
├── components/     # Layout.tsx (sidebar shell)
└── main.tsx        # Router setup (React Router)
```

**Key conventions:**
- All API functions and types in `src/lib/api.ts` — never scatter types across pages
- State via React Query (`@tanstack/react-query`) — invalidate on mutations
- Auth in `localStorage`: keys `token` and `user`
- Axios base URL `/api/fieldex` — Vite proxies to `localhost:5000`
- Tailwind CSS v4 with `@tailwindcss/vite` plugin — no `tailwind.config.js`
- Derive selected item from query cache by id (not separate state) to prevent stale state
- Remount forms on mode switch (create vs edit) to clear stale field values

## Implemented API Endpoints

| Method | Route | Roles | Notes |
|--------|-------|-------|-------|
| POST | `/auth/login` | public | Returns JWT |
| GET | `/tenants` | public | For SelectEnvironment page |
| GET | `/dashboard` | any | Stats summary |
| GET | `/pdvs` | any | |
| GET | `/pdvs/{id}` | any | |
| POST | `/pdvs` | any | |
| PUT | `/pdvs/{id}` | any | |
| DELETE | `/pdvs/{id}` | any | |
| GET | `/users` | any | |
| POST | `/users` | Dir/Sup | |
| PUT | `/users/{id}` | Dir/Sup | |
| GET | `/products` | any | |
| POST | `/products` | Dir/Sup | |
| PUT | `/products/{id}` | Dir/Sup | |
| PATCH | `/products/{id}/toggle-active` | Dir/Sup | |
| GET | `/visits?date=` | any | Optional date filter |
| POST | `/visits` | Dir/Sup | |
| PUT | `/visits/{id}` | Dir/Sup | |
| DELETE | `/visits/{id}` | Dir/Sup | Cancel |
| POST | `/visits/{id}/checkin` | any | Broadcasts via SignalR |
| POST | `/visits/{id}/checkout` | any | Broadcasts via SignalR |
| GET | `/itineraries` | any | Promoter sees own only |
| GET | `/itineraries/{id}` | any | |
| POST | `/itineraries` | Dir/Sup | Materializes scheduled visits on create |
| PUT | `/itineraries/{id}` | Dir/Sup | Purges future Scheduled, re-materializes |
| DELETE | `/itineraries/{id}` | Dir/Sup | Soft-deactivate + purge future Scheduled |
| POST | `/itineraries/{id}/reactivate` | Dir/Sup | Re-enables + re-materializes |
| POST | `/itineraries/preview` | Dir/Sup | Returns 14-day dates for a day mask |
| GET | `/surveys` | any | |
| GET | `/goals` | any | |
| POST | `/goals` | any | |
| PUT | `/goals/{id}` | any | |
| DELETE | `/goals/{id}` | any | |
| GET | `/coverage` | any | |

**SignalR hub:** `FieldMonitorHub` at `/hubs/fieldmonitor` — checkin/checkout push updates to MonitorPage.

## Domain Models (Core)

**Visit:** statuses = `Scheduled | InProgress | Completed | Justified | Missed | Cancelled`. Has checkin/checkout geo coords, `PerfectStoreScore` (0–100), `Notes`, survey responses.

**Goal:** types = `VisitCoverage | PerfectStore | ProductPresence | Sales`. periods = `Daily | Weekly | Monthly`. `ProgressPercent` computed from `CurrentValue/TargetValue`.

**PointOfSale:** geo-located store. Users assigned to PDVs for visits.

**Product:** has `IsActive` toggle, `ImageUrl`.

**User (FieldUser):** role = `Director | Supervisor | Mercaderista`. Belongs to a Tenant.

**VisitItinerary:** recurring visit schedule template. Has `DaysOfWeekMask` (bitmask: Mon=1 … Sun=64), optional `TimeOfDay` and `EndDate`, boolean `IsActive` (soft-delete). Background `ItineraryMaterializerService` runs every 6 hours, calls `MaterializeAsync` to create `Visit` (Scheduled) rows for a 14-day rolling window using `ItineraryDateCalculator.EnumerateDates`. Deactivation purges future Scheduled visits via `PurgeFutureScheduledAsync`.

## Implemented Pages

| Page | Status | Features |
|------|--------|---------|
| Login | Done | JWT login, tenant select redirect |
| SelectEnvironment | Done | Tenant picker |
| Dashboard | Done | KPI cards |
| PDVs | Done | List + detail panel + Create/Edit/Delete |
| Users | Done | List + Create/Edit |
| Products | Done | List + detail panel + Create/Edit/Deactivate/Reactivate |
| Visits | Done | List + detail panel + Create/Edit/Cancel, date filter |
| Goals | Done | List + detail panel + Create/Edit/Delete |
| Itinerarios | Done | List + filters + detail panel + Create/Edit/Deactivate/Reactivate, live 14-day preview |
| Surveys | Partial | List only, no CRUD |
| Monitor | Done | Real-time field view via SignalR |
| Coverage | Done | Coverage report view |

## RBAC Summary

- **Director:** full access to all operations
- **Supervisor:** same write access as Director for most entities
- **Mercaderista:** read-only + checkin/checkout on own visits + complete tasks + upload photos — **uses mobile app only** (never the web frontend)

## Demo Credentials

- `admin` / `123456` — Director
- `carlos.martinez` / `123456` — Supervisor
- `ana.rodriguez` / `123456` — Mercaderista

## Next / Planned Features

Priority order (approximate):
1. **Surveys CRUD** — create/edit/delete survey templates with questions
2. **Map view on PDVs** — geo pins (Leaflet or Mapbox)
3. **Tienda Perfecta scoring** — automated perfect store scoring per visit
4. **Alert system** — notifications for missed visits, low scores
5. **Image Recognition** — shelf photo analysis
6. **Reports/Exports** — PDF/Excel exports
7. **Mobile app** — React Native Expo
8. **Multi-language** — es/en/pt

## Docs

- `docs/superpowers/plans/` — implementation plans per feature (Goals, PDVs, Products, Visits, Coverage, Infra)
- `docs/architecture-decisions/` — ADRs (e.g., adr-001-dotnet-di-adoption.md)
