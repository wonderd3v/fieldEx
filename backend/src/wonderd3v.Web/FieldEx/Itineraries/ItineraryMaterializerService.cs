namespace wonderd3v.Web.FieldEx.Itineraries;

public class ItineraryMaterializerService(IServiceProvider sp, ILogger<ItineraryMaterializerService> logger)
  : BackgroundService
{
  protected override async Task ExecuteAsync(CancellationToken stoppingToken)
  {
    await RunAsync(stoppingToken);

    using var timer = new PeriodicTimer(TimeSpan.FromHours(6));
    while (await timer.WaitForNextTickAsync(stoppingToken))
      await RunAsync(stoppingToken);
  }

  private async Task RunAsync(CancellationToken ct)
  {
    try
    {
      using var scope = sp.CreateScope();
      var materializer = scope.ServiceProvider.GetRequiredService<IItineraryMaterializer>();
      await materializer.MaterializeAllActiveAsync(ct);
    }
    catch (OperationCanceledException) { }
    catch (Exception ex)
    {
      logger.LogError(ex, "Itinerary materialization failed");
    }
  }
}
