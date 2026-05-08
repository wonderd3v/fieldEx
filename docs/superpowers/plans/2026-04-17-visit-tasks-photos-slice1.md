# Visit Tasks & Photo Evidence — Slice 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add programmable task checklists on Itinerary templates (materialized onto each Visit) and photo-evidence uploads per task, so mercaderistas can complete typed work with proof that supervisors can later review.

**Architecture:** Two-entity approach — `ItineraryTask` holds supervisor-defined templates on a `VisitItinerary`; `MaterializeAsync` copies them into frozen `VisitTask` instances when creating Visit rows. `TaskPhoto` stores per-task evidence files on local disk via `IPhotoStorage` abstraction (swappable to S3 later).

**Tech Stack:** .NET 9, FastEndpoints, EF Core + PostgreSQL (Npgsql), React 19 + TypeScript, React Query, Tailwind CSS v4, Axios, Vite.

---

## File Map

**Create:**
- `backend/src/wonderd3v.Core/FieldExAggregate/VisitTaskType.cs` — enum `Photo|Checklist|Numeric|Text`
- `backend/src/wonderd3v.Core/FieldExAggregate/VisitTaskStatus.cs` — enum `Pending|Completed|Approved|Rejected`
- `backend/src/wonderd3v.Core/FieldExAggregate/ItineraryTask.cs` — template entity (FK → VisitItinerary)
- `backend/src/wonderd3v.Core/FieldExAggregate/VisitTask.cs` — instance entity (FK → Visit, frozen snapshot of template)
- `backend/src/wonderd3v.Core/FieldExAggregate/TaskPhoto.cs` — photo evidence (FK → VisitTask)
- `backend/src/wonderd3v.Infrastructure/Storage/IPhotoStorage.cs` — interface
- `backend/src/wonderd3v.Infrastructure/Storage/LocalPhotoStorage.cs` — disk-backed impl
- `backend/src/wonderd3v.Web/FieldEx/Tasks/TaskEndpoints.cs` — all task endpoints (template CRUD + visit task ops)
- `backend/src/wonderd3v.Web/FieldEx/Uploads/UploadEndpoints.cs` — photo download endpoint
- `backend/tests/wonderd3v.UnitTests/FieldEx/LocalPhotoStorageTests.cs`
- `backend/tests/wonderd3v.FunctionalTests/ApiEndpoints/FieldEx/VisitTaskEndpointTests.cs`
- `frontend/src/components/TaskList.tsx`
- `frontend/src/components/PhotoUpload.tsx`

**Modify:**
- `backend/src/wonderd3v.Core/FieldExAggregate/Visit.cs` — add `Tasks` navigation
- `backend/src/wonderd3v.Core/FieldExAggregate/VisitItinerary.cs` — add `Tasks` navigation
- `backend/src/wonderd3v.Infrastructure/Data/AppDbContext.cs` — add 3 DbSets
- `backend/src/wonderd3v.Infrastructure/Data/Config/FieldExConfigurations.cs` — add 3 EF configs
- `backend/src/wonderd3v.Infrastructure/Data/FieldExSeedData.cs` — seed 3 ItineraryTask rows
- `backend/src/wonderd3v.Web/FieldEx/Itineraries/ItineraryMaterializer.cs` — copy tasks; delete photo files on purge
- `backend/src/wonderd3v.Web/Program.cs` — register `IPhotoStorage`, set 10 MB body limit
- `frontend/src/lib/api.ts` — new types + 9 functions
- `frontend/src/pages/ItinerariesPage.tsx` — Tareas section in detail panel
- `frontend/src/pages/VisitsPage.tsx` — Tareas tab in detail panel

---

## Task 1: Domain Entities + Enums

**Files:**
- Create: `backend/src/wonderd3v.Core/FieldExAggregate/VisitTaskType.cs`
- Create: `backend/src/wonderd3v.Core/FieldExAggregate/VisitTaskStatus.cs`
- Create: `backend/src/wonderd3v.Core/FieldExAggregate/ItineraryTask.cs`
- Create: `backend/src/wonderd3v.Core/FieldExAggregate/VisitTask.cs`
- Create: `backend/src/wonderd3v.Core/FieldExAggregate/TaskPhoto.cs`
- Modify: `backend/src/wonderd3v.Core/FieldExAggregate/Visit.cs`
- Modify: `backend/src/wonderd3v.Core/FieldExAggregate/VisitItinerary.cs`

- [ ] **Step 1: Create `VisitTaskType.cs`**

```csharp
namespace wonderd3v.Core.FieldExAggregate;

public enum VisitTaskType { Photo = 0, Checklist = 1, Numeric = 2, Text = 3 }
```

- [ ] **Step 2: Create `VisitTaskStatus.cs`**

```csharp
namespace wonderd3v.Core.FieldExAggregate;

public enum VisitTaskStatus { Pending = 0, Completed = 1, Approved = 2, Rejected = 3 }
```

- [ ] **Step 3: Create `ItineraryTask.cs`**

```csharp
namespace wonderd3v.Core.FieldExAggregate;

public class ItineraryTask : EntityBase
{
  public int ItineraryId { get; set; }
  public VisitItinerary? Itinerary { get; set; }
  public int Order { get; set; }
  public VisitTaskType Type { get; set; }
  public string Title { get; set; } = string.Empty;
  public string? Description { get; set; }
  public bool IsRequired { get; set; } = true;
  public int? MinPhotos { get; set; }
  public string? NumericUnit { get; set; }
}
```

- [ ] **Step 4: Create `VisitTask.cs`**

```csharp
namespace wonderd3v.Core.FieldExAggregate;

public class VisitTask : EntityBase
{
  public int VisitId { get; set; }
  public Visit? Visit { get; set; }
  public int? SourceTaskId { get; set; }
  public ItineraryTask? SourceTask { get; set; }

  // Frozen snapshot of template fields at materialization time
  public int Order { get; set; }
  public VisitTaskType Type { get; set; }
  public string Title { get; set; } = string.Empty;
  public string? Description { get; set; }
  public bool IsRequired { get; set; }
  public int? MinPhotos { get; set; }
  public string? NumericUnit { get; set; }

  public VisitTaskStatus Status { get; set; } = VisitTaskStatus.Pending;
  public decimal? CompletedNumericValue { get; set; }
  public string? CompletedTextValue { get; set; }
  public bool? CompletedBool { get; set; }
  public DateTimeOffset? CompletedAt { get; set; }

  public int? ReviewedById { get; set; }
  public User? ReviewedBy { get; set; }
  public DateTimeOffset? ReviewedAt { get; set; }
  public string? ReviewComment { get; set; }

  public List<TaskPhoto> Photos { get; set; } = [];
}
```

- [ ] **Step 5: Create `TaskPhoto.cs`**

```csharp
namespace wonderd3v.Core.FieldExAggregate;

public class TaskPhoto : EntityBase
{
  public int VisitTaskId { get; set; }
  public VisitTask? VisitTask { get; set; }
  public string FilePath { get; set; } = string.Empty;
  public string? ThumbnailPath { get; set; }
  public DateTimeOffset UploadedAt { get; set; } = DateTimeOffset.UtcNow;
  public int UploadedById { get; set; }
  public User? UploadedBy { get; set; }
}
```

- [ ] **Step 6: Add `Tasks` navigation to `Visit.cs`**

After the existing `Itinerary` navigation property, add:

```csharp
public List<VisitTask> Tasks { get; private set; } = [];
```

- [ ] **Step 7: Add `Tasks` navigation to `VisitItinerary.cs`**

After the existing `Survey` navigation property, add:

```csharp
public List<ItineraryTask> Tasks { get; set; } = [];
```

- [ ] **Step 8: Build to verify zero warnings**

```bash
cd backend
dotnet build
```

Expected: Build succeeded. 0 Warning(s). 0 Error(s).

- [ ] **Step 9: Commit**

```bash
git add backend/src/wonderd3v.Core/
git commit -m "$(cat <<'EOF'
feat: add VisitTask domain entities and enums

ItineraryTask templates live on VisitItinerary; VisitTask instances
(frozen snapshot of template) live on Visit; TaskPhoto stores
evidence with a relative file path.

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
EOF
)"
```

---

## Task 2: EF Configuration + Migration

**Files:**
- Modify: `backend/src/wonderd3v.Infrastructure/Data/Config/FieldExConfigurations.cs`
- Modify: `backend/src/wonderd3v.Infrastructure/Data/AppDbContext.cs`
- Create: migration files (auto-generated)

- [ ] **Step 1: Add 3 EF configurations to `FieldExConfigurations.cs`**

Append to the end of the file (before the final `}`):

