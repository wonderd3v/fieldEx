using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;

namespace wonderd3v.FunctionalTests.ApiEndpoints.FieldEx;

// LoginResponse is already defined in CoverageEndpointTests.cs (same namespace) — do not redefine it.

public record GoalDto(
  int Id, string Name, string Type, string Period,
  decimal TargetValue, decimal CurrentValue, double ProgressPercent,
  string? AssignedUserName, string StartDate, string EndDate, bool IsActive
);

public record CreateGoalRequest(
  string Name, string Type, string Period,
  decimal TargetValue, int? UserId,
  string StartDate, string EndDate
);

public record UpdateGoalRequest(
  string? Name, decimal? TargetValue, decimal? CurrentValue,
  bool? IsActive, string? EndDate
);

[Collection("Sequential")]
public class GoalEndpointTests(CustomWebApplicationFactory<Program> factory)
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
  public async Task GetGoals_ReturnsSeededGoals_ForAuthenticatedUser()
  {
    await AuthenticateAsync();

    var response = await _client.GetAsync("/api/fieldex/goals");

    response.StatusCode.ShouldBe(HttpStatusCode.OK);
    var goals = await response.Content.ReadFromJsonAsync<List<GoalDto>>();
    goals.ShouldNotBeNull();
    goals.Count.ShouldBeGreaterThan(0);
  }

  [Fact]
  public async Task GetGoals_ReturnsUnauthorized_WhenNoToken()
  {
    _client.DefaultRequestHeaders.Authorization = null;

    var response = await _client.GetAsync("/api/fieldex/goals");

    response.StatusCode.ShouldBe(HttpStatusCode.Unauthorized);
  }

  [Fact]
  public async Task CreateGoal_ReturnsCreated_WithValidPayload()
  {
    await AuthenticateAsync();
    var today = DateOnly.FromDateTime(DateTime.Today);
    var payload = new CreateGoalRequest(
      Name: "Test Coverage Goal",
      Type: "VisitCoverage",
      Period: "Monthly",
      TargetValue: 50,
      UserId: null,
      StartDate: today.ToString("yyyy-MM-dd"),
      EndDate: today.AddMonths(1).ToString("yyyy-MM-dd")
    );

    var response = await _client.PostAsJsonAsync("/api/fieldex/goals", payload);

    response.StatusCode.ShouldBe(HttpStatusCode.Created);
    var created = await response.Content.ReadFromJsonAsync<GoalDto>();
    created.ShouldNotBeNull();
    created.Name.ShouldBe("Test Coverage Goal");
    created.Type.ShouldBe("VisitCoverage");
    created.CurrentValue.ShouldBe(0);
    created.IsActive.ShouldBeTrue();
  }

  [Fact]
  public async Task UpdateGoal_ReturnsOk_AndUpdatesFields()
  {
    await AuthenticateAsync();

    // Create a dedicated goal to update, avoiding mutation of shared seed data
    var today = DateOnly.FromDateTime(DateTime.Today);
    var createPayload = new CreateGoalRequest(
      Name: "Goal To Update",
      Type: "VisitCoverage",
      Period: "Monthly",
      TargetValue: 80,
      UserId: null,
      StartDate: today.ToString("yyyy-MM-dd"),
      EndDate: today.AddMonths(1).ToString("yyyy-MM-dd")
    );
    var createResponse = await _client.PostAsJsonAsync("/api/fieldex/goals", createPayload);
    createResponse.StatusCode.ShouldBe(HttpStatusCode.Created);
    var created = await createResponse.Content.ReadFromJsonAsync<GoalDto>();
    created.ShouldNotBeNull();

    var updatePayload = new UpdateGoalRequest(
      Name: "Cobertura Actualizada",
      TargetValue: 120,
      CurrentValue: null,
      IsActive: null,
      EndDate: null
    );

    var response = await _client.PutAsJsonAsync($"/api/fieldex/goals/{created.Id}", updatePayload);

    response.StatusCode.ShouldBe(HttpStatusCode.OK);
    var updated = await response.Content.ReadFromJsonAsync<GoalDto>();
    updated.ShouldNotBeNull();
    updated.Name.ShouldBe("Cobertura Actualizada");
    updated.TargetValue.ShouldBe(120);
  }

  [Fact]
  public async Task UpdateGoal_ReturnsNotFound_ForUnknownId()
  {
    await AuthenticateAsync();

    var payload = new UpdateGoalRequest(Name: "X", null, null, null, null);

    var response = await _client.PutAsJsonAsync("/api/fieldex/goals/99999", payload);

    response.StatusCode.ShouldBe(HttpStatusCode.NotFound);
  }

  [Fact]
  public async Task DeleteGoal_ReturnsNoContent_AndGoalIsGone()
  {
    await AuthenticateAsync();

    // Create a goal to delete so we don't disturb other tests
    var today = DateOnly.FromDateTime(DateTime.Today);
    var createPayload = new CreateGoalRequest(
      Name: "Goal To Delete",
      Type: "Sales",
      Period: "Weekly",
      TargetValue: 10,
      UserId: null,
      StartDate: today.ToString("yyyy-MM-dd"),
      EndDate: today.AddDays(7).ToString("yyyy-MM-dd")
    );
    var createResponse = await _client.PostAsJsonAsync("/api/fieldex/goals", createPayload);
    createResponse.StatusCode.ShouldBe(HttpStatusCode.Created);
    var created = await createResponse.Content.ReadFromJsonAsync<GoalDto>();
    created.ShouldNotBeNull();

    // Delete it
    var deleteResponse = await _client.DeleteAsync($"/api/fieldex/goals/{created.Id}");
    deleteResponse.StatusCode.ShouldBe(HttpStatusCode.NoContent);

    // Confirm it no longer appears in list
    var goals = await _client.GetFromJsonAsync<List<GoalDto>>("/api/fieldex/goals");
    goals.ShouldNotBeNull();
    goals.ShouldNotContain(g => g.Id == created.Id);
  }

  [Fact]
  public async Task DeleteGoal_ReturnsNotFound_ForUnknownId()
  {
    await AuthenticateAsync();

    var response = await _client.DeleteAsync("/api/fieldex/goals/99999");

    response.StatusCode.ShouldBe(HttpStatusCode.NotFound);
  }
}
