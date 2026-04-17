namespace wonderd3v.Infrastructure.Storage;

public interface IPhotoStorage
{
  Task<string> SaveAsync(Stream stream, string extension, string relativeFolder, CancellationToken ct);
  Task<Stream> OpenReadAsync(string relativePath, CancellationToken ct);
  Task DeleteAsync(string relativePath, CancellationToken ct);
}
