# Infrastructure: PostgreSQL + Docker Compose Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace SQLite with PostgreSQL, containerize the backend + DB with Docker Compose, keeping the frontend running locally.

**Architecture:** PostgreSQL 16 runs in Docker. The .NET 9 API also runs in Docker and connects to it via internal Docker network. The Vite frontend runs locally and proxies to `localhost:5000` (unchanged). On startup, the API runs EF Core migrations automatically then seeds demo data.

**Tech Stack:** PostgreSQL 16-alpine, Docker Compose v2, Npgsql.EntityFrameworkCore.PostgreSQL 9.0.4, .NET 9 multi-stage Docker build.

---

## File Map

| Action | File |
|--------|------|
| Modify | `backend/Directory.Packages.props` |
| Modify | `backend/src/wonderd3v.Infrastructure/wonderd3v.Infrastructure.csproj` |
| Modify | `backend/src/wonderd3v.Infrastructure/InfrastructureServiceExtensions.cs` |
| Modify | `backend/src/wonderd3v.Infrastructure/Data/AppDbContextExtensions.cs` |
| Modify | `backend/src/wonderd3v.Web/appsettings.json` |
| Create | `backend/src/wonderd3v.Web/appsettings.Development.json` |
| Modify | `backend/src/wonderd3v.Web/Configurations/MiddlewareConfig.cs` |
| Delete | `backend/src/wonderd3v.Infrastructure/Data/Migrations/` (all files) |
| Create | `backend/src/wonderd3v.Infrastructure/Data/Migrations/` (fresh via ef CLI) |
| Create | `backend/Dockerfile` |
| Create | `docker-compose.yml` (repo root) |
| Create | `.env.example` (repo root) |
| Modify | `.gitignore` (add `.env`) |

---

## Task 1: Swap SQLite → PostgreSQL packages

**Files:**
- Modify: `backend/Directory.Packages.props`
- Modify: `backend/src/wonderd3v.Infrastructure/wonderd3v.Infrastructure.csproj`

- [ ] **Step 1: Add Npgsql to central package versions**

In `backend/Directory.Packages.props`, add one line and remove two:

```xml
<!-- ADD this line (after the BCrypt line, for example): -->
<PackageVersion Include="Npgsql.EntityFrameworkCore.PostgreSQL" Version="9.0.4" />

<!-- REMOVE these two lines: -->
<PackageVersion Include="Microsoft.EntityFrameworkCore.Sqlite" Version="9.0.6" />
<PackageVersion Include="SQLite" Version="3.13.0" />
```

The file should still keep `Microsoft.EntityFrameworkCore.SqlServer` — it's needed by integration tests indirectly via `Microsoft.EntityFrameworkCore.InMemory`. Do not remove it.

- [ ] **Step 2: Update Infrastructure.csproj references**

In `backend/src/wonderd3v.Infrastructure/wonderd3v.Infrastructure.csproj`, replace the three old DB package references:

```xml
<!-- REMOVE these three: -->
<PackageReference Include="Microsoft.EntityFrameworkCore.Sqlite" />
<PackageReference Include="Microsoft.EntityFrameworkCore.SqlServer" />
<PackageReference Include="SQLite" />

<!-- ADD this one: -->
<PackageReference Include="Npgsql.EntityFrameworkCore.PostgreSQL" />
```

- [ ] **Step 3: Verify restore compiles**

```bash
cd backend
dotnet restore src/wonderd3v.Infrastructure/wonderd3v.Infrastructure.csproj
```

Expected: no errors, Npgsql package downloaded.

- [ ] **Step 4: Commit**

```bash
git add backend/Directory.Packages.props backend/src/wonderd3v.Infrastructure/wonderd3v.Infrastructure.csproj
git commit -m "chore: swap SQLite for Npgsql.EntityFrameworkCore.PostgreSQL"
```

---

## Task 2: Update DbContext configuration and connection strings

**Files:**
- Modify: `backend/src/wonderd3v.Infrastructure/InfrastructureServiceExtensions.cs`
- Modify: `backend/src/wonderd3v.Infrastructure/Data/AppDbContextExtensions.cs`
- Modify: `backend/src/wonderd3v.Web/appsettings.json`
- Create: `backend/src/wonderd3v.Web/appsettings.Development.json`

- [ ] **Step 1: Update InfrastructureServiceExtensions.cs**

Replace the entire file content:

```csharp
using wonderd3v.Core.Interfaces;
using wonderd3v.Core.Services;
using wonderd3v.Infrastructure.Data;
using wonderd3v.Infrastructure.Data.Queries;
using wonderd3v.UseCases.Contributors.List;

namespace wonderd3v.Infrastructure;

public static class InfrastructureServiceExtensions
{
  public static IServiceCollection AddInfrastructureServices(
    this IServiceCollection services,
    ConfigurationManager config,
    ILogger logger)
  {
    string? connectionString = config.GetConnectionString("DefaultConnection");
    Guard.Against.Null(connectionString);
    services.AddDbContext<AppDbContext>(options =>
     options.UseNpgsql(connectionString));

    services.AddScoped(typeof(IRepository<>), typeof(EfRepository<>))
           .AddScoped(typeof(IReadRepository<>), typeof(EfRepository<>))
           .AddScoped<IListContributorsQueryService, ListContributorsQueryService>()
           .AddScoped<IDeleteContributorService, DeleteContributorService>();

    logger.LogInformation("{Project} services registered", "Infrastructure");

    return services;
  }
}
```

- [ ] **Step 2: Update AppDbContextExtensions.cs**

Replace the entire file content:

```csharp
namespace wonderd3v.Infrastructure.Data;

public static class AppDbContextExtensions
{
  public static void AddApplicationDbContext(this IServiceCollection services, string connectionString) =>
    services.AddDbContext<AppDbContext>(options =>
         options.UseNpgsql(connectionString));
}
```

- [ ] **Step 3: Update appsettings.json**

Replace the `ConnectionStrings` section entirely. The file should become:

```json
{
  "ConnectionStrings": {
    "DefaultConnection": "Host=localhost;Port=5432;Database=fieldex;Username=fieldex;Password=fieldex_dev_pass"
  },
  "Serilog": {
    "MinimumLevel": {
      "Default": "Information"
    },
    "WriteTo": [
      {
        "Name": "Console"
      },
      {
        "Name": "File",
        "Args": {
          "path": "log.txt",
          "rollingInterval": "Day"
        }
      }
    ]
  },
  "Mailserver": {
    "Server": "localhost",
    "Port": 25
  }
}
```

- [ ] **Step 4: Create appsettings.Development.json**

Create `backend/src/wonderd3v.Web/appsettings.Development.json`:

```json
{
  "ConnectionStrings": {
    "DefaultConnection": "Host=localhost;Port=5432;Database=fieldex;Username=fieldex;Password=fieldex_dev_pass"
  },
  "Jwt": {
    "Key": "fieldex-super-secret-key-change-in-prod-2024"
  }
}
```

- [ ] **Step 5: Verify the solution builds**

```bash
cd backend
dotnet build wonderd3v.sln
```

Expected: Build succeeded, 0 errors, 0 warnings.

- [ ] **Step 6: Commit**

```bash
git add backend/src/wonderd3v.Infrastructure/InfrastructureServiceExtensions.cs \
        backend/src/wonderd3v.Infrastructure/Data/AppDbContextExtensions.cs \
        backend/src/wonderd3v.Web/appsettings.json \
        backend/src/wonderd3v.Web/appsettings.Development.json
git commit -m "chore: switch connection string from SqliteConnection to DefaultConnection (Npgsql)"
```

---

## Task 3: Switch startup to MigrateAsync and reset migrations

**Files:**
- Modify: `backend/src/wonderd3v.Web/Configurations/MiddlewareConfig.cs`
- Delete: all files in `backend/src/wonderd3v.Infrastructure/Data/Migrations/`
- Create: fresh migration via EF CLI

- [ ] **Step 1: Switch EnsureCreatedAsync → MigrateAsync in MiddlewareConfig.cs**

In `backend/src/wonderd3v.Web/Configurations/MiddlewareConfig.cs`, change the `SeedDatabase` method:

```csharp
static async Task SeedDatabase(WebApplication app)
{
  using var scope = app.Services.CreateScope();
  var services = scope.ServiceProvider;

  try
  {
    var context = services.GetRequiredService<AppDbContext>();
    await context.Database.MigrateAsync();
    await SeedData.InitializeAsync(context);
    await FieldExSeedData.SeedAsync(context);
  }
  catch (Exception ex)
  {
    var logger = services.GetRequiredService<ILogger<Program>>();
    logger.LogError(ex, "An error occurred seeding the DB. {exceptionMessage}", ex.Message);
  }
}
```