```csharp
public class ItineraryTaskConfiguration : IEntityTypeConfiguration<ItineraryTask>
{
  public void Configure(EntityTypeBuilder<ItineraryTask> builder)
  {
    builder.ToTable("ItineraryTasks");
    builder.Property(t => t.Title).HasMaxLength(200).IsRequired();
    builder.Property(t => t.Description).HasMaxLength(500);
    builder.Property(t => t.NumericUnit).HasMaxLength(50);
    builder.HasOne(t => t.Itinerary)
           .WithMany(i => i.Tasks)
           .HasForeignKey(t => t.ItineraryId)
           .OnDelete(DeleteBehavior.Cascade);
    builder.HasIndex(t => t.ItineraryId);
  }
}

public class VisitTaskConfiguration : IEntityTypeConfiguration<VisitTask>
{
  public void Configure(EntityTypeBuilder<VisitTask> builder)
  {
    builder.ToTable("VisitTasks");
    builder.Property(t => t.Title).HasMaxLength(200).IsRequired();
    builder.Property(t => t.Description).HasMaxLength(500);
    builder.Property(t => t.NumericUnit).HasMaxLength(50);
    builder.Property(t => t.CompletedTextValue).HasMaxLength(2000);
    builder.Property(t => t.ReviewComment).HasMaxLength(500);
    builder.Property(t => t.CompletedNumericValue).HasColumnType("decimal(18,2)");
    builder.HasOne(t => t.Visit)
           .WithMany(v => v.Tasks)
           .HasForeignKey(t => t.VisitId)
           .OnDelete(DeleteBehavior.Cascade);
    builder.HasOne(t => t.SourceTask)
           .WithMany()
           .HasForeignKey(t => t.SourceTaskId)
           .OnDelete(DeleteBehavior.SetNull);
    builder.HasOne(t => t.ReviewedBy)
           .WithMany()
           .HasForeignKey(t => t.ReviewedById)
           .OnDelete(DeleteBehavior.SetNull);
    builder.HasIndex(t => t.VisitId);
    builder.HasIndex(t => t.Status);
  }
}

public class TaskPhotoConfiguration : IEntityTypeConfiguration<TaskPhoto>
{
  public void Configure(EntityTypeBuilder<TaskPhoto> builder)
  {
    builder.ToTable("TaskPhotos");
    builder.Property(p => p.FilePath).HasMaxLength(500).IsRequired();
    builder.Property(p => p.ThumbnailPath).HasMaxLength(500);
    builder.HasOne(p => p.VisitTask)
           .WithMany(t => t.Photos)
           .HasForeignKey(p => p.VisitTaskId)
           .OnDelete(DeleteBehavior.Cascade);
    builder.HasOne(p => p.UploadedBy)
           .WithMany()
           .HasForeignKey(p => p.UploadedById)
           .OnDelete(DeleteBehavior.Restrict);
    builder.HasIndex(p => p.VisitTaskId);
  }
}
```

- [ ] **Step 2: Add 3 DbSets to `AppDbContext.cs`**

Find the existing `DbSet` declarations (e.g., `public DbSet<VisitItinerary> VisitItineraries`) and add alongside them:

```csharp
public DbSet<ItineraryTask> ItineraryTasks => Set<ItineraryTask>();
public DbSet<VisitTask> VisitTasks => Set<VisitTask>();
public DbSet<TaskPhoto> TaskPhotos => Set<TaskPhoto>();
```

- [ ] **Step 3: Generate EF Core migration**

```bash
cd backend/src/wonderd3v.Web
dotnet ef migrations add AddVisitTasksAndPhotos \
  -c AppDbContext \
  -p ../wonderd3v.Infrastructure/wonderd3v.Infrastructure.csproj \
  -s wonderd3v.Web.csproj \
  -o Data/Migrations
```

Expected: "Done. To undo this action, use 'ef migrations remove'"

- [ ] **Step 4: Verify migration file looks correct**

Open the generated `*_AddVisitTasksAndPhotos.cs` and confirm it contains `CreateTable` calls for `ItineraryTasks`, `VisitTasks`, and `TaskPhotos`.

- [ ] **Step 5: Build to verify zero warnings**

```bash
cd backend
dotnet build
```

Expected: Build succeeded. 0 Warning(s). 0 Error(s).

- [ ] **Step 6: Commit**

```bash
git add backend/src/wonderd3v.Infrastructure/ backend/src/wonderd3v.Core/
git commit -m "$(cat <<'EOF'
feat: add EF configuration and migration for tasks and photos

Three new tables: ItineraryTasks, VisitTasks, TaskPhotos with
appropriate FKs, cascades, and indexes for tenant-scoped queries.

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
EOF
)"
```

---

## Task 3: IPhotoStorage + LocalPhotoStorage (TDD)

**Files:**
- Create: `backend/src/wonderd3v.Infrastructure/Storage/IPhotoStorage.cs`
- Create: `backend/src/wonderd3v.Infrastructure/Storage/LocalPhotoStorage.cs`
- Create: `backend/tests/wonderd3v.UnitTests/FieldEx/LocalPhotoStorageTests.cs`

- [ ] **Step 1: Write failing unit tests**

Create `backend/tests/wonderd3v.UnitTests/FieldEx/LocalPhotoStorageTests.cs`:

```csharp
using System.Text;
using wonderd3v.Infrastructure.Storage;

namespace wonderd3v.UnitTests.FieldEx;

public class LocalPhotoStorageTests : IDisposable
{
  private readonly string _root = Path.Combine(Path.GetTempPath(), Guid.NewGuid().ToString());
  private readonly LocalPhotoStorage _storage;

  public LocalPhotoStorageTests()
  {
    Directory.CreateDirectory(_root);
    _storage = new LocalPhotoStorage(_root);
  }

  [Fact]
  public async Task SaveAsync_CreatesFileAndReturnsRelativePath()
  {
    var bytes = Encoding.UTF8.GetBytes("fake-image-data");
    using var stream = new MemoryStream(bytes);

    var path = await _storage.SaveAsync(stream, ".jpg", "visits/1", CancellationToken.None);

    Assert.Contains("visits/1/", path);
    Assert.EndsWith(".jpg", path);
    Assert.True(File.Exists(Path.Combine(_root, path)));
  }

  [Fact]
  public async Task OpenReadAsync_ReturnsFileContents()
  {
    var expected = Encoding.UTF8.GetBytes("hello-photo");
    using var writeStream = new MemoryStream(expected);
    var path = await _storage.SaveAsync(writeStream, ".png", "visits/2", CancellationToken.None);

    using var readStream = await _storage.OpenReadAsync(path, CancellationToken.None);
    using var ms = new MemoryStream();
    await readStream.CopyToAsync(ms);

    Assert.Equal(expected, ms.ToArray());
  }

  [Fact]
  public async Task DeleteAsync_RemovesFile()
  {
    var bytes = Encoding.UTF8.GetBytes("to-delete");
    using var stream = new MemoryStream(bytes);
    var path = await _storage.SaveAsync(stream, ".webp", "visits/3", CancellationToken.None);

    await _storage.DeleteAsync(path, CancellationToken.None);

    Assert.False(File.Exists(Path.Combine(_root, path)));
  }

  [Fact]
  public async Task DeleteAsync_IsIdempotent_WhenFileNotFound()
  {
    // Should not throw when file doesn't exist
    await _storage.DeleteAsync("nonexistent/file.jpg", CancellationToken.None);
  }

  public void Dispose() => Directory.Delete(_root, recursive: true);
}
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
cd backend
dotnet test tests/wonderd3v.UnitTests --filter "LocalPhotoStorageTests"
```

Expected: FAIL — `LocalPhotoStorage` type not found.

- [ ] **Step 3: Create `IPhotoStorage.cs`**

Create `backend/src/wonderd3v.Infrastructure/Storage/IPhotoStorage.cs`:

```csharp
namespace wonderd3v.Infrastructure.Storage;

public interface IPhotoStorage
{
  Task<string> SaveAsync(Stream stream, string extension, string relativeFolder, CancellationToken ct);
  Task<Stream> OpenReadAsync(string relativePath, CancellationToken ct);
  Task DeleteAsync(string relativePath, CancellationToken ct);
}
```

- [ ] **Step 4: Create `LocalPhotoStorage.cs`**

Create `backend/src/wonderd3v.Infrastructure/Storage/LocalPhotoStorage.cs`:

```csharp
namespace wonderd3v.Infrastructure.Storage;

public class LocalPhotoStorage(string root) : IPhotoStorage
{
  public async Task<string> SaveAsync(Stream stream, string extension, string relativeFolder, CancellationToken ct)
  {
    var folder = Path.Combine(root, relativeFolder.Replace('/', Path.DirectorySeparatorChar));
    Directory.CreateDirectory(folder);
    var filename = $"{Guid.NewGuid()}{extension.ToLowerInvariant()}";
    var fullPath = Path.Combine(folder, filename);
    using var fs = File.Create(fullPath);
    await stream.CopyToAsync(fs, ct);
    return $"{relativeFolder}/{filename}";
  }

  public Task<Stream> OpenReadAsync(string relativePath, CancellationToken ct)
  {
    var fullPath = Path.Combine(root, relativePath.Replace('/', Path.DirectorySeparatorChar));
    return Task.FromResult<Stream>(File.OpenRead(fullPath));
  }

  public Task DeleteAsync(string relativePath, CancellationToken ct)
  {
    var fullPath = Path.Combine(root, relativePath.Replace('/', Path.DirectorySeparatorChar));
    if (File.Exists(fullPath)) File.Delete(fullPath);
    return Task.CompletedTask;
  }
}
```

- [ ] **Step 5: Run tests to verify they pass**

```bash
cd backend
dotnet test tests/wonderd3v.UnitTests --filter "LocalPhotoStorageTests"
```

Expected: 4 passed, 0 failed.

- [ ] **Step 6: Commit**

```bash
git add backend/src/wonderd3v.Infrastructure/Storage/ backend/tests/wonderd3v.UnitTests/FieldEx/LocalPhotoStorageTests.cs
git commit -m "$(cat <<'EOF'
feat: add IPhotoStorage abstraction with local filesystem implementation

LocalPhotoStorage writes to {root}/{relativeFolder}/{guid}{ext} and
returns the relative path. S3/Azure can be substituted by implementing
IPhotoStorage and swapping the DI registration.

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
EOF
)"
```

