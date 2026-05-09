# R2 Photo Storage Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace `LocalPhotoStorage` (disk) with `R2PhotoStorage` (Cloudflare R2) everywhere, keeping the same `IPhotoStorage` interface and backend-proxy serving model.

**Architecture:** `R2PhotoStorage` wraps `IAmazonS3` (injected) and maps `SaveAsync/OpenReadAsync/DeleteAsync` to S3 PutObject/GetObject/DeleteObject. R2 uses an S3-compatible endpoint — the AWS SDK handles signing. `DownloadPhotoEndpoint` is unchanged; it still streams photos through the backend with JWT + tenant isolation.

**Tech Stack:** `AWSSDK.S3` NuGet, NSubstitute (mocks), xunit + Shouldly (assertions), .NET 9 Central Package Management.

---

## File Map

| Action | File | Purpose |
|---|---|---|
| Create | `backend/src/wonderd3v.Infrastructure/Storage/R2Options.cs` | Config POCO bound to `R2` section |
| Create | `backend/src/wonderd3v.Infrastructure/Storage/R2PhotoStorage.cs` | `IPhotoStorage` impl backed by R2 |
| Modify | `backend/Directory.Packages.props` | Add `AWSSDK.S3` version |
| Modify | `backend/src/wonderd3v.Infrastructure/wonderd3v.Infrastructure.csproj` | Reference `AWSSDK.S3` |
| Modify | `backend/src/wonderd3v.Web/Program.cs` | Swap `LocalPhotoStorage` registration |
| Create | `backend/tests/wonderd3v.UnitTests/FieldEx/R2PhotoStorageTests.cs` | Unit tests |

---

## Task 1: Add AWSSDK.S3 NuGet package

**Files:**
- Modify: `backend/Directory.Packages.props`
- Modify: `backend/src/wonderd3v.Infrastructure/wonderd3v.Infrastructure.csproj`

- [ ] **Step 1: Add version to central package props**

In `backend/Directory.Packages.props`, inside the `<ItemGroup>`, add after the `BCrypt.Net-Next` line:

```xml
<PackageVersion Include="AWSSDK.S3" Version="3.7.407.3" />
```

- [ ] **Step 2: Add reference to Infrastructure project**

In `backend/src/wonderd3v.Infrastructure/wonderd3v.Infrastructure.csproj`, add inside the first `<ItemGroup>`:

```xml
<PackageReference Include="AWSSDK.S3" />
```

- [ ] **Step 3: Verify restore and build**

Run from `backend/`:
```bash
dotnet build src/wonderd3v.Infrastructure/wonderd3v.Infrastructure.csproj
```
Expected: Build succeeded, 0 warnings.

If package version not found, check https://www.nuget.org/packages/AWSSDK.S3 for the latest 3.7.x version and update `Directory.Packages.props`.

- [ ] **Step 4: Commit**

```bash
git add backend/Directory.Packages.props backend/src/wonderd3v.Infrastructure/wonderd3v.Infrastructure.csproj
git commit -m "chore(deps): add AWSSDK.S3 for R2 photo storage"
```

---

## Task 2: Create R2Options config class

**Files:**
- Create: `backend/src/wonderd3v.Infrastructure/Storage/R2Options.cs`

- [ ] **Step 1: Create the options class**

```csharp
namespace wonderd3v.Infrastructure.Storage;

public class R2Options
{
    public string AccountId { get; set; } = "";
    public string AccessKeyId { get; set; } = "";
    public string SecretAccessKey { get; set; } = "";
    public string BucketName { get; set; } = "";
}
```

- [ ] **Step 2: Verify build**

```bash
dotnet build backend/src/wonderd3v.Infrastructure/wonderd3v.Infrastructure.csproj
```
Expected: Build succeeded, 0 warnings.

- [ ] **Step 3: Commit**