- [ ] **Step 2: Delete the old SQLite migration files**

```bash
rm backend/src/wonderd3v.Infrastructure/Data/Migrations/20231218143922_PhoneNumber.cs
rm backend/src/wonderd3v.Infrastructure/Data/Migrations/20231218143922_PhoneNumber.Designer.cs
rm backend/src/wonderd3v.Infrastructure/Data/Migrations/AppDbContextModelSnapshot.cs
```

- [ ] **Step 3: Generate fresh initial migration for PostgreSQL**

```bash
cd backend/src/wonderd3v.Web
dotnet ef migrations add InitialCreate \
  -c AppDbContext \
  -p ../wonderd3v.Infrastructure/wonderd3v.Infrastructure.csproj \
  -s wonderd3v.Web.csproj \
  -o Data/Migrations
```

Expected: Three new files created in `backend/src/wonderd3v.Infrastructure/Data/Migrations/`:
- `<timestamp>_InitialCreate.cs`
- `<timestamp>_InitialCreate.Designer.cs`
- `AppDbContextModelSnapshot.cs`

Verify the migration file contains PostgreSQL-compatible SQL (look for `CREATE TABLE` statements, no `INTEGER PRIMARY KEY AUTOINCREMENT`).

- [ ] **Step 4: Build to confirm no errors**

```bash
cd backend
dotnet build wonderd3v.sln
```

Expected: Build succeeded, 0 errors, 0 warnings.

- [ ] **Step 5: Commit**

```bash
cd backend
git add src/wonderd3v.Web/Configurations/MiddlewareConfig.cs \
        src/wonderd3v.Infrastructure/Data/Migrations/
git commit -m "chore: replace SQLite migrations with fresh PostgreSQL InitialCreate migration"
```

---

## Task 4: Create backend Dockerfile

**Files:**
- Create: `backend/Dockerfile`

- [ ] **Step 1: Create the multi-stage Dockerfile**

Create `backend/Dockerfile`:

```dockerfile
# Build stage
FROM mcr.microsoft.com/dotnet/sdk:9.0 AS build
WORKDIR /src

# Copy central build config first (layer cache)
COPY Directory.Build.props .
COPY Directory.Packages.props .

# Copy project files for dependency restore (layer cache)
COPY src/wonderd3v.Core/wonderd3v.Core.csproj src/wonderd3v.Core/
COPY src/wonderd3v.UseCases/wonderd3v.UseCases.csproj src/wonderd3v.UseCases/
COPY src/wonderd3v.Infrastructure/wonderd3v.Infrastructure.csproj src/wonderd3v.Infrastructure/
COPY src/wonderd3v.ServiceDefaults/wonderd3v.ServiceDefaults.csproj src/wonderd3v.ServiceDefaults/
COPY src/wonderd3v.Web/wonderd3v.Web.csproj src/wonderd3v.Web/

RUN dotnet restore src/wonderd3v.Web/wonderd3v.Web.csproj

# Copy everything and publish
COPY . .
RUN dotnet publish src/wonderd3v.Web/wonderd3v.Web.csproj \
    -c Release -o /app/publish /p:UseAppHost=false

# Runtime stage
FROM mcr.microsoft.com/dotnet/aspnet:9.0 AS final
WORKDIR /app
COPY --from=build /app/publish .
ENTRYPOINT ["dotnet", "wonderd3v.Web.dll"]
```

- [ ] **Step 2: Create .dockerignore to speed up builds**

Create `backend/.dockerignore`:

```
**/bin/
**/obj/
**/.vs/
**/node_modules/
*.sqlite
*.sqlite-shm
*.sqlite-wal
database.sqlite
log.txt
```

- [ ] **Step 3: Test the Docker build in isolation**

```bash
cd backend
docker build -t fieldex-api:local .
```

Expected: Image built successfully. Last line should be something like `=> exporting to image`.

- [ ] **Step 4: Commit**

```bash
git add backend/Dockerfile backend/.dockerignore
git commit -m "chore: add multi-stage Dockerfile for .NET 9 API"
```

---

## Task 5: Create docker-compose.yml

**Files:**
- Create: `docker-compose.yml` (repo root)
- Create: `.env.example` (repo root)
- Modify: `.gitignore`