---

## Task 4: Seed Demo ItineraryTask Templates

**Files:**
- Modify: `backend/src/wonderd3v.Infrastructure/Data/FieldExSeedData.cs`

- [ ] **Step 1: Add ItineraryTask seed rows and sequence reset**

In `FieldExSeedData.cs`, after the `await db.VisitItineraries.AddRangeAsync(itineraries)` line (and before `await db.SaveChangesAsync()`), add:

```csharp
var itineraryTasks = new List<ItineraryTask>
{
  new() { Id = 1, ItineraryId = 1, Order = 1, Type = VisitTaskType.Photo,     Title = "Foto del planograma",          IsRequired = true, MinPhotos = 2 },
  new() { Id = 2, ItineraryId = 1, Order = 2, Type = VisitTaskType.Checklist, Title = "Verificar precios actualizados", IsRequired = true },
  new() { Id = 3, ItineraryId = 1, Order = 3, Type = VisitTaskType.Numeric,   Title = "Conteo de facings",             IsRequired = true, NumericUnit = "unidades" },
};
await db.ItineraryTasks.AddRangeAsync(itineraryTasks);
```

After the existing sequence reset block, also add:

```csharp
await db.Database.ExecuteSqlRawAsync("SELECT setval(pg_get_serial_sequence('\"ItineraryTasks\"', 'Id'), COALESCE(MAX(\"Id\"), 1)) FROM \"ItineraryTasks\"");
```

- [ ] **Step 2: Build to verify zero warnings**

```bash
cd backend
dotnet build
```

Expected: Build succeeded. 0 Warning(s). 0 Error(s).

- [ ] **Step 3: Commit**

```bash
git add backend/src/wonderd3v.Infrastructure/Data/FieldExSeedData.cs
git commit -m "$(cat <<'EOF'
feat: seed demo ItineraryTask templates on itinerary 1

Adds three typed tasks (Photo/Checklist/Numeric) on Ana's La Sirena
itinerary so a fresh DB has a demo checklist out of the box.

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
EOF
)"
```

---

## Task 5: Materializer — Copy Tasks to VisitTask on Materialization

**Files:**
- Modify: `backend/src/wonderd3v.Web/FieldEx/Itineraries/ItineraryMaterializer.cs`

- [ ] **Step 1: Extend `MaterializeAsync` to copy template tasks**

Replace the current `MaterializeAsync` method body in `ItineraryMaterializer.cs`. The full updated class (constructor changes to inject `IPhotoStorage`):

```csharp
using System.Security.Claims;
using wonderd3v.Core.FieldExAggregate;
using wonderd3v.Infrastructure.Data;
using wonderd3v.Infrastructure.Storage;

namespace wonderd3v.Web.FieldEx.Itineraries;

public class ItineraryMaterializer(AppDbContext db, IPhotoStorage photoStorage) : IItineraryMaterializer
{
  private const int WindowDays = 14;

  public async Task MaterializeAsync(VisitItinerary itinerary, CancellationToken ct = default)
  {
    var today = FieldExTimeZone.Today();
    var windowEnd = today.AddDays(WindowDays);

    var templates = await db.ItineraryTasks
      .Where(t => t.ItineraryId == itinerary.Id)
      .OrderBy(t => t.Order)
      .ToListAsync(ct);

    var dates = ItineraryDateCalculator.EnumerateDates(
      itinerary.DaysOfWeekMask, itinerary.StartDate, itinerary.EndDate, today, windowEnd);

    foreach (var date in dates)
    {
      var exists = await db.Visits.AnyAsync(
        v => v.TenantId == itinerary.TenantId &&
             v.UserId == itinerary.UserId &&
             v.PointOfSaleId == itinerary.PointOfSaleId &&
             v.PlannedDate == date, ct);

      if (!exists)
      {
        var visit = new Visit
        {
          TenantId = itinerary.TenantId,
          UserId = itinerary.UserId,
          PointOfSaleId = itinerary.PointOfSaleId,
          SurveyId = itinerary.SurveyId,
          PlannedDate = date,
          Status = VisitStatus.Scheduled,
          ItineraryId = itinerary.Id
        };
        db.Visits.Add(visit);
        await db.SaveChangesAsync(ct); // flush to get visit.Id

        foreach (var t in templates)
          db.VisitTasks.Add(new VisitTask
          {
            VisitId = visit.Id,
            SourceTaskId = t.Id,
            Order = t.Order,
            Type = t.Type,
            Title = t.Title,
            Description = t.Description,
            IsRequired = t.IsRequired,
            MinPhotos = t.MinPhotos,
            NumericUnit = t.NumericUnit,
            Status = VisitTaskStatus.Pending
          });

        await db.SaveChangesAsync(ct);
      }
    }
  }

  public async Task MaterializeAllActiveAsync(CancellationToken ct = default)
  {
    var itineraries = await db.VisitItineraries
      .Where(i => i.IsActive)
      .ToListAsync(ct);

    foreach (var itinerary in itineraries)
      await MaterializeAsync(itinerary, ct);
  }

  public async Task PurgeFutureScheduledAsync(int itineraryId, CancellationToken ct = default)
  {
    var today = FieldExTimeZone.Today();
    var toDelete = await db.Visits
      .Include(v => v.Tasks)
      .ThenInclude(t => t.Photos)
      .Where(v => v.ItineraryId == itineraryId &&
                  v.Status == VisitStatus.Scheduled &&
                  v.PlannedDate >= today)
      .ToListAsync(ct);

    // Delete photo files before removing DB rows
    foreach (var visit in toDelete)
      foreach (var task in visit.Tasks)
        foreach (var photo in task.Photos)
          await photoStorage.DeleteAsync(photo.FilePath, ct);

    db.Visits.RemoveRange(toDelete);
    await db.SaveChangesAsync(ct);
  }
}
```

- [ ] **Step 2: Build to verify zero warnings**

```bash
cd backend
dotnet build
```

Expected: Build succeeded. 0 Warning(s). 0 Error(s).

- [ ] **Step 3: Commit**

```bash
git add backend/src/wonderd3v.Web/FieldEx/Itineraries/ItineraryMaterializer.cs
git commit -m "$(cat <<'EOF'
feat: materializer copies ItineraryTask templates to VisitTask on visit creation

Each new Scheduled visit gets a frozen VisitTask per ItineraryTask
template. PurgeFutureScheduled now also deletes photo files from
disk before removing Visit rows.

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
EOF
)"
```

---

## Task 6: Backend Task Endpoints (TDD)

**Files:**
- Create: `backend/src/wonderd3v.Web/FieldEx/Tasks/TaskEndpoints.cs`
- Create: `backend/tests/wonderd3v.FunctionalTests/ApiEndpoints/FieldEx/VisitTaskEndpointTests.cs`

- [ ] **Step 1: Write failing functional tests**

Create `backend/tests/wonderd3v.FunctionalTests/ApiEndpoints/FieldEx/VisitTaskEndpointTests.cs`:

```csharp
using System.Net;
using System.Net.Http.Json;
using wonderd3v.FunctionalTests;

namespace wonderd3v.FunctionalTests.ApiEndpoints.FieldEx;

public class VisitTaskEndpointTests(CustomWebApplicationFactory factory)
  : IClassFixture<CustomWebApplicationFactory>
{
  private readonly HttpClient _client = factory.CreateAuthenticatedClient("admin", "123456");
  private readonly HttpClient _anaClient = factory.CreateAuthenticatedClient("ana.rodriguez", "123456");

  // ── ItineraryTask templates ─────────────────────────────────────────────────

  [Fact]
  public async Task ListItineraryTasks_ReturnsSeededTasks()
  {
    var response = await _client.GetAsync("/api/fieldex/itineraries/1/tasks");
    response.StatusCode.ShouldBe(HttpStatusCode.OK);
    var tasks = await response.Content.ReadFromJsonAsync<List<ItineraryTaskTestDto>>();
    tasks.ShouldNotBeNull();
    tasks.Count.ShouldBeGreaterThanOrEqualTo(3);
  }

  [Fact]
  public async Task CreateAndDeleteItineraryTask_RoundTrip()
  {
    // Create
    var create = new { order = 99, type = "Text", title = "Test task", isRequired = true };
    var createResp = await _client.PostAsJsonAsync("/api/fieldex/itineraries/1/tasks", create);
    createResp.StatusCode.ShouldBe(HttpStatusCode.Created);
    var created = await createResp.Content.ReadFromJsonAsync<ItineraryTaskTestDto>();
    created.ShouldNotBeNull();
    created.Title.ShouldBe("Test task");

    // Delete
    var deleteResp = await _client.DeleteAsync($"/api/fieldex/itinerary-tasks/{created.Id}");
    deleteResp.StatusCode.ShouldBe(HttpStatusCode.NoContent);
  }

  [Fact]
  public async Task CreateItineraryTask_Returns403_WhenMercaderista()
  {
    var create = new { order = 1, type = "Text", title = "Forbidden", isRequired = true };
    var resp = await _anaClient.PostAsJsonAsync("/api/fieldex/itineraries/1/tasks", create);
    resp.StatusCode.ShouldBe(HttpStatusCode.Forbidden);
  }

  // ── VisitTask operations ────────────────────────────────────────────────────

  [Fact]
  public async Task ListVisitTasks_ReturnsTasksAfterMaterialization()
  {
    // Create an itinerary with a task and materialize
    var itinerary = await CreateItineraryWithTaskAsync();
    var visitDate = itinerary.Upcoming.First();

    var visitsResp = await _client.GetAsync($"/api/fieldex/visits?date={visitDate}");
    var visits = await visitsResp.Content.ReadFromJsonAsync<List<VisitTestDto>>();
    var visit = visits!.First(v => v.ItineraryId == itinerary.Id);

    var tasksResp = await _client.GetAsync($"/api/fieldex/visits/{visit.Id}/tasks");
    tasksResp.StatusCode.ShouldBe(HttpStatusCode.OK);
    var tasks = await tasksResp.Content.ReadFromJsonAsync<List<VisitTaskTestDto>>();
    tasks.ShouldNotBeNull();
    tasks.ShouldContain(t => t.Title == "Foto test" && t.Status == "Pending");
  }

  [Fact]
  public async Task CompleteVisitTask_SetsStatusCompleted()
  {
    var (visitId, taskId) = await GetVisitTaskIdAsync();

    var payload = new { numericValue = (decimal?)null, textValue = (string?)null, completedBool = true };
    var resp = await _anaClient.PostAsJsonAsync($"/api/fieldex/visit-tasks/{taskId}/complete", payload);
    resp.StatusCode.ShouldBe(HttpStatusCode.OK);
    var updated = await resp.Content.ReadFromJsonAsync<VisitTaskTestDto>();
    updated!.Status.ShouldBe("Completed");
    updated.CompletedAt.ShouldNotBeNull();
  }

  // ── Helpers ─────────────────────────────────────────────────────────────────

  private async Task<ItineraryTestDto> CreateItineraryWithTaskAsync()
  {
    var create = new
    {
      userId = 3, pointOfSaleId = 1, name = "Task test itinerary",
      daysOfWeekMask = 127, startDate = DateTime.Today.ToString("yyyy-MM-dd"),
      endDate = DateTime.Today.AddDays(14).ToString("yyyy-MM-dd")
    };
    var itin = (await (await _client.PostAsJsonAsync("/api/fieldex/itineraries", create))
      .Content.ReadFromJsonAsync<ItineraryTestDto>())!;

    await _client.PostAsJsonAsync($"/api/fieldex/itineraries/{itin.Id}/tasks",
      new { order = 1, type = "Checklist", title = "Foto test", isRequired = true });

    // Re-trigger materialization via PUT (which purges + re-materializes with tasks)
    await _client.PutAsJsonAsync($"/api/fieldex/itineraries/{itin.Id}", create);

    return (await _client.GetAsync($"/api/fieldex/itineraries/{itin.Id}"))
      .Content.ReadFromJsonAsync<ItineraryTestDto>().Result!;
  }

  private async Task<(int visitId, int taskId)> GetVisitTaskIdAsync()
  {
    var itin = await CreateItineraryWithTaskAsync();
    var visitDate = itin.Upcoming.First();
    var visits = await _client.GetAsync($"/api/fieldex/visits?date={visitDate}");
    var visitList = await visits.Content.ReadFromJsonAsync<List<VisitTestDto>>();
    var visit = visitList!.First(v => v.ItineraryId == itin.Id);

    // Check in first so Ana can complete task
    await _anaClient.PostAsJsonAsync($"/api/fieldex/visits/{visit.Id}/checkin",
      new { latitude = 18.4861, longitude = -69.9312 });

    var tasksResp = await _anaClient.GetAsync($"/api/fieldex/visits/{visit.Id}/tasks");
    var tasks = await tasksResp.Content.ReadFromJsonAsync<List<VisitTaskTestDto>>();
    return (visit.Id, tasks!.First().Id);
  }
}

// DTOs for test deserialization
file record ItineraryTaskTestDto(int Id, int ItineraryId, int Order, string Type, string Title,
  string? Description, bool IsRequired, int? MinPhotos, string? NumericUnit);

file record VisitTaskTestDto(int Id, int VisitId, string Type, string Title, string Status,
  decimal? CompletedNumericValue, string? CompletedTextValue, bool? CompletedBool,
  string? CompletedAt, string? ReviewComment, List<object> Photos);

file record VisitTestDto(int Id, int UserId, int PointOfSaleId, int? ItineraryId, string Status,
  string PlannedDate);
```

- [ ] **Step 2: Create `TaskEndpoints.cs` with all endpoint classes**

Create `backend/src/wonderd3v.Web/FieldEx/Tasks/TaskEndpoints.cs`:

