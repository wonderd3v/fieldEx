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
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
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

    Stream stream;
    try
    {
        stream = await photoStorage.OpenReadAsync(relativePath, ct);
    }
    catch (FileNotFoundException)
    {
        await SendNotFoundAsync(ct);
        return;
    }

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
