# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**FieldEx** — a field sales management SaaS (Involves Stage competitor) for tracking mercaderistas, points of sale (PDVs), visits, surveys, goals, and products. Multi-tenant architecture with role-based access (Director, Supervisor, Mercaderista).

## Commands

### Backend (.NET 9, run from `backend/`)
```bash
# Run API (http://localhost:5000, Swagger at /swagger)
dotnet run --project src/wonderd3v.Web --launch-profile http

# Run all tests
dotnet test

# Run a single test project
dotnet test tests/wonderd3v.UnitTests
dotnet test tests/wonderd3v.IntegrationTests
dotnet test tests/wonderd3v.FunctionalTests

# Add EF Core migration (run from backend/src/wonderd3v.Web/)
dotnet ef migrations add MIGRATIONNAME -c AppDbContext -p ../wonderd3v.Infrastructure/wonderd3v.Infrastructure.csproj -s wonderd3v.Web.csproj -o Data/Migrations

# Update database
dotnet ef database update -c AppDbContext -p ../wonderd3v.Infrastructure/wonderd3v.Infrastructure.csproj -s wonderd3v.Web.csproj
```

### Frontend (React 19 + Vite, run from `frontend/`)
```bash
npm run dev       # Dev server at http://localhost:5173
npm run build     # TypeScript check + production build
npm run lint      # ESLint
npm run preview   # Preview production build
```

## Architecture

### Backend — Clean Architecture (Ardalis template)

```
backend/src/
├── wonderd3v.Core           # Domain models, interfaces, no external deps
│   └── FieldExAggregate/    # Tenant, User, PointOfSale, Product, Visit, Survey, Goal
├── wonderd3v.Infrastructure # EF Core (PostgreSQL/Npgsql), repositories, seed data
│   └── Data/                # AppDbContext, migrations, FieldExSeedData.cs
├── wonderd3v.UseCases       # MediatR commands/queries (legacy, minimal use)
└── wonderd3v.Web            # FastEndpoints API, JWT auth, Program.cs
    └── FieldEx/             # Endpoint folders: Auth/, Dashboard/, Goals/, PDVs/, etc.
```

**Key conventions:**
- All endpoints live under `backend/src/wonderd3v.Web/FieldEx/` grouped by feature
- API routes are prefixed `/api/fieldex/`
- JWT auth: issuer/audience both `"fieldex"`, key from `Jwt:Key` config (default: `"fieldex-super-secret-key-change-in-prod-2024"`)
- CORS allows `localhost:5173` and `localhost:3000`
- `TreatWarningsAsErrors=true` in all projects — fix all warnings
- PostgreSQL DB runs via Docker Compose (`docker compose up`). Auto-migrates and seeds on startup via `FieldExSeedData.cs`

### Frontend — React 19 + TypeScript + Vite

```
frontend/src/
├── lib/api.ts      # All API calls + all TypeScript types (single source of truth)
├── pages/          # One file per route: Dashboard, PDVs, Users, Visits, Products, Goals, Surveys, Login, SelectEnvironment
├── components/     # Layout.tsx (shell with sidebar navigation)
└── main.tsx        # Router setup
```

**Key conventions:**
- All API functions and shared types live in `src/lib/api.ts`
- State management via React Query (`@tanstack/react-query`)
- Auth state stored in `localStorage` (`token`, `user` keys)
- Axios base URL is `/api/fieldex` — Vite proxies to `localhost:5000` in dev (check `vite.config.ts`)
- Tailwind CSS v4 with `@tailwindcss/vite` plugin (no `tailwind.config.js`)

## Demo Credentials

- `admin` / `123456` — Director
- `carlos.martinez` / `123456` — Supervisor
- `ana.rodriguez` / `123456` — Mercaderista

## Planned Next Features

Map view on PDVs, Goals CRUD, Alert system, Tienda Perfecta scoring, Smart Routes, Image Recognition, mobile app (React Native Expo), SignalR real-time, reports/exports, multi-language (es/en/pt).