```csharp
using System.Security.Claims;
using wonderd3v.Core.FieldExAggregate;
using wonderd3v.Infrastructure.Data;
using wonderd3v.Infrastructure.Storage;

namespace wonderd3v.Web.FieldEx.Tasks;

// ── DTOs ────────────────────────────────────────────────────────────────────

public record ItineraryTaskDto(
  int Id, int ItineraryId, int Order, string Type, string Title,
  string? Description, bool IsRequired, int? MinPhotos, string? NumericUnit);

public record VisitTaskDto(
  int Id, int VisitId, int? SourceTaskId, int Order, string Type, string Title,
  string? Description, bool IsRequired, int? MinPhotos, string? NumericUnit,
  string Status, decimal? CompletedNumericValue, string? CompletedTextValue,
  bool? CompletedBool, string? CompletedAt, int? ReviewedById, string? ReviewedAt,
  string? ReviewComment, List<TaskPhotoDto> Photos);

public record TaskPhotoDto(int Id, int VisitTaskId, string Url, string UploadedAt, int UploadedById);

public record CreateItineraryTaskRequest(
  int Order, string Type, string Title, string? Description, bool IsRequired,
  int? MinPhotos, string? NumericUnit);

public record UpdateItineraryTaskRequest(
  int Order, string Type, string Title, string? Description, bool IsRequired,
  int? MinPhotos, string? NumericUnit);

public record ReorderItem(int Id, int Order);

public record CompleteVisitTaskRequest(
  decimal? NumericValue, string? TextValue, bool? CompletedBool);

// ── Helpers ──────────────────────────────────────────────────────────────────

file static class TaskMapper
{
  internal static ItineraryTaskDto ToDto(ItineraryTask t) =>
    new(t.Id, t.ItineraryId, t.Order, t.Type.ToString(), t.Title,
        t.Description, t.IsRequired, t.MinPhotos, t.NumericUnit);

  internal static VisitTaskDto ToDto(VisitTask t, string baseUrl) =>
    new(t.Id, t.VisitId, t.SourceTaskId, t.Order, t.Type.ToString(), t.Title,
        t.Description, t.IsRequired, t.MinPhotos, t.NumericUnit,
        t.Status.ToString(), t.CompletedNumericValue, t.CompletedTextValue,
        t.CompletedBool, t.CompletedAt?.ToString("O"), t.ReviewedById,
        t.ReviewedAt?.ToString("O"), t.ReviewComment,
        t.Photos.Select(p => new TaskPhotoDto(
          p.Id, p.VisitTaskId, $"{baseUrl}/api/fieldex/uploads/{p.FilePath}",
          p.UploadedAt.ToString("O"), p.UploadedById)).ToList());
}

// ── Itinerary template task endpoints ────────────────────────────────────────

public class ListItineraryTasksEndpoint(AppDbContext db) : EndpointWithoutRequest<List<ItineraryTaskDto>>
{
  public override void Configure() { Get("/api/fieldex/itineraries/{id}/tasks"); Claims("tenantId"); }

  public override async Task HandleAsync(CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var id = Route<int>("id");

    var itinerary = await db.VisitItineraries.FirstOrDefaultAsync(i => i.Id == id && i.TenantId == tenantId, ct);
    if (itinerary is null) { await SendNotFoundAsync(ct); return; }

    var tasks = await db.ItineraryTasks
      .Where(t => t.ItineraryId == id)
      .OrderBy(t => t.Order)
      .ToListAsync(ct);

    await SendOkAsync(tasks.Select(TaskMapper.ToDto).ToList(), ct);
  }
}

public class CreateItineraryTaskEndpoint(AppDbContext db) : Endpoint<CreateItineraryTaskRequest, ItineraryTaskDto>
{
  public override void Configure()
  {
    Post("/api/fieldex/itineraries/{id}/tasks");
    Claims("tenantId");
    Roles("Director", "Supervisor");
  }

  public override async Task HandleAsync(CreateItineraryTaskRequest req, CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var id = Route<int>("id");

    var itinerary = await db.VisitItineraries.FirstOrDefaultAsync(i => i.Id == id && i.TenantId == tenantId, ct);
    if (itinerary is null) { await SendNotFoundAsync(ct); return; }

    if (!Enum.TryParse<VisitTaskType>(req.Type, out var taskType))
    { AddError("type", "Invalid task type."); await SendErrorsAsync(400, ct); return; }

    var task = new ItineraryTask
    {
      ItineraryId = id,
      Order = req.Order,
      Type = taskType,
      Title = req.Title,
      Description = req.Description,
      IsRequired = req.IsRequired,
      MinPhotos = req.MinPhotos,
      NumericUnit = req.NumericUnit
    };
    db.ItineraryTasks.Add(task);
    await db.SaveChangesAsync(ct);
    await SendAsync(TaskMapper.ToDto(task), 201, ct);
  }
}

public class UpdateItineraryTaskEndpoint(AppDbContext db) : Endpoint<UpdateItineraryTaskRequest, ItineraryTaskDto>
{
  public override void Configure()
  {
    Put("/api/fieldex/itinerary-tasks/{taskId}");
    Claims("tenantId");
    Roles("Director", "Supervisor");
  }

  public override async Task HandleAsync(UpdateItineraryTaskRequest req, CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var taskId = Route<int>("taskId");

    var task = await db.ItineraryTasks
      .Include(t => t.Itinerary)
      .FirstOrDefaultAsync(t => t.Id == taskId && t.Itinerary!.TenantId == tenantId, ct);
    if (task is null) { await SendNotFoundAsync(ct); return; }

    if (!Enum.TryParse<VisitTaskType>(req.Type, out var taskType))
    { AddError("type", "Invalid task type."); await SendErrorsAsync(400, ct); return; }

    task.Order = req.Order;
    task.Type = taskType;
    task.Title = req.Title;
    task.Description = req.Description;
    task.IsRequired = req.IsRequired;
    task.MinPhotos = req.MinPhotos;
    task.NumericUnit = req.NumericUnit;
    await db.SaveChangesAsync(ct);
    await SendOkAsync(TaskMapper.ToDto(task), ct);
  }
}

public class DeleteItineraryTaskEndpoint(AppDbContext db) : EndpointWithoutRequest
{
  public override void Configure()
  {
    Delete("/api/fieldex/itinerary-tasks/{taskId}");
    Claims("tenantId");
    Roles("Director", "Supervisor");
  }

  public override async Task HandleAsync(CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var taskId = Route<int>("taskId");

    var task = await db.ItineraryTasks
      .Include(t => t.Itinerary)
      .FirstOrDefaultAsync(t => t.Id == taskId && t.Itinerary!.TenantId == tenantId, ct);
    if (task is null) { await SendNotFoundAsync(ct); return; }

    db.ItineraryTasks.Remove(task);
    await db.SaveChangesAsync(ct);
    await SendNoContentAsync(ct);
  }
}

public class ReorderItineraryTasksEndpoint(AppDbContext db) : Endpoint<List<ReorderItem>>
{
  public override void Configure()
  {
    Put("/api/fieldex/itineraries/{id}/tasks/reorder");
    Claims("tenantId");
    Roles("Director", "Supervisor");
  }

  public override async Task HandleAsync(List<ReorderItem> req, CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var id = Route<int>("id");

    var itinerary = await db.VisitItineraries.FirstOrDefaultAsync(i => i.Id == id && i.TenantId == tenantId, ct);
    if (itinerary is null) { await SendNotFoundAsync(ct); return; }

    var tasks = await db.ItineraryTasks.Where(t => t.ItineraryId == id).ToListAsync(ct);
    foreach (var item in req)
    {
      var task = tasks.FirstOrDefault(t => t.Id == item.Id);
      if (task is not null) task.Order = item.Order;
    }
    await db.SaveChangesAsync(ct);
    await SendNoContentAsync(ct);
  }
}

// ── Visit task endpoints ──────────────────────────────────────────────────────

public class ListVisitTasksEndpoint(AppDbContext db) : EndpointWithoutRequest<List<VisitTaskDto>>
{
  public override void Configure() { Get("/api/fieldex/visits/{id}/tasks"); Claims("tenantId"); }

  public override async Task HandleAsync(CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var id = Route<int>("id");

    var visit = await db.Visits.FirstOrDefaultAsync(v => v.Id == id && v.TenantId == tenantId, ct);
    if (visit is null) { await SendNotFoundAsync(ct); return; }

    var tasks = await db.VisitTasks
      .Include(t => t.Photos)
      .Where(t => t.VisitId == id)
      .OrderBy(t => t.Order)
      .ToListAsync(ct);

    var baseUrl = $"{HttpContext.Request.Scheme}://{HttpContext.Request.Host}";
    await SendOkAsync(tasks.Select(t => TaskMapper.ToDto(t, baseUrl)).ToList(), ct);
  }
}

public class CompleteVisitTaskEndpoint(AppDbContext db) : Endpoint<CompleteVisitTaskRequest, VisitTaskDto>
{
  public override void Configure()
  {
    Post("/api/fieldex/visit-tasks/{taskId}/complete");
    Claims("tenantId");
  }

  public override async Task HandleAsync(CompleteVisitTaskRequest req, CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var userId = int.Parse(User.FindFirst(ClaimTypes.NameIdentifier)!.Value);
    var role = User.FindFirst(ClaimTypes.Role)?.Value;
    var taskId = Route<int>("taskId");

    var task = await db.VisitTasks
      .Include(t => t.Visit)
      .Include(t => t.Photos)
      .FirstOrDefaultAsync(t => t.Id == taskId && t.Visit!.TenantId == tenantId, ct);
    if (task is null) { await SendNotFoundAsync(ct); return; }

    if (role == "Promoter" && task.Visit!.UserId != userId)
    { await SendForbiddenAsync(ct); return; }

    if (task.Status == VisitTaskStatus.Approved)
    { AddError("status", "Task is already approved."); await SendErrorsAsync(409, ct); return; }

    task.Status = VisitTaskStatus.Completed;
    task.CompletedNumericValue = req.NumericValue;
    task.CompletedTextValue = req.TextValue;
    task.CompletedBool = req.CompletedBool;
    task.CompletedAt = DateTimeOffset.UtcNow;
    // Clear review fields if this is a resubmission after rejection
    task.ReviewedById = null;
    task.ReviewedAt = null;
    task.ReviewComment = null;
    await db.SaveChangesAsync(ct);

    var baseUrl = $"{HttpContext.Request.Scheme}://{HttpContext.Request.Host}";
    await SendOkAsync(TaskMapper.ToDto(task, baseUrl), ct);
  }
}

public class UploadTaskPhotoEndpoint(AppDbContext db, IPhotoStorage photoStorage)
  : EndpointWithoutRequest<TaskPhotoDto>
{
  public override void Configure()
  {
    Post("/api/fieldex/visit-tasks/{taskId}/photos");
    Claims("tenantId");
    AllowFileUploads();
  }

  public override async Task HandleAsync(CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var userId = int.Parse(User.FindFirst(ClaimTypes.NameIdentifier)!.Value);
    var role = User.FindFirst(ClaimTypes.Role)?.Value;
    var taskId = Route<int>("taskId");

    var task = await db.VisitTasks
      .Include(t => t.Visit)
      .FirstOrDefaultAsync(t => t.Id == taskId && t.Visit!.TenantId == tenantId, ct);
    if (task is null) { await SendNotFoundAsync(ct); return; }

    if (role == "Promoter" && task.Visit!.UserId != userId)
    { await SendForbiddenAsync(ct); return; }

    var file = Files.FirstOrDefault();
    if (file is null) { AddError("file", "No file provided."); await SendErrorsAsync(400, ct); return; }

    var ext = Path.GetExtension(file.FileName).ToLowerInvariant();
    if (ext is not ".jpg" and not ".jpeg" and not ".png" and not ".webp")
    { AddError("file", "Only JPEG, PNG, and WebP files are accepted."); await SendErrorsAsync(415, ct); return; }

    if (file.Length > 10 * 1024 * 1024)
    { AddError("file", "File exceeds the 10 MB limit."); await SendErrorsAsync(400, ct); return; }

    string relativePath;
    using (var stream = file.OpenReadStream())
      relativePath = await photoStorage.SaveAsync(stream, ext, $"visits/{task.VisitId}", ct);

    var photo = new TaskPhoto
    {
      VisitTaskId = taskId,
      FilePath = relativePath,
      UploadedAt = DateTimeOffset.UtcNow,
      UploadedById = userId
    };
    db.TaskPhotos.Add(photo);
    await db.SaveChangesAsync(ct);

    var baseUrl = $"{HttpContext.Request.Scheme}://{HttpContext.Request.Host}";
    await SendAsync(
      new TaskPhotoDto(photo.Id, photo.VisitTaskId,
        $"{baseUrl}/api/fieldex/uploads/{photo.FilePath}",
        photo.UploadedAt.ToString("O"), photo.UploadedById), 201, ct);
  }
}

public class DeleteTaskPhotoEndpoint(AppDbContext db, IPhotoStorage photoStorage) : EndpointWithoutRequest
{
  public override void Configure()
  {
    Delete("/api/fieldex/task-photos/{photoId}");
    Claims("tenantId");
  }

  public override async Task HandleAsync(CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var userId = int.Parse(User.FindFirst(ClaimTypes.NameIdentifier)!.Value);
    var role = User.FindFirst(ClaimTypes.Role)?.Value;
    var photoId = Route<int>("photoId");

    var photo = await db.TaskPhotos
      .Include(p => p.VisitTask)
      .ThenInclude(t => t!.Visit)
      .FirstOrDefaultAsync(p => p.Id == photoId && p.VisitTask!.Visit!.TenantId == tenantId, ct);
    if (photo is null) { await SendNotFoundAsync(ct); return; }

    if (role == "Promoter" && photo.VisitTask!.Visit!.UserId != userId)
    { await SendForbiddenAsync(ct); return; }

    await photoStorage.DeleteAsync(photo.FilePath, ct);
    db.TaskPhotos.Remove(photo);
    await db.SaveChangesAsync(ct);
    await SendNoContentAsync(ct);
  }
}
```

- [ ] **Step 3: Build to verify zero warnings**

```bash
cd backend
dotnet build
```

Expected: Build succeeded. 0 Warning(s). 0 Error(s).

- [ ] **Step 4: Commit**

