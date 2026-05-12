using Microsoft.Extensions.Configuration;
using wonderd3v.FunctionalTests.Fakes;
using wonderd3v.Infrastructure.Data;
using wonderd3v.Infrastructure.Storage;

namespace wonderd3v.FunctionalTests;

public class CustomWebApplicationFactory<TProgram> : WebApplicationFactory<TProgram> where TProgram : class
{
  /// <summary>
  /// Overriding CreateHost to avoid creating a separate ServiceProvider per this thread:
  /// https://github.com/dotnet-architecture/eShopOnWeb/issues/465
  /// </summary>
  /// <param name="builder"></param>
  /// <returns></returns>
  protected override IHost CreateHost(IHostBuilder builder)
  {
    builder.UseEnvironment("Testing"); // uses fieldex_test DB; will not send real emails
    var host = builder.Build();
    host.Start();

    // Migration and seeding are handled by UseAppMiddlewareAndSeedDatabase()
    // which runs during host.Start() above. No manual EnsureDeleted/EnsureCreated
    // needed — those fail against a live PostgreSQL pool anyway.

    return host;
  }

  protected override void ConfigureWebHost(IWebHostBuilder builder)
  {
    builder.ConfigureAppConfiguration(cfg =>
    {
      cfg.AddInMemoryCollection(new Dictionary<string, string?>
      {
        ["R2:AccountId"]       = "test-account",
        ["R2:AccessKeyId"]     = "test-key",
        ["R2:SecretAccessKey"] = "test-secret",
        ["R2:BucketName"]      = "test-bucket",
      });
    });

    builder.ConfigureServices(services =>
    {
      // Replace R2PhotoStorage with in-memory implementation for tests
      var photoStorageDesc = services.SingleOrDefault(d => d.ServiceType == typeof(IPhotoStorage));
      if (photoStorageDesc != null) services.Remove(photoStorageDesc);
      services.AddSingleton<IPhotoStorage, InMemoryPhotoStorage>();

      // Configure test dependencies here

      //// Remove the app's ApplicationDbContext registration.
      //var descriptor = services.SingleOrDefault(
      //d => d.ServiceType ==
      //    typeof(DbContextOptions<AppDbContext>));

      //if (descriptor != null)
      //{
      //  services.Remove(descriptor);
      //}

      //// This should be set for each individual test run
      //string inMemoryCollectionName = Guid.NewGuid().ToString();

      //// Add ApplicationDbContext using an in-memory database for testing.
      //services.AddDbContext<AppDbContext>(options =>
      //{
      //  options.UseInMemoryDatabase(inMemoryCollectionName);
      //});
    });
  }
}