```bash
git add backend/src/wonderd3v.Infrastructure/Storage/R2Options.cs
git commit -m "feat(storage): add R2Options config class"
```

---

## Task 3: Write failing unit tests for R2PhotoStorage

**Files:**
- Create: `backend/tests/wonderd3v.UnitTests/FieldEx/R2PhotoStorageTests.cs`

- [ ] **Step 1: Create the test file**

```csharp
using Amazon.S3;
using Amazon.S3.Model;
using NSubstitute;
using NSubstitute.ExceptionExtensions;
using wonderd3v.Infrastructure.Storage;

namespace wonderd3v.UnitTests.FieldEx;

public class R2PhotoStorageTests
{
    private readonly IAmazonS3 _s3 = Substitute.For<IAmazonS3>();
    private readonly R2PhotoStorage _storage;
    private const string Bucket = "test-bucket";

    public R2PhotoStorageTests()
    {
        _storage = new R2PhotoStorage(_s3, Bucket);
    }

    [Fact]
    public async Task SaveAsync_PutsObjectWithCorrectKeyAndBucket()
    {
        var bytes = "fake-image"u8.ToArray();
        using var stream = new MemoryStream(bytes);
        _s3.PutObjectAsync(Arg.Any<PutObjectRequest>(), Arg.Any<CancellationToken>())
           .Returns(new PutObjectResponse());

        var path = await _storage.SaveAsync(stream, ".jpg", "visits/1", CancellationToken.None);

        Assert.StartsWith("visits/1/", path);
        Assert.EndsWith(".jpg", path);
        await _s3.Received(1).PutObjectAsync(
            Arg.Is<PutObjectRequest>(r => r.Key == path && r.BucketName == Bucket),
            Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task OpenReadAsync_ReturnsStreamFromS3()
    {
        var expectedBytes = "photo-data"u8.ToArray();
        var response = new GetObjectResponse
        {
            ResponseStream = new MemoryStream(expectedBytes)
        };
        _s3.GetObjectAsync(Arg.Any<GetObjectRequest>(), Arg.Any<CancellationToken>())
           .Returns(response);

        var stream = await _storage.OpenReadAsync("visits/1/abc.jpg", CancellationToken.None);
        using var ms = new MemoryStream();
        await stream.CopyToAsync(ms);

        Assert.Equal(expectedBytes, ms.ToArray());
        await _s3.Received(1).GetObjectAsync(
            Arg.Is<GetObjectRequest>(r => r.Key == "visits/1/abc.jpg" && r.BucketName == Bucket),
            Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task OpenReadAsync_ThrowsFileNotFoundException_WhenKeyNotFound()
    {
        var ex = new AmazonS3Exception("The specified key does not exist.")
        {
            ErrorCode = "NoSuchKey"
        };
        _s3.GetObjectAsync(Arg.Any<GetObjectRequest>(), Arg.Any<CancellationToken>())
           .ThrowsAsync(ex);

        await Assert.ThrowsAsync<FileNotFoundException>(
            () => _storage.OpenReadAsync("visits/1/missing.jpg", CancellationToken.None));
    }

    [Fact]
    public async Task DeleteAsync_SendsDeleteRequestWithCorrectKey()
    {
        _s3.DeleteObjectAsync(Arg.Any<DeleteObjectRequest>(), Arg.Any<CancellationToken>())
           .Returns(new DeleteObjectResponse());

        await _storage.DeleteAsync("visits/1/abc.jpg", CancellationToken.None);

        await _s3.Received(1).DeleteObjectAsync(
            Arg.Is<DeleteObjectRequest>(r => r.Key == "visits/1/abc.jpg" && r.BucketName == Bucket),
            Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task DeleteAsync_IsIdempotent_WhenKeyNotFound()
    {
        var ex = new AmazonS3Exception("The specified key does not exist.")
        {
            ErrorCode = "NoSuchKey"
        };
        _s3.DeleteObjectAsync(Arg.Any<DeleteObjectRequest>(), Arg.Any<CancellationToken>())
           .ThrowsAsync(ex);

        // Must not throw
        await _storage.DeleteAsync("visits/1/nonexistent.jpg", CancellationToken.None);
    }
}
```