```bash
git add backend/src/wonderd3v.Web/FieldEx/Tasks/ backend/tests/wonderd3v.FunctionalTests/ApiEndpoints/FieldEx/VisitTaskEndpointTests.cs
git commit -m "$(cat <<'EOF'
feat: add task template CRUD and visit task completion endpoints

Template CRUD: GET/POST/PUT/DELETE/reorder on itinerary tasks.
Visit task ops: GET tasks on visit, POST complete, POST/DELETE photos.
Role guards: Promoter cannot manage templates or access other users tasks.

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
EOF
)"
```

---

## Task 7: Photo Download Endpoint + Program.cs

**Files:**
- Create: `backend/src/wonderd3v.Web/FieldEx/Uploads/UploadEndpoints.cs`
- Modify: `backend/src/wonderd3v.Web/Program.cs`

- [ ] **Step 1: Create `UploadEndpoints.cs`**

```csharp
using wonderd3v.Infrastructure.Data;
using wonderd3v.Infrastructure.Storage;

namespace wonderd3v.Web.FieldEx.Uploads;

public class DownloadPhotoEndpoint(AppDbContext db, IPhotoStorage photoStorage) : EndpointWithoutRequest
{
  public override void Configure()
  {
    Get("/api/fieldex/uploads/{**relativePath}");
    Claims("tenantId");
  }

  public override async Task HandleAsync(CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst(System.Security.Claims.ClaimTypes.System)!.Value);
    tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var relativePath = Route<string>("relativePath")!;

    // Prevent path traversal
    if (relativePath.Contains("..") || Path.IsPathRooted(relativePath))
    { await SendForbiddenAsync(ct); return; }

    // Tenant isolation: verify the photo belongs to this tenant
    var photo = await db.TaskPhotos
      .Include(p => p.VisitTask)
      .ThenInclude(t => t!.Visit)
      .FirstOrDefaultAsync(p => p.FilePath == relativePath
        && p.VisitTask!.Visit!.TenantId == tenantId, ct);

    if (photo is null) { await SendForbiddenAsync(ct); return; }

    var stream = await photoStorage.OpenReadAsync(relativePath, ct);
    var ext = Path.GetExtension(relativePath).ToLowerInvariant();
    var contentType = ext switch
    {
      ".png" => "image/png",
      ".webp" => "image/webp",
      _ => "image/jpeg"
    };
    await SendStreamAsync(stream, contentType: contentType, cancellation: ct);
  }
}
```

Note: The first two lines in `HandleAsync` above contain a typo artefact — replace them with just:
```csharp
var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
```

- [ ] **Step 2: Register `IPhotoStorage` and set request body limit in `Program.cs`**

In `Program.cs`, locate the service registration section (near `builder.Services.AddFastEndpoints()`). Add:

```csharp
var uploadsRoot = Path.Combine(builder.Environment.ContentRootPath, "uploads");
builder.Services.AddSingleton<IPhotoStorage>(new LocalPhotoStorage(uploadsRoot));
```

Also add the `using` directive at the top of `Program.cs`:

```csharp
using wonderd3v.Infrastructure.Storage;
```

Then, after `builder.WebHost.Configure...` or just before `app.Run()`, set the body size limit:

```csharp
builder.WebHost.ConfigureKestrel(options =>
  options.Limits.MaxRequestBodySize = 10 * 1024 * 1024); // 10 MB
```

Also register `IPhotoStorage` in the materializer — since `ItineraryMaterializer` now depends on `IPhotoStorage`, verify that `Program.cs` still registers the materializer as scoped. The `LocalPhotoStorage` is a singleton, which is compatible with a scoped consumer.

- [ ] **Step 3: Build to verify zero warnings**

```bash
cd backend
dotnet build
```

Expected: Build succeeded. 0 Warning(s). 0 Error(s).

- [ ] **Step 4: Commit**

```bash
git add backend/src/wonderd3v.Web/FieldEx/Uploads/ backend/src/wonderd3v.Web/Program.cs
git commit -m "$(cat <<'EOF'
feat: add photo download endpoint and register photo storage

GET /api/fieldex/uploads/{**relativePath} streams files from disk with
tenant-isolation check. IPhotoStorage registered as singleton; Kestrel
body limit set to 10 MB.

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
EOF
)"
```

---

## Task 8: Frontend — api.ts Types + Functions

**Files:**
- Modify: `frontend/src/lib/api.ts`

- [ ] **Step 1: Add types after the existing `Itinerary`/`CreateItineraryPayload` types**

Find the `Itinerary` type in `api.ts` and add below the itinerary section:

```ts
export type VisitTaskType = 'Photo' | 'Checklist' | 'Numeric' | 'Text'
export type VisitTaskStatus = 'Pending' | 'Completed' | 'Approved' | 'Rejected'

export interface ItineraryTask {
  id: number
  itineraryId: number
  order: number
  type: VisitTaskType
  title: string
  description: string | null
  isRequired: boolean
  minPhotos: number | null
  numericUnit: string | null
}

export interface TaskPhoto {
  id: number
  visitTaskId: number
  url: string
  uploadedAt: string
  uploadedById: number
}

export interface VisitTask extends Omit<ItineraryTask, 'itineraryId'> {
  visitId: number
  sourceTaskId: number | null
  status: VisitTaskStatus
  completedNumericValue: number | null
  completedTextValue: string | null
  completedBool: boolean | null
  completedAt: string | null
  reviewedById: number | null
  reviewedAt: string | null
  reviewComment: string | null
  photos: TaskPhoto[]
}

export interface CreateItineraryTaskPayload {
  order: number
  type: VisitTaskType
  title: string
  description?: string | null
  isRequired: boolean
  minPhotos?: number | null
  numericUnit?: string | null
}

export interface CompleteVisitTaskPayload {
  numericValue?: number | null
  textValue?: string | null
  completedBool?: boolean | null
}
```

- [ ] **Step 2: Add API functions after the itinerary functions**

```ts
// ── Itinerary task templates ──────────────────────────────────────────────────
export const listItineraryTasks = (itineraryId: number) =>
  api.get<ItineraryTask[]>(`/itineraries/${itineraryId}/tasks`)

export const createItineraryTask = (itineraryId: number, data: CreateItineraryTaskPayload) =>
  api.post<ItineraryTask>(`/itineraries/${itineraryId}/tasks`, data)

export const updateItineraryTask = (taskId: number, data: CreateItineraryTaskPayload) =>
  api.put<ItineraryTask>(`/itinerary-tasks/${taskId}`, data)

export const deleteItineraryTask = (taskId: number) =>
  api.delete(`/itinerary-tasks/${taskId}`)

export const reorderItineraryTasks = (itineraryId: number, items: { id: number; order: number }[]) =>
  api.put(`/itineraries/${itineraryId}/tasks/reorder`, items)

// ── Visit task operations ─────────────────────────────────────────────────────
export const listVisitTasks = (visitId: number) =>
  api.get<VisitTask[]>(`/visits/${visitId}/tasks`)

export const completeVisitTask = ({ taskId, data }: { taskId: number; data: CompleteVisitTaskPayload }) =>
  api.post<VisitTask>(`/visit-tasks/${taskId}/complete`, data)

export const uploadTaskPhoto = (taskId: number, file: File) => {
  const form = new FormData()
  form.append('file', file)
  return api.post<TaskPhoto>(`/visit-tasks/${taskId}/photos`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
}

export const deleteTaskPhoto = (photoId: number) =>
  api.delete(`/task-photos/${photoId}`)
```

- [ ] **Step 3: Build to verify TypeScript compiles cleanly**

```bash
cd frontend
npm run build
```

Expected: No TypeScript errors. Bundle produced.

- [ ] **Step 4: Commit**

```bash
git add frontend/src/lib/api.ts
git commit -m "$(cat <<'EOF'
feat: add task and photo types and API helpers in api.ts

ItineraryTask, VisitTask, TaskPhoto types + 9 functions covering
template CRUD, visit task completion, and photo upload/delete.

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
EOF
)"
```

---

## Task 9: Frontend — Itinerary Detail Panel Tareas Section

**Files:**
- Modify: `frontend/src/pages/ItinerariesPage.tsx`

The selected itinerary detail panel (the right-side panel shown when `selected` is not null) needs a **Tareas** section below the existing upcoming-dates section. Directors/Supervisors (`canManage`) can add, edit inline, and delete tasks. All users can view.

- [ ] **Step 1: Add `TaskPanel` component inline in `ItinerariesPage.tsx`**

At the top of the file, add the new imports:

```ts
import {
  listItineraryTasks, createItineraryTask, updateItineraryTask,
  deleteItineraryTask,
  type ItineraryTask, type CreateItineraryTaskPayload, type VisitTaskType,
} from '../lib/api'
```

- [ ] **Step 2: Add the `ItineraryTaskPanel` component (place above the `export default` function)**

