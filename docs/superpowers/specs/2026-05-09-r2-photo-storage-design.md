# R2 Photo Storage — Design Spec

**Date:** 2026-05-09  
**Status:** Approved

## Context

FieldEx stores task photos uploaded by Mercaderistas. Currently `LocalPhotoStorage` writes files to disk under `uploads/`. This breaks in any multi-container or ephemeral-disk deployment. Cloudflare R2 is the chosen blob store: S3-compatible, free egress, ~€0.015/GB stored.

## Goals

- Replace `LocalPhotoStorage` with `R2PhotoStorage` everywhere (dev + prod)
- Zero changes to `IPhotoStorage` interface, `DownloadPhotoEndpoint`, or `TaskEndpoints`
- Backend continues proxying photo reads (tenant isolation via DB check preserved)

## Non-Goals

- Presigned URL / direct-client serving
- Migrating existing local files to R2
- Public bucket or CDN configuration

## Architecture

### New file: `wonderd3v.Infrastructure/Storage/R2PhotoStorage.cs`

Implements `IPhotoStorage`. Wraps `IAmazonS3` (constructor-injected for testability).

S3 key = relative path string (e.g. `visits/123/abc123.jpg`) — identical to what `LocalPhotoStorage` used, so `DownloadPhotoEndpoint` requires no changes.

**Method mapping:**

| `IPhotoStorage` method | R2 operation | Error handling |
|---|---|---|
| `SaveAsync(stream, ext, folder, ct)` | `PutObjectAsync` with stream | Let `AmazonS3Exception` bubble → caller gets 500 |
| `OpenReadAsync(relativePath, ct)` | `GetObjectAsync` → return `ResponseStream` | `NoSuchKey` → throw `FileNotFoundException` |
| `DeleteAsync(relativePath, ct)` | `DeleteObjectAsync` | Swallow `NoSuchKey` (idempotent) |

### Changed: `wonderd3v.Infrastructure.csproj`

Add NuGet: `AWSSDK.S3`

### Changed: `Program.cs`

Replace `LocalPhotoStorage` singleton registration with `R2PhotoStorage`. Read config via `IOptions<R2Options>`.

### New: `wonderd3v.Infrastructure/Storage/R2Options.cs`

```csharp
public class R2Options
{
    public string AccountId { get; set; } = "";
    public string AccessKeyId { get; set; } = "";
    public string SecretAccessKey { get; set; } = "";
    public string BucketName { get; set; } = "";
}
```

Config section: `R2`. Env var override: `R2__AccountId`, `R2__AccessKeyId`, etc.

R2 endpoint: `https://{AccountId}.r2.cloudflarestorage.com`  
Region: `auto` (R2 requirement)

## Configuration (production env vars)

```
R2__AccountId=<cloudflare_account_id>
R2__AccessKeyId=<r2_api_token_access_key>
R2__SecretAccessKey=<r2_api_token_secret>
R2__BucketName=fieldex-photos
```

Generate credentials: Cloudflare Dashboard → R2 → Manage R2 API Tokens → Create Token (Object Read & Write on specific bucket).

## Testing

- Unit tests in `wonderd3v.UnitTests`: mock `IAmazonS3`, verify key construction, `NoSuchKey` mapping, idempotent delete
- No integration tests (live bucket not required for CI)
- Existing `LocalPhotoStorageTests` remain unchanged

## What Does NOT Change

- `IPhotoStorage` interface
- `DownloadPhotoEndpoint` (proxy pattern, tenant isolation)
- `TaskEndpoints` (upload flow)
- Mobile app
- Frontend