- [ ] **Step 2: Run tests — expect compile error (class not yet created)**

Run from `backend/`:
```bash
dotnet test tests/wonderd3v.UnitTests --filter "R2PhotoStorageTests"
```
Expected: Build error — `R2PhotoStorage` does not exist yet. This confirms the tests are wired correctly.

---

## Task 4: Implement R2PhotoStorage

**Files:**
- Create: `backend/src/wonderd3v.Infrastructure/Storage/R2PhotoStorage.cs`

- [ ] **Step 1: Create the implementation**

```csharp
using Amazon.S3;
using Amazon.S3.Model;

namespace wonderd3v.Infrastructure.Storage;

public class R2PhotoStorage(IAmazonS3 s3, string bucketName) : IPhotoStorage
{
    public async Task<string> SaveAsync(Stream stream, string extension, string relativeFolder, CancellationToken ct)
    {
        var filename = $"{Guid.NewGuid()}{extension.ToLowerInvariant()}";
        var key = $"{relativeFolder}/{filename}";

        await s3.PutObjectAsync(new PutObjectRequest
        {
            BucketName = bucketName,
            Key = key,
            InputStream = stream,
            DisablePayloadSigning = true  // required: R2 does not support chunked AWS signing
        }, ct);

        return key;
    }

    public async Task<Stream> OpenReadAsync(string relativePath, CancellationToken ct)
    {
        try
        {
            var response = await s3.GetObjectAsync(new GetObjectRequest
            {
                BucketName = bucketName,
                Key = relativePath
            }, ct);

            return response.ResponseStream;
        }
        catch (AmazonS3Exception ex) when (ex.ErrorCode == "NoSuchKey")
        {
            throw new FileNotFoundException($"Photo not found in R2: {relativePath}", ex);
        }
    }

    public async Task DeleteAsync(string relativePath, CancellationToken ct)
    {
        try
        {
            await s3.DeleteObjectAsync(new DeleteObjectRequest
            {
                BucketName = bucketName,
                Key = relativePath
            }, ct);
        }
        catch (AmazonS3Exception ex) when (ex.ErrorCode == "NoSuchKey") { }
    }
}
```

- [ ] **Step 2: Run tests — all 5 must pass**

```bash
dotnet test tests/wonderd3v.UnitTests --filter "R2PhotoStorageTests" -v normal
```
Expected:
```
Passed R2PhotoStorageTests.SaveAsync_PutsObjectWithCorrectKeyAndBucket
Passed R2PhotoStorageTests.OpenReadAsync_ReturnsStreamFromS3
Passed R2PhotoStorageTests.OpenReadAsync_ThrowsFileNotFoundException_WhenKeyNotFound
Passed R2PhotoStorageTests.DeleteAsync_SendsDeleteRequestWithCorrectKey
Passed R2PhotoStorageTests.DeleteAsync_IsIdempotent_WhenKeyNotFound

Passed! - Failed: 0, Passed: 5
```

- [ ] **Step 3: Run full unit test suite — no regressions**

```bash
dotnet test tests/wonderd3v.UnitTests
```
Expected: all tests pass.

- [ ] **Step 4: Commit**

```bash
git add backend/src/wonderd3v.Infrastructure/Storage/R2PhotoStorage.cs \
        backend/tests/wonderd3v.UnitTests/FieldEx/R2PhotoStorageTests.cs
git commit -m "feat(storage): implement R2PhotoStorage backed by Cloudflare R2"
```

---

## Task 5: Wire R2PhotoStorage into Program.cs

**Files:**
- Modify: `backend/src/wonderd3v.Web/Program.cs`

