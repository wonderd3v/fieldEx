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

  [Fact]
  public async Task SaveAsync_Throws_WhenRelativeFolderContainsTraversal()
  {
    var bytes = Encoding.UTF8.GetBytes("attack");
    using var stream = new MemoryStream(bytes);

    await Assert.ThrowsAsync<UnauthorizedAccessException>(
        () => _storage.SaveAsync(stream, ".jpg", "../../etc", CancellationToken.None));
  }

  public void Dispose() => Directory.Delete(_root, recursive: true);
}
