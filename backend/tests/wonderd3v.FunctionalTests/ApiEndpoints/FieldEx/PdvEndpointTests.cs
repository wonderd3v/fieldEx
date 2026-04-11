using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;

namespace wonderd3v.FunctionalTests.ApiEndpoints.FieldEx;

// LoginResponse already defined in CoverageEndpointTests.cs — do not redefine.

public record CreatePdvPayload(
  string Name, string Code, string Address,
  string? City, string? Channel, string? Profile,
  double? Latitude, double? Longitude,
  int? AssignedUserId, string? ContactName, string? ContactPhone
);

public record PdvListItem(
  int Id, string Name, string Code, string Address,
  string? City, string? Channel, string? Profile,
  double? Latitude, double? Longitude, string Status,
  int? AssignedUserId, string? AssignedUserName, string? LastVisitAt, int? LastScore
);

[Collection("Sequential")]
public class PdvEndpointTests(CustomWebApplicationFactory<Program> factory)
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
  public async Task DeletePdv_ReturnsNoContent_AndPdvIsGone()
  {
    await AuthenticateAsync();

    // Create a dedicated PDV to delete
    var payload = new CreatePdvPayload(
      Name: "PDV To Delete",
      Code: "TEST-DEL-001",
      Address: "Calle Test 123",
      City: "Santo Domingo",
      Channel: "Traditional",
      Profile: "C",
      Latitude: null, Longitude: null,
      AssignedUserId: null, ContactName: null, ContactPhone: null
    );
    var createResponse = await _client.PostAsJsonAsync("/api/fieldex/pdvs", payload);
    createResponse.StatusCode.ShouldBe(HttpStatusCode.Created);
    var created = await createResponse.Content.ReadFromJsonAsync<PdvListItem>();
    created.ShouldNotBeNull();

    // Delete it
    var deleteResponse = await _client.DeleteAsync($"/api/fieldex/pdvs/{created.Id}");
    deleteResponse.StatusCode.ShouldBe(HttpStatusCode.NoContent);

    // Confirm gone from list
    var pdvs = await _client.GetFromJsonAsync<List<PdvListItem>>("/api/fieldex/pdvs");
    pdvs.ShouldNotBeNull();
    pdvs.ShouldNotContain(p => p.Id == created.Id);
  }

  [Fact]
  public async Task DeletePdv_ReturnsNotFound_ForUnknownId()
  {
    await AuthenticateAsync();

    var response = await _client.DeleteAsync("/api/fieldex/pdvs/99999");

    response.StatusCode.ShouldBe(HttpStatusCode.NotFound);
  }

  [Fact]
  public async Task DeletePdv_ReturnsUnauthorized_WhenNoToken()
  {
    _client.DefaultRequestHeaders.Authorization = null;

    var response = await _client.DeleteAsync("/api/fieldex/pdvs/1");

    response.StatusCode.ShouldBe(HttpStatusCode.Unauthorized);
  }
}
