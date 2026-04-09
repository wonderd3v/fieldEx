# FieldEx MVP - Quick Start

## Run the backend
```bash
cd backend
dotnet run --project src/wonderd3v.Web --launch-profile http
# API available at: http://localhost:5000
# Swagger UI at:   http://localhost:5000/swagger
```

## Run the frontend
```bash
cd frontend
npm run dev
# App at: http://localhost:5173
```

## Demo credentials
- **Username:** `admin` / **Password:** `123456` (Director)
- **Username:** `carlos.martinez` / **Password:** `123456` (Supervisor)
- **Username:** `ana.rodriguez` / **Password:** `123456` (Promotor)

## Architecture
```
wonderd3v/
├── backend/
│   └── src/
│       ├── wonderd3v.Core          → Domain models (Tenant, User, PointOfSale, Product, Visit, Survey, Goal)
│       ├── wonderd3v.Infrastructure → EF Core + SQLite + Seed data
│       ├── wonderd3v.UseCases      → MediatR commands/queries (legacy)
│       └── wonderd3v.Web           → FastEndpoints API + JWT auth
└── frontend/                       → React 18 + TypeScript + Vite + Tailwind + React Query
```

## API Endpoints
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/fieldex/auth/login | Login |
| GET  | /api/fieldex/auth/tenants | List environments |
| GET  | /api/fieldex/dashboard | Dashboard KPIs |
| GET  | /api/fieldex/pdvs | List points of sale |
| POST | /api/fieldex/pdvs | Create PDV |
| PUT  | /api/fieldex/pdvs/{id} | Update PDV |
| GET  | /api/fieldex/users | List field team |
| POST | /api/fieldex/users | Create user |
| GET  | /api/fieldex/products | Product catalog |
| POST | /api/fieldex/products | Create product |
| GET  | /api/fieldex/visits?date=YYYY-MM-DD | List visits |
| POST | /api/fieldex/visits | Schedule visit |
| POST | /api/fieldex/visits/{id}/checkin | Check-in |
| POST | /api/fieldex/visits/{id}/checkout | Check-out with survey |
| GET  | /api/fieldex/surveys | List surveys |

## Database
SQLite file auto-created at runtime. Seeded with:
- 4 tenant companies (Bepensa, Helados Bon, Red Bull, Demo)
- 8 users across roles
- 10 points of sale (Santo Domingo + Santiago)
- 10 products across categories
- 2 surveys with questions
- 10 visits (today + yesterday)
- 3 active goals

## Next modules to build
- [ ] Map view on PDVs page (Leaflet/Mapbox)
- [ ] Goals CRUD page
- [ ] Alert system
- [ ] Tienda Perfecta scoring engine
- [ ] Smart Routes (route optimization)
- [ ] Image Recognition integration
- [ ] Mobile app (React Native Expo)
- [ ] Real-time updates (SignalR)
- [ ] Reports & exports
- [ ] Multi-language (es/en/pt)
