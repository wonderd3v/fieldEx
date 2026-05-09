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
            throw new FileNotFoundException($"Photo not found in R2: {relativePath}", relativePath, ex);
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
