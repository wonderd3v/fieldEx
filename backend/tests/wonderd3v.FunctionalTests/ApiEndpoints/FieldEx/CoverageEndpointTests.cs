using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;

namespace wonderd3v.FunctionalTests.ApiEndpoints.FieldEx;

public record LoginResponse(string AccessToken, string Username, string Name, string Role);
public record CoverageRecord(
  int PdvId, string PdvName, string PdvCode, string Channel, string City,
  string? AssignedUserName, string? LastVisitDate, int? DaysSinceVisit, int? LastScore
);

[Collection("Sequential")]
public class CoverageEndpointTests(CustomWebApplicationFactory<Program> factory)
  : IClassFixture<CustomWebApplicationFactory<Program>>
{
  private readonly HttpClient _client = factory.CreateClient();

  private async Task AuthenticateAsync()
  {
    var response = await _client.PostAsJsonAsync("/api/fieldex/auth/login",
      new { username = "admin", password = "123456" });
    response.EnsureSuccessStatusCode();
    var login = await response.Content.ReadFromJsonAsync<LoginResponse>();
    _client.DefaultRequestHeaders.Authorization =
      new AuthenticationHeaderValue("Bearer", login!.AccessToken);
  }

  [Fact]
  public async Task ReturnsCoverageRecordsForAuthenticatedDirector()
  {
    await AuthenticateAsync();

    var response = await _client.GetAsync("/api/fieldex/coverage");

    response.StatusCode.ShouldBe(HttpStatusCode.OK);
    var records = await response.Content.ReadFromJsonAsync<List<CoverageRecord>>();
    records.ShouldNotBeNull();
    records.Count.ShouldBeGreaterThan(0);
  }

  [Fact]
  public async Task ReturnsUnauthorizedWhenNoToken()
  {
    _client.DefaultRequestHeaders.Authorization = null;

    var response = await _client.GetAsync("/api/fieldex/coverage");

    response.StatusCode.ShouldBe(HttpStatusCode.Unauthorized);
  }

  [Fact]
  public async Task NeverVisitedPdvsHaveNullLastVisitDate()
  {
    await AuthenticateAsync();

    var records = await _client.GetFromJsonAsync<List<CoverageRecord>>("/api/fieldex/coverage");

    records.ShouldNotBeNull();
    foreach (var r in records)
    {
      r.PdvName.ShouldNotBeNullOrEmpty();
      r.PdvCode.ShouldNotBeNullOrEmpty();
    }
    // At least one PDV in seed data has no visits (LastVisitAt is null)
    records.ShouldContain(r => r.LastVisitDate == null);
    records.ShouldContain(r => r.DaysSinceVisit == null);
    // Records that have been visited must have DaysSinceVisit populated
    foreach (var r in records.Where(r => r.LastVisitDate != null))
      r.DaysSinceVisit.ShouldNotBeNull();
  }
}
