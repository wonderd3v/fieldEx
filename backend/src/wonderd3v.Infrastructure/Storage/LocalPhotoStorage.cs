namespace wonderd3v.Infrastructure.Storage;

public class LocalPhotoStorage(string root) : IPhotoStorage
{
  public async Task<string> SaveAsync(Stream stream, string extension, string relativeFolder, CancellationToken ct)
  {
    var folder = SafeFullPath($"{relativeFolder}/placeholder");
    folder = Path.GetDirectoryName(folder)!;
    Directory.CreateDirectory(folder);
    var filename = $"{Guid.NewGuid()}{extension.ToLowerInvariant()}";
    var fullPath = Path.Combine(folder, filename);
    await using var fs = new FileStream(fullPath, FileMode.Create, FileAccess.Write, FileShare.None, 4096, FileOptions.Asynchronous);
    await stream.CopyToAsync(fs, ct);
    await fs.FlushAsync(ct);
    return $"{relativeFolder}/{filename}";
  }

  public Task<Stream> OpenReadAsync(string relativePath, CancellationToken ct)
  {
    var fullPath = SafeFullPath(relativePath);
    return Task.FromResult<Stream>(new FileStream(fullPath, FileMode.Open, FileAccess.Read, FileShare.Read, 4096, FileOptions.Asynchronous));
  }

  public Task DeleteAsync(string relativePath, CancellationToken ct)
  {
    var fullPath = SafeFullPath(relativePath);
    if (File.Exists(fullPath)) File.Delete(fullPath);
    return Task.CompletedTask;
  }

  private string SafeFullPath(string relativePath)
  {
    var full = Path.GetFullPath(Path.Combine(root, relativePath.Replace('/', Path.DirectorySeparatorChar)));
    if (!full.StartsWith(Path.GetFullPath(root) + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase))
      throw new UnauthorizedAccessException("Path traversal attempt detected.");
    return full;
  }
}