**Before this task:** create an R2 bucket in the Cloudflare dashboard and generate an API token:
1. Cloudflare Dashboard → R2 → Create bucket → name it `fieldex-photos`
2. R2 → Manage R2 API Tokens → Create Token → Object Read & Write on `fieldex-photos`
3. Copy Access Key ID and Secret Access Key

- [ ] **Step 1: Add usings at top of Program.cs**

Add these two lines at the top of `backend/src/wonderd3v.Web/Program.cs` (after existing usings):

```csharp
using Amazon.S3;
using Microsoft.Extensions.Options;
using wonderd3v.Infrastructure.Storage;
```

- [ ] **Step 2: Replace LocalPhotoStorage registration**

Find and remove these lines in `Program.cs`:

```csharp
var uploadsRoot = Path.Combine(builder.Environment.ContentRootPath, "uploads");
builder.Services.AddSingleton<wonderd3v.Infrastructure.Storage.IPhotoStorage>(
  _ => new wonderd3v.Infrastructure.Storage.LocalPhotoStorage(uploadsRoot));
```

Replace with:

```csharp
builder.Services.Configure<R2Options>(builder.Configuration.GetSection("R2"));

builder.Services.AddSingleton<IAmazonS3>(sp =>
{
    var opts = sp.GetRequiredService<IOptions<R2Options>>().Value;
    return new AmazonS3Client(
        opts.AccessKeyId,
        opts.SecretAccessKey,
        new AmazonS3Config
        {
            ServiceURL = $"https://{opts.AccountId}.r2.cloudflarestorage.com",
            ForcePathStyle = true,
            AuthenticationRegion = "auto"
        });
});

builder.Services.AddSingleton<IPhotoStorage>(sp =>
{
    var opts = sp.GetRequiredService<IOptions<R2Options>>().Value;
    return new R2PhotoStorage(sp.GetRequiredService<IAmazonS3>(), opts.BucketName);
});
```

- [ ] **Step 3: Add R2 config to appsettings.Development.json**

In `backend/src/wonderd3v.Web/appsettings.Development.json`, add:

```json
"R2": {
  "AccountId": "YOUR_CF_ACCOUNT_ID",
  "AccessKeyId": "YOUR_R2_ACCESS_KEY",
  "SecretAccessKey": "YOUR_R2_SECRET_KEY",
  "BucketName": "fieldex-photos"
}
```

> **Do not commit real credentials.** `appsettings.Development.json` is gitignored in most setups — verify with `git status`. Use environment variables in production (e.g. `R2__AccountId=...`).

- [ ] **Step 4: Verify build**

```bash
dotnet build backend/src/wonderd3v.Web/wonderd3v.Web.csproj
```
Expected: Build succeeded, 0 errors, 0 warnings.

- [ ] **Step 5: Smoke test — upload a photo via the mobile/frontend flow**

Start the backend:
```bash
cd backend && dotnet run --project src/wonderd3v.Web --launch-profile http
```

Upload a photo to any visit task, then retrieve it via `GET /api/fieldex/uploads/{path}` with a valid JWT. The photo should be served correctly with the correct content type.

Verify in the Cloudflare R2 dashboard that the object appears in the `fieldex-photos` bucket.

- [ ] **Step 6: Commit**

```bash
git add backend/src/wonderd3v.Web/Program.cs
git commit -m "feat(storage): wire R2PhotoStorage in DI, replace LocalPhotoStorage"
```

---

## Production Deployment Notes

Set these environment variables on the Hetzner VPS (e.g. in `docker-compose.override.yml` or a `.env` file that is NOT committed):

```
R2__AccountId=<cloudflare_account_id>
R2__AccessKeyId=<r2_api_token_access_key>
R2__SecretAccessKey=<r2_api_token_secret>
R2__BucketName=fieldex-photos
```

The double underscore `__` maps to the `:` separator in .NET configuration (i.e. `R2__AccountId` → `R2:AccountId`).