```tsx
const TASK_TYPE_LABELS: Record<VisitTaskType, string> = {
  Photo: 'Foto', Checklist: 'Check', Numeric: 'Numérico', Text: 'Texto',
}

function ItineraryTaskPanel({ itineraryId, canManage }: { itineraryId: number; canManage: boolean }) {
  const qc = useQueryClient()
  const { data: tasks = [] } = useQuery({
    queryKey: ['itinerary-tasks', itineraryId],
    queryFn: () => listItineraryTasks(itineraryId).then(r => r.data),
  })

  const [showForm, setShowForm] = useState(false)
  const [editingTask, setEditingTask] = useState<ItineraryTask | null>(null)
  const [form, setForm] = useState<CreateItineraryTaskPayload>({
    order: 1, type: 'Checklist', title: '', isRequired: true,
  })

  const invalidate = () => qc.invalidateQueries({ queryKey: ['itinerary-tasks', itineraryId] })

  const createMut = useMutation({
    mutationFn: (data: CreateItineraryTaskPayload) => createItineraryTask(itineraryId, data),
    onSuccess: () => { invalidate(); setShowForm(false) },
  })
  const updateMut = useMutation({
    mutationFn: ({ id, data }: { id: number; data: CreateItineraryTaskPayload }) => updateItineraryTask(id, data),
    onSuccess: () => { invalidate(); setEditingTask(null) },
  })
  const deleteMut = useMutation({
    mutationFn: deleteItineraryTask,
    onSuccess: invalidate,
  })

  const openCreate = () => {
    setForm({ order: (tasks.length + 1), type: 'Checklist', title: '', isRequired: true })
    setShowForm(true)
    setEditingTask(null)
  }

  const openEdit = (t: ItineraryTask) => {
    setForm({ order: t.order, type: t.type, title: t.title, description: t.description ?? undefined, isRequired: t.isRequired, minPhotos: t.minPhotos ?? undefined, numericUnit: t.numericUnit ?? undefined })
    setEditingTask(t)
    setShowForm(false)
  }

  const submit = () => {
    if (!form.title.trim()) return
    if (editingTask) updateMut.mutate({ id: editingTask.id, data: form })
    else createMut.mutate(form)
  }

  return (
    <div className="mt-4 border-t pt-4">
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-semibold text-gray-700">Tareas</span>
        {canManage && (
          <button onClick={openCreate} className="text-xs text-indigo-600 hover:underline flex items-center gap-1">
            <Plus size={12} /> Agregar
          </button>
        )}
      </div>

      {tasks.map(t => (
        <div key={t.id} className={clsx('flex items-start gap-2 py-1.5 border-b last:border-0', editingTask?.id === t.id && 'bg-indigo-50 rounded px-1')}>
          <span className={clsx('text-xs px-1.5 py-0.5 rounded font-medium shrink-0', {
            'bg-blue-100 text-blue-700': t.type === 'Photo',
            'bg-green-100 text-green-700': t.type === 'Checklist',
            'bg-amber-100 text-amber-700': t.type === 'Numeric',
            'bg-gray-100 text-gray-600': t.type === 'Text',
          })}>{TASK_TYPE_LABELS[t.type]}</span>
          <div className="flex-1 min-w-0">
            {editingTask?.id === t.id ? (
              <div className="flex flex-col gap-1">
                <input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
                  className="text-xs border rounded px-2 py-1 w-full" placeholder="Título" />
                <div className="flex gap-1">
                  <select value={form.type} onChange={e => setForm(f => ({ ...f, type: e.target.value as VisitTaskType }))}
                    className="text-xs border rounded px-1 py-1">
                    {(['Photo', 'Checklist', 'Numeric', 'Text'] as VisitTaskType[]).map(v => (
                      <option key={v} value={v}>{TASK_TYPE_LABELS[v]}</option>
                    ))}
                  </select>
                  <button onClick={submit} disabled={updateMut.isPending}
                    className="text-xs bg-indigo-600 text-white px-2 py-1 rounded hover:bg-indigo-700">
                    Guardar
                  </button>
                  <button onClick={() => setEditingTask(null)} className="text-xs text-gray-500 hover:underline">
                    Cancelar
                  </button>
                </div>
              </div>
            ) : (
              <span className="text-sm text-gray-800">{t.title}{!t.isRequired && <span className="text-xs text-gray-400 ml-1">(opcional)</span>}</span>
            )}
          </div>
          {canManage && editingTask?.id !== t.id && (
            <div className="flex gap-1 shrink-0">
              <button onClick={() => openEdit(t)} className="text-gray-400 hover:text-indigo-600"><Pencil size={13} /></button>
              <button onClick={() => deleteMut.mutate(t.id)} disabled={deleteMut.isPending}
                className="text-gray-400 hover:text-red-500"><X size={13} /></button>
            </div>
          )}
        </div>
      ))}

      {showForm && (
        <div className="mt-2 flex flex-col gap-1 bg-gray-50 rounded p-2">
          <input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
            className="text-xs border rounded px-2 py-1" placeholder="Título de la tarea" />
          <div className="flex gap-1">
            <select value={form.type} onChange={e => setForm(f => ({ ...f, type: e.target.value as VisitTaskType }))}
              className="text-xs border rounded px-1 py-1 flex-1">
              {(['Photo', 'Checklist', 'Numeric', 'Text'] as VisitTaskType[]).map(v => (
                <option key={v} value={v}>{TASK_TYPE_LABELS[v]}</option>
              ))}
            </select>
            <label className="flex items-center gap-1 text-xs text-gray-600">
              <input type="checkbox" checked={form.isRequired} onChange={e => setForm(f => ({ ...f, isRequired: e.target.checked }))} />
              Requerida
            </label>
          </div>
          {form.type === 'Photo' && (
            <input type="number" min={1} value={form.minPhotos ?? 1}
              onChange={e => setForm(f => ({ ...f, minPhotos: Number(e.target.value) }))}
              className="text-xs border rounded px-2 py-1" placeholder="Mín. fotos" />
          )}
          {form.type === 'Numeric' && (
            <input value={form.numericUnit ?? ''} onChange={e => setForm(f => ({ ...f, numericUnit: e.target.value }))}
              className="text-xs border rounded px-2 py-1" placeholder="Unidad (ej: unidades)" />
          )}
          <div className="flex gap-1">
            <button onClick={submit} disabled={createMut.isPending}
              className="text-xs bg-indigo-600 text-white px-2 py-1 rounded hover:bg-indigo-700">
              Guardar
            </button>
            <button onClick={() => setShowForm(false)} className="text-xs text-gray-500 hover:underline">Cancelar</button>
          </div>
        </div>
      )}
    </div>
  )
}
```

- [ ] **Step 3: Add `<ItineraryTaskPanel>` at the bottom of the detail panel**

In the existing detail panel JSX (the right panel shown when `selected` is not null), find the section that renders the upcoming dates list and add after it:

```tsx
<ItineraryTaskPanel itineraryId={selected.id} canManage={canManage} />
```

- [ ] **Step 4: Build to verify zero TypeScript errors**

```bash
cd frontend
npm run build
```

Expected: No errors.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/pages/ItinerariesPage.tsx
git commit -m "$(cat <<'EOF'
feat: add Tareas section to Itinerary detail panel

Directors and Supervisors can add, edit inline, and delete template
tasks per itinerary. Type badge, required toggle, and type-specific
fields (min photos for Photo, unit for Numeric).

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
EOF
)"
```

---

## Task 10: Frontend — Visit Detail Tareas Tab + Components

**Files:**
- Create: `frontend/src/components/TaskList.tsx`
- Create: `frontend/src/components/PhotoUpload.tsx`
- Modify: `frontend/src/pages/VisitsPage.tsx`

- [ ] **Step 1: Create `PhotoUpload.tsx`**

Create `frontend/src/components/PhotoUpload.tsx`:

```tsx
import { useRef } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { uploadTaskPhoto, deleteTaskPhoto, type TaskPhoto } from '../lib/api'
import { Camera, Trash2 } from 'lucide-react'

interface Props {
  taskId: number
  visitId: number
  photos: TaskPhoto[]
  minPhotos: number | null
  disabled?: boolean
}

export default function PhotoUpload({ taskId, visitId, photos, minPhotos, disabled }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const qc = useQueryClient()
  const invalidate = () => qc.invalidateQueries({ queryKey: ['visit-tasks', visitId] })

  const uploadMut = useMutation({
    mutationFn: (file: File) => uploadTaskPhoto(taskId, file),
    onSuccess: invalidate,
  })
  const deleteMut = useMutation({
    mutationFn: deleteTaskPhoto,
    onSuccess: invalidate,
  })

  return (
    <div className="mt-1">
      <div className="flex flex-wrap gap-2">
        {photos.map(p => (
          <div key={p.id} className="relative group w-16 h-16">
            <img src={p.url} alt="evidencia" className="w-16 h-16 object-cover rounded border" />
            {!disabled && (
              <button onClick={() => deleteMut.mutate(p.id)}
                className="absolute top-0 right-0 hidden group-hover:flex bg-red-600 text-white rounded-full p-0.5">
                <Trash2 size={10} />
              </button>
            )}
          </div>
        ))}
        {!disabled && (
          <button onClick={() => inputRef.current?.click()}
            disabled={uploadMut.isPending}
            className="w-16 h-16 border-2 border-dashed border-gray-300 rounded flex items-center justify-center text-gray-400 hover:border-indigo-400 hover:text-indigo-500">
            <Camera size={20} />
          </button>
        )}
      </div>
      {minPhotos && (
        <p className="text-xs text-gray-400 mt-1">
          {photos.length}/{minPhotos} foto{minPhotos !== 1 ? 's' : ''} requerida{minPhotos !== 1 ? 's' : ''}
        </p>
      )}
      <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
        onChange={e => { const f = e.target.files?.[0]; if (f) uploadMut.mutate(f); e.target.value = '' }} />
    </div>
  )
}
```

- [ ] **Step 2: Create `TaskList.tsx`**

Create `frontend/src/components/TaskList.tsx`:

```tsx
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { listVisitTasks, completeVisitTask, type VisitTask, type VisitTaskStatus } from '../lib/api'
import PhotoUpload from './PhotoUpload'
import { clsx } from 'clsx'
import { CheckCircle, Clock, XCircle } from 'lucide-react'
import { useState } from 'react'

