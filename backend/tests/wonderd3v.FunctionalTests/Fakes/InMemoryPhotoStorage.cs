using wonderd3v.Infrastructure.Storage;

namespace wonderd3v.FunctionalTests.Fakes;

public class InMemoryPhotoStorage : IPhotoStorage
{
    private readonly Dictionary<string, byte[]> _blobs = new();

    public Task<string> SaveAsync(Stream stream, string extension, string relativeFolder, CancellationToken ct)
    {
        var path = $"{relativeFolder}/{Guid.NewGuid()}{extension}";
        using var ms = new MemoryStream();
        stream.CopyTo(ms);
        _blobs[path] = ms.ToArray();
        return Task.FromResult(path);
    }

    public Task<Stream> OpenReadAsync(string relativePath, CancellationToken ct)
    {
        if (!_blobs.TryGetValue(relativePath, out var data))
            throw new FileNotFoundException($"Test blob not found: {relativePath}");
        return Task.FromResult<Stream>(new MemoryStream(data));
    }

    public Task DeleteAsync(string relativePath, CancellationToken ct)
    {
        _blobs.Remove(relativePath);
        return Task.CompletedTask;
    }
}