- [ ] **Step 1: Create docker-compose.yml at the repo root**

Create `docker-compose.yml`:

```yaml
services:
  db:
    image: postgres:16-alpine
    container_name: fieldex-db
    environment:
      POSTGRES_DB: fieldex
      POSTGRES_USER: fieldex
      POSTGRES_PASSWORD: fieldex_dev_pass
    ports:
      - "5432:5432"
    volumes:
      - pgdata:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U fieldex -d fieldex"]
      interval: 5s
      timeout: 5s
      retries: 10

  api:
    build:
      context: ./backend
      dockerfile: Dockerfile
    container_name: fieldex-api
    ports:
      - "5000:5000"
    environment:
      ASPNETCORE_URLS: "http://+:5000"
      ASPNETCORE_ENVIRONMENT: Development
      ConnectionStrings__DefaultConnection: "Host=db;Port=5432;Database=fieldex;Username=fieldex;Password=fieldex_dev_pass"
      Jwt__Key: "fieldex-super-secret-key-change-in-prod-2024"
    depends_on:
      db:
        condition: service_healthy

volumes:
  pgdata:
```

- [ ] **Step 2: Create .env.example**

Create `.env.example` at the repo root:

```env
# Copy this file to .env and fill in values for local overrides
# .env is gitignored — never commit real secrets

POSTGRES_PASSWORD=fieldex_dev_pass
JWT_KEY=fieldex-super-secret-key-change-in-prod-2024
```

- [ ] **Step 3: Add .env to .gitignore**

Check if a `.gitignore` exists at the repo root:

```bash
ls .gitignore 2>/dev/null && echo "exists" || echo "not found"
```

If it exists, add this line to it:
```
.env
```

If it doesn't exist, create it with:
```
.env
*.sqlite
*.sqlite-shm
*.sqlite-wal
```

- [ ] **Step 4: Commit**

```bash
git add docker-compose.yml .env.example .gitignore
git commit -m "chore: add docker-compose.yml with PostgreSQL + API services"
```

---

## Task 6: Smoke test the full stack

- [ ] **Step 1: Start Docker Compose**

From the repo root:

```bash
docker compose up --build
```

Watch the logs. Expected sequence:
1. `fieldex-db` starts, passes healthcheck (`pg_isready`)
2. `fieldex-api` starts, connects to DB
3. API logs: `Applying migrations...` then `Seeding database...`
4. API logs: `Now listening on: http://[::]:5000`

- [ ] **Step 2: Verify API health**

In a new terminal:

```bash
curl http://localhost:5000/swagger/index.html
```

Expected: HTTP 200 with HTML content (Swagger UI).

- [ ] **Step 3: Verify auth endpoint works**

```bash
curl -s -X POST http://localhost:5000/api/fieldex/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"123456"}' | jq .
```

Expected: JSON response with `token` field.

- [ ] **Step 4: Verify frontend proxy still works**

Start the frontend locally:

```bash
cd frontend
npm run dev
```

Open `http://localhost:5173`, log in with `admin` / `123456`.

Expected: Login succeeds, Dashboard loads with data.

- [ ] **Step 5: Stop and clean up**

```bash
docker compose down
```

To also wipe the DB volume (fresh start):

```bash
docker compose down -v
```

- [ ] **Step 6: Run existing tests to confirm nothing broke**

```bash
cd backend
dotnet test tests/wonderd3v.UnitTests
dotnet test tests/wonderd3v.IntegrationTests
```

Expected: All tests pass (integration tests use InMemory DB — not affected by the Postgres switch).

- [ ] **Step 7: Final commit**

```bash
git add -A
git commit -m "chore: verify postgres + docker compose stack working end-to-end"
```

---

## Quick Reference

| Command | Purpose |
|---------|---------|
| `docker compose up --build` | Start DB + API (rebuilds API image) |
| `docker compose up` | Start DB + API (uses cached image) |
| `docker compose down` | Stop containers |
| `docker compose down -v` | Stop + wipe DB volume |
| `docker compose logs api -f` | Follow API logs |
| `docker compose logs db -f` | Follow DB logs |

**Connection strings:**
- Docker (api→db): `Host=db;Port=5432;Database=fieldex;Username=fieldex;Password=fieldex_dev_pass`
- Local dev (direct): `Host=localhost;Port=5432;Database=fieldex;Username=fieldex;Password=fieldex_dev_pass`