const STATUS_CONFIG: Record<VisitTaskStatus, { label: string; icon: React.ReactNode; className: string }> = {
  Pending:   { label: 'Pendiente',  icon: <Clock size={13} />,        className: 'text-gray-500 bg-gray-100' },
  Completed: { label: 'Completada', icon: <CheckCircle size={13} />,  className: 'text-blue-700 bg-blue-100' },
  Approved:  { label: 'Aprobada',   icon: <CheckCircle size={13} />,  className: 'text-green-700 bg-green-100' },
  Rejected:  { label: 'Rechazada',  icon: <XCircle size={13} />,      className: 'text-red-700 bg-red-100' },
}

function TaskRow({ task, visitId, canComplete }: { task: VisitTask; visitId: number; canComplete: boolean }) {
  const qc = useQueryClient()
  const [numVal, setNumVal] = useState(task.completedNumericValue?.toString() ?? '')
  const [textVal, setTextVal] = useState(task.completedTextValue ?? '')
  const [boolVal, setBoolVal] = useState(task.completedBool ?? false)

  const completeMut = useMutation({
    mutationFn: () => completeVisitTask({
      taskId: task.id,
      data: {
        numericValue: task.type === 'Numeric' ? parseFloat(numVal) : undefined,
        textValue: task.type === 'Text' ? textVal : undefined,
        completedBool: task.type === 'Checklist' ? boolVal : undefined,
      },
    }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['visit-tasks', visitId] }),
  })

  const alreadyDone = task.status === 'Completed' || task.status === 'Approved'
  const cfg = STATUS_CONFIG[task.status]

  return (
    <div className="py-3 border-b last:border-0">
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-gray-800">{task.title}</span>
            {!task.isRequired && <span className="text-xs text-gray-400">(opcional)</span>}
          </div>
          {task.description && <p className="text-xs text-gray-500 mt-0.5">{task.description}</p>}

          {task.status === 'Rejected' && task.reviewComment && (
            <p className="text-xs text-red-600 mt-1 bg-red-50 rounded px-2 py-1">
              Rechazada: {task.reviewComment}
            </p>
          )}

          {/* Type-specific input */}
          {canComplete && !alreadyDone && (
            <div className="mt-2">
              {task.type === 'Checklist' && (
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input type="checkbox" checked={boolVal} onChange={e => setBoolVal(e.target.checked)}
                    className="rounded" />
                  Completado
                </label>
              )}
              {task.type === 'Numeric' && (
                <div className="flex items-center gap-2">
                  <input type="number" value={numVal} onChange={e => setNumVal(e.target.value)}
                    className="border rounded px-2 py-1 text-sm w-24" placeholder="0" />
                  {task.numericUnit && <span className="text-xs text-gray-500">{task.numericUnit}</span>}
                </div>
              )}
              {task.type === 'Text' && (
                <textarea value={textVal} onChange={e => setTextVal(e.target.value)}
                  className="border rounded px-2 py-1 text-sm w-full" rows={2} placeholder="Descripción..." />
              )}
            </div>
          )}

          {/* Photo upload */}
          {task.type === 'Photo' && (
            <PhotoUpload
              taskId={task.id}
              visitId={visitId}
              photos={task.photos}
              minPhotos={task.minPhotos}
              disabled={!canComplete || alreadyDone}
            />
          )}

          {/* Submit button */}
          {canComplete && !alreadyDone && (task.type !== 'Photo' || task.photos.length > 0) && (
            <button onClick={() => completeMut.mutate()} disabled={completeMut.isPending}
              className="mt-2 text-xs bg-indigo-600 text-white px-3 py-1 rounded hover:bg-indigo-700 disabled:opacity-50">
              {completeMut.isPending ? 'Guardando...' : 'Marcar completada'}
            </button>
          )}
        </div>

        <span className={clsx('flex items-center gap-1 text-xs px-2 py-0.5 rounded-full shrink-0 font-medium', cfg.className)}>
          {cfg.icon}{cfg.label}
        </span>
      </div>
    </div>
  )
}

interface Props {
  visitId: number
  canComplete: boolean
}

export default function TaskList({ visitId, canComplete }: Props) {
  const { data: tasks = [], isLoading } = useQuery({
    queryKey: ['visit-tasks', visitId],
    queryFn: () => listVisitTasks(visitId).then(r => r.data),
  })

  if (isLoading) return <p className="text-sm text-gray-400 py-2">Cargando tareas...</p>
  if (tasks.length === 0) return <p className="text-sm text-gray-400 py-2">No hay tareas para esta visita.</p>

  const total = tasks.filter(t => t.isRequired).length
  const done = tasks.filter(t => t.isRequired && (t.status === 'Completed' || t.status === 'Approved')).length

  return (
    <div>
      <p className="text-xs text-gray-500 mb-2">{done}/{total} tareas requeridas completadas</p>
      {tasks.map(t => (
        <TaskRow key={t.id} task={t} visitId={visitId} canComplete={canComplete} />
      ))}
    </div>
  )
}
```

- [ ] **Step 3: Add Tareas tab to `VisitsPage.tsx` detail panel**

In `VisitsPage.tsx`, find the detail panel (right side panel shown when `selected` is not null).

Add this import at the top:

```ts
import TaskList from '../components/TaskList'
```

In the detail panel body, add a tab switcher. Find the section that shows visit details (notes, score, etc.) and wrap the existing content + new TaskList in tabs:

```tsx
{/* Tab switcher — add this inside the detail panel, after the header */}
const [activeTab, setActiveTab] = useState<'info' | 'tareas'>('info')

// In the JSX:
<div className="flex border-b mb-3">
  <button onClick={() => setActiveTab('info')}
    className={clsx('px-3 py-1.5 text-sm font-medium', activeTab === 'info'
      ? 'border-b-2 border-indigo-600 text-indigo-600' : 'text-gray-500 hover:text-gray-700')}>
    Info
  </button>
  <button onClick={() => setActiveTab('tareas')}
    className={clsx('px-3 py-1.5 text-sm font-medium', activeTab === 'tareas'
      ? 'border-b-2 border-indigo-600 text-indigo-600' : 'text-gray-500 hover:text-gray-700')}>
    Tareas
  </button>
</div>

{activeTab === 'info' && (
  // existing detail panel content (notes, score, checkin/checkout info, etc.)
)}

{activeTab === 'tareas' && selected && (
  <TaskList
    visitId={selected.id}
    canComplete={(() => {
      try {
        const u = JSON.parse(localStorage.getItem('user') || '{}') as { role?: string; id?: number }
        return u.role === 'Director' || u.role === 'Supervisor' || u.id === selected.userId
      } catch { return false }
    })()}
  />
)}
```

Note: The `useState` for `activeTab` must be added at the top of the component (alongside existing state), not inside JSX. Move it to the component body and reference it in JSX.

Also reset `activeTab` to `'info'` when `selectedId` changes:
```ts
useEffect(() => { setActiveTab('info') }, [selectedId])
```

- [ ] **Step 4: Build to verify zero TypeScript errors**

```bash
cd frontend
npm run build
```

Expected: No errors. Bundle produced.

- [ ] **Step 5: Commit**

```bash
git add frontend/src/components/TaskList.tsx frontend/src/components/PhotoUpload.tsx frontend/src/pages/VisitsPage.tsx
git commit -m "$(cat <<'EOF'
feat: add Tareas tab to Visit detail panel with task completion and photo upload

TaskList renders type-specific completion UI (Checklist/Numeric/Text/Photo).
PhotoUpload handles camera/file input with thumbnail strip. Status pills
show Pending/Completed/Approved/Rejected with rejection comments.

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
EOF
)"
```

---

## Final Verification

- [ ] **Run all backend tests**

```bash
cd backend
dotnet test tests/wonderd3v.UnitTests
dotnet test tests/wonderd3v.FunctionalTests
```

Expected: UnitTests all pass (includes new `LocalPhotoStorageTests`).

- [ ] **Run frontend build + lint**

```bash
cd frontend
npm run build && npm run lint
```

Expected: No errors.

- [ ] **Manual end-to-end smoke test**

```bash
# Terminal 1
docker compose up

# Terminal 2
cd backend && dotnet run --project src/wonderd3v.Web --launch-profile http

# Terminal 3
cd frontend && npm run dev
```

Then at http://localhost:5173:

1. Login as `admin / 123456` (Director).
2. Open **Itinerarios** → select "Ana - La Sirena" → verify 3 seeded tasks appear (Foto, Check, Numérico).
3. Add a new Text task "Notas adicionales" → verify it appears.
4. Open **Visitas** → find a Scheduled visit for Ana → open detail → click "Tareas" tab → verify tasks appear with Pending status.
5. Login as `ana.rodriguez / 123456` → open the same visit → check in → click Tareas tab → complete the Checklist task, enter numeric value, type text, upload a photo for Photo task → verify statuses flip to Completed.
6. Login as `admin` → open same visit Tareas tab → verify Completed tasks show photos with correct `src` URL → images load without errors.

---

## What's NOT in Slice 1 (Slice 2)

- `POST /api/fieldex/visit-tasks/{id}/approve`
- `POST /api/fieldex/visit-tasks/{id}/reject`
- Approve/Reject buttons in Visit detail panel
- `GET /api/fieldex/visits/pending-review`
- `ReviewQueuePage.tsx`
