using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;

namespace wonderd3v.FunctionalTests.ApiEndpoints.FieldEx;

// LoginResponse already defined in CoverageEndpointTests.cs — do not redefine.

public record CreateVisitPayload(int UserId, int PointOfSaleId, string PlannedDate);
public record UpdateVisitPayload(int UserId, int PointOfSaleId, string PlannedDate);
public record VisitTestDto(
  int Id, int UserId, string UserName, int PointOfSaleId,
  string PdvName, string PdvAddress, string PlannedDate, string Status,
  string? CheckInAt, string? CheckOutAt, int? Score, string? Notes
);

[Collection("Sequential")]
public class VisitEndpointTests(CustomWebApplicationFactory<Program> factory)
  : IClassFixture<CustomWebApplicationFactory<Program>>
{
  private readonly HttpClient _client = factory.CreateClient();

  private async Task AuthenticateAsync(string username = "admin")
  {
    var response = await _client.PostAsJsonAsync("/api/fieldex/auth/login",
      new { username, password = "123456" });
    response.EnsureSuccessStatusCode();
    var login = await response.Content.ReadFromJsonAsync<LoginResponse>();
    _client.DefaultRequestHeaders.Authorization =
      new AuthenticationHeaderValue("Bearer", login!.AccessToken);
  }

  private async Task<VisitTestDto> CreateScheduledVisitAsync()
  {
    var today = DateOnly.FromDateTime(DateTime.Today).ToString("yyyy-MM-dd");
    var payload = new CreateVisitPayload(UserId: 3, PointOfSaleId: 1, PlannedDate: today);
    var response = await _client.PostAsJsonAsync("/api/fieldex/visits", payload);
    response.StatusCode.ShouldBe(HttpStatusCode.Created);
    var visit = await response.Content.ReadFromJsonAsync<VisitTestDto>();
    visit.ShouldNotBeNull();
    return visit;
  }

  [Fact]
  public async Task UpdateVisit_ReturnsOk_AndUpdatesFields()
  {
    await AuthenticateAsync();
    var visit = await CreateScheduledVisitAsync();
    var tomorrow = DateOnly.FromDateTime(DateTime.Today.AddDays(1)).ToString("yyyy-MM-dd");

    var payload = new UpdateVisitPayload(UserId: 4, PointOfSaleId: 2, PlannedDate: tomorrow);
    var response = await _client.PutAsJsonAsync($"/api/fieldex/visits/{visit.Id}", payload);

    response.StatusCode.ShouldBe(HttpStatusCode.OK);
    var updated = await response.Content.ReadFromJsonAsync<VisitTestDto>();
    updated.ShouldNotBeNull();
    updated.UserId.ShouldBe(4);
    updated.PointOfSaleId.ShouldBe(2);
    updated.PlannedDate.ShouldBe(tomorrow);
  }

  [Fact]
  public async Task UpdateVisit_ReturnsNotFound_ForUnknownId()
  {
    await AuthenticateAsync();

    var today = DateOnly.FromDateTime(DateTime.Today).ToString("yyyy-MM-dd");
    var payload = new UpdateVisitPayload(UserId: 3, PointOfSaleId: 1, PlannedDate: today);
    var response = await _client.PutAsJsonAsync("/api/fieldex/visits/99999", payload);

    response.StatusCode.ShouldBe(HttpStatusCode.NotFound);
  }

  [Fact]
  public async Task UpdateVisit_Returns409_WhenNotScheduled()
  {
    await AuthenticateAsync();
    // Visit id=1 is seeded as Completed
    var today = DateOnly.FromDateTime(DateTime.Today).ToString("yyyy-MM-dd");
    var payload = new UpdateVisitPayload(UserId: 3, PointOfSaleId: 1, PlannedDate: today);

    var response = await _client.PutAsJsonAsync("/api/fieldex/visits/1", payload);

    response.StatusCode.ShouldBe(HttpStatusCode.Conflict);
  }

  [Fact]
  public async Task UpdateVisit_Returns403_WhenPromoter()
  {
    var client = factory.CreateClient();
    var loginResponse = await client.PostAsJsonAsync("/api/fieldex/auth/login",
        new { username = "ana.rodriguez", password = "123456" });
    var login = await loginResponse.Content.ReadFromJsonAsync<LoginResponse>();
    client.DefaultRequestHeaders.Authorization =
        new AuthenticationHeaderValue("Bearer", login!.AccessToken);

    var today = DateOnly.FromDateTime(DateTime.Today).ToString("yyyy-MM-dd");
    var payload = new UpdateVisitPayload(UserId: 3, PointOfSaleId: 1, PlannedDate: today);
    var response = await client.PutAsJsonAsync("/api/fieldex/visits/4", payload);

    response.StatusCode.ShouldBe(HttpStatusCode.Forbidden);
  }

  [Fact]
  public async Task CancelVisit_ReturnsNoContent_AndStatusIsCancelled()
  {
    await AuthenticateAsync();
    var visit = await CreateScheduledVisitAsync();

    var response = await _client.DeleteAsync($"/api/fieldex/visits/{visit.Id}");
    response.StatusCode.ShouldBe(HttpStatusCode.NoContent);

    var today = DateOnly.FromDateTime(DateTime.Today).ToString("yyyy-MM-dd");
    var list = await _client.GetFromJsonAsync<List<VisitTestDto>>($"/api/fieldex/visits?date={today}");
    list.ShouldNotBeNull();
    var cancelled = list.FirstOrDefault(v => v.Id == visit.Id);
    cancelled.ShouldNotBeNull();
    cancelled.Status.ShouldBe("Cancelled");
  }

  [Fact]
  public async Task CancelVisit_ReturnsNotFound_ForUnknownId()
  {
    await AuthenticateAsync();

    var response = await _client.DeleteAsync("/api/fieldex/visits/99999");

    response.StatusCode.ShouldBe(HttpStatusCode.NotFound);
  }

  [Fact]
  public async Task CancelVisit_Returns409_WhenNotScheduled()
  {
    await AuthenticateAsync();
    // Visit id=1 is seeded as Completed

    var response = await _client.DeleteAsync("/api/fieldex/visits/1");

    response.StatusCode.ShouldBe(HttpStatusCode.Conflict);
  }

  [Fact]
  public async Task CancelVisit_Returns403_WhenPromoter()
  {
    var client = factory.CreateClient();
    var loginResponse = await client.PostAsJsonAsync("/api/fieldex/auth/login",
        new { username = "ana.rodriguez", password = "123456" });
    var login = await loginResponse.Content.ReadFromJsonAsync<LoginResponse>();
    client.DefaultRequestHeaders.Authorization =
        new AuthenticationHeaderValue("Bearer", login!.AccessToken);

    var response = await client.DeleteAsync("/api/fieldex/visits/4");

    response.StatusCode.ShouldBe(HttpStatusCode.Forbidden);
  }

  [Fact]
  public async Task CreateVisit_Returns403_WhenPromoter()
  {
    var client = factory.CreateClient();
    var loginResponse = await client.PostAsJsonAsync("/api/fieldex/auth/login",
        new { username = "ana.rodriguez", password = "123456" });
    var login = await loginResponse.Content.ReadFromJsonAsync<LoginResponse>();
    client.DefaultRequestHeaders.Authorization =
        new AuthenticationHeaderValue("Bearer", login!.AccessToken);

    var today = DateOnly.FromDateTime(DateTime.Today).ToString("yyyy-MM-dd");
    var payload = new CreateVisitPayload(UserId: 3, PointOfSaleId: 1, PlannedDate: today);
    var response = await client.PostAsJsonAsync("/api/fieldex/visits", payload);

    response.StatusCode.ShouldBe(HttpStatusCode.Forbidden);
  }
}
