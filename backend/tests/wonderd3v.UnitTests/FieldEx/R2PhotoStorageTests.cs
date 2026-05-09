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
            Arg.Is<PutObjectRequest>((PutObjectRequest r) => r.Key == path && r.BucketName == Bucket && r.DisablePayloadSigning == true),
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
