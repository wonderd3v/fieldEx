using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;

namespace wonderd3v.FunctionalTests.ApiEndpoints.FieldEx;

// LoginResponse, VisitTestDto, ItineraryTestDto already defined as public records
// in CoverageEndpointTests.cs / VisitEndpointTests.cs / ItineraryEndpointTests.cs.
// We define a local VisitTaskVisitDto with ItineraryId to avoid modifying existing records.

[Collection("Sequential")]
public class VisitTaskEndpointTests(CustomWebApplicationFactory<Program> factory)
  : IClassFixture<CustomWebApplicationFactory<Program>>
{
  private readonly HttpClient _client = factory.CreateClient();
  private readonly HttpClient _anaClient = factory.CreateClient();
  private static readonly string Today = DateOnly.FromDateTime(DateTime.Today).ToString("yyyy-MM-dd");
  private static readonly string Tomorrow = DateOnly.FromDateTime(DateTime.Today.AddDays(1)).ToString("yyyy-MM-dd");
  private bool _adminAuthenticated;
  private bool _anaAuthenticated;

  private async Task AuthenticateAdminAsync()
  {
    if (_adminAuthenticated) return;
    var response = await _client.PostAsJsonAsync("/api/fieldex/auth/login",
      new { username = "admin", password = "123456" });
    response.EnsureSuccessStatusCode();
    var login = await response.Content.ReadFromJsonAsync<LoginResponse>();
    _client.DefaultRequestHeaders.Authorization =
      new AuthenticationHeaderValue("Bearer", login!.AccessToken);
    _adminAuthenticated = true;
  }

  private async Task AuthenticateAnaAsync()
  {
    if (_anaAuthenticated) return;
    var response = await _anaClient.PostAsJsonAsync("/api/fieldex/auth/login",
      new { username = "ana.rodriguez", password = "123456" });
    response.EnsureSuccessStatusCode();
    var login = await response.Content.ReadFromJsonAsync<LoginResponse>();
    _anaClient.DefaultRequestHeaders.Authorization =
      new AuthenticationHeaderValue("Bearer", login!.AccessToken);
    _anaAuthenticated = true;
  }

  // ── ItineraryTask templates ─────────────────────────────────────────────────

  [Fact]
  public async Task ListItineraryTasks_ReturnsSeededTasks()
  {
    await AuthenticateAdminAsync();

    var response = await _client.GetAsync("/api/fieldex/itineraries/1/tasks");
    response.StatusCode.ShouldBe(HttpStatusCode.OK);
    var tasks = await response.Content.ReadFromJsonAsync<List<ItineraryTaskTestDto>>();
    tasks.ShouldNotBeNull();
    tasks.Count.ShouldBeGreaterThanOrEqualTo(3);
  }

  [Fact]
  public async Task CreateAndDeleteItineraryTask_RoundTrip()
  {
    await AuthenticateAdminAsync();

    var itin = await CreateItineraryAsync();

    // Create
    var create = new { order = 99, type = "Text", title = "Test task", isRequired = true };
    var createResp = await _client.PostAsJsonAsync($"/api/fieldex/itineraries/{itin.Id}/tasks", create);
    createResp.StatusCode.ShouldBe(HttpStatusCode.Created);
    var created = await createResp.Content.ReadFromJsonAsync<ItineraryTaskTestDto>();
    created.ShouldNotBeNull();
    created.Title.ShouldBe("Test task");

    // Delete
    var deleteResp = await _client.DeleteAsync($"/api/fieldex/itinerary-tasks/{created.Id}");
    deleteResp.StatusCode.ShouldBe(HttpStatusCode.NoContent);
  }

  [Fact]
  public async Task CreateItineraryTask_Returns403_WhenMercaderista()
  {
    await AuthenticateAdminAsync();
    await AuthenticateAnaAsync();

    var itin = await CreateItineraryAsync();

    var create = new { order = 1, type = "Text", title = "Forbidden", isRequired = true };
    var resp = await _anaClient.PostAsJsonAsync($"/api/fieldex/itineraries/{itin.Id}/tasks", create);
    resp.StatusCode.ShouldBe(HttpStatusCode.Forbidden);
  }

  // ── VisitTask operations ────────────────────────────────────────────────────

  [Fact]
  public async Task ListVisitTasks_ReturnsTasksAfterMaterialization()
  {
    await AuthenticateAdminAsync();

    var itin = await CreateItineraryWithTaskAsync();
    var visitDate = itin.Upcoming.First();

    var visitsResp = await _client.GetAsync($"/api/fieldex/visits?date={visitDate}");
    var visits = await visitsResp.Content.ReadFromJsonAsync<List<VisitWithItineraryDto>>();
    var visit = visits!.First(v => v.ItineraryId == itin.Id);

    var tasksResp = await _client.GetAsync($"/api/fieldex/visits/{visit.Id}/tasks");
    tasksResp.StatusCode.ShouldBe(HttpStatusCode.OK);
    var tasks = await tasksResp.Content.ReadFromJsonAsync<List<VisitTaskTestDto>>();
    tasks.ShouldNotBeNull();
    tasks.ShouldContain(t => t.Title == "Foto test" && t.Status == "Pending");
  }

  [Fact]
  public async Task CompleteVisitTask_SetsStatusCompleted()
  {
    await AuthenticateAdminAsync();
    await AuthenticateAnaAsync();

    var (visitId, taskId) = await GetVisitTaskIdAsync();

    var payload = new { numericValue = (decimal?)null, textValue = (string?)null, completedBool = true };
    var resp = await _anaClient.PostAsJsonAsync($"/api/fieldex/visit-tasks/{taskId}/complete", payload);
    resp.StatusCode.ShouldBe(HttpStatusCode.OK);
    var updated = await resp.Content.ReadFromJsonAsync<VisitTaskTestDto>();
    updated!.Status.ShouldBe("Completed");
    updated.CompletedAt.ShouldNotBeNull();
  }

  [Fact]
  public async Task CompleteVisitTask_Returns403_WhenPromoterDoesNotOwnVisit()
  {
    await AuthenticateAdminAsync();
    await AuthenticateAnaAsync();

    // Create an itinerary for user 2 (not Ana, who is user 3) with a task
    var uniquePdvId = await CreateUniquePdvAsync();
    var itinCreate = new
    {
      userId = 2, pointOfSaleId = uniquePdvId, name = $"Not Ana itinerary {Guid.NewGuid()}",
      daysOfWeekMask = 127, startDate = Tomorrow,
      endDate = DateOnly.FromDateTime(DateTime.Today.AddDays(15)).ToString("yyyy-MM-dd")
    };
    var itinResp = await _client.PostAsJsonAsync("/api/fieldex/itineraries", itinCreate);
    itinResp.EnsureSuccessStatusCode();
    var itin = await itinResp.Content.ReadFromJsonAsync<ItineraryTestDto>();

    // Add a task template to the itinerary
    await _client.PostAsJsonAsync($"/api/fieldex/itineraries/{itin!.Id}/tasks",
      new { order = 1, type = "Text", title = "Not Ana task", isRequired = true });

    // Re-materialize via PUT so tasks are propagated to visit rows
    await _client.PutAsJsonAsync($"/api/fieldex/itineraries/{itin.Id}", itinCreate);

    // Get a visit for this itinerary
    var visitDate = itin.Upcoming.First();
    var visitsResp = await _client.GetAsync($"/api/fieldex/visits?date={visitDate}");
    visitsResp.EnsureSuccessStatusCode();
    var visits = await visitsResp.Content.ReadFromJsonAsync<List<VisitWithItineraryDto>>();
    var targetVisit = visits!.First(v => v.ItineraryId == itin.Id);

    // Get the task id
    var tasksResp = await _client.GetAsync($"/api/fieldex/visits/{targetVisit.Id}/tasks");
    tasksResp.EnsureSuccessStatusCode();
    var tasks = await tasksResp.Content.ReadFromJsonAsync<List<VisitTaskTestDto>>();
    var taskId = tasks!.First().Id;

    // Ana (userId=3) tries to complete a task on a visit owned by userId=2 → 403
    var payload = new { textValue = "trying to cheat" };
    var completeResp = await _anaClient.PostAsJsonAsync($"/api/fieldex/visit-tasks/{taskId}/complete", payload);
    completeResp.StatusCode.ShouldBe(HttpStatusCode.Forbidden);
  }

  // ── Helpers ─────────────────────────────────────────────────────────────────

  private async Task<int> CreateUniquePdvAsync()
  {
    var g = Guid.NewGuid().ToString("N")[..8];
    var pdvResp = await _client.PostAsJsonAsync("/api/fieldex/pdvs",
      new { name = $"Test PDV {g}", code = $"T-{g}", address = "Test Address" });
    pdvResp.EnsureSuccessStatusCode();
    var pdv = await pdvResp.Content.ReadFromJsonAsync<PdvIdDto>();
    return pdv!.Id;
  }

  private async Task<ItineraryTestDto> CreateItineraryAsync(byte mask = 127)
  {
    var pdvId = await CreateUniquePdvAsync();
    var create = new
    {
      userId = 3, pointOfSaleId = pdvId, name = $"Task test itinerary {Guid.NewGuid()}",
      daysOfWeekMask = mask, startDate = Tomorrow,
      endDate = DateOnly.FromDateTime(DateTime.Today.AddDays(15)).ToString("yyyy-MM-dd")
    };
    var resp = await _client.PostAsJsonAsync("/api/fieldex/itineraries", create);
    resp.EnsureSuccessStatusCode();
    return (await resp.Content.ReadFromJsonAsync<ItineraryTestDto>())!;
  }

  private async Task<ItineraryTestDto> CreateItineraryWithTaskAsync()
  {
    var itin = await CreateItineraryAsync();

    await _client.PostAsJsonAsync($"/api/fieldex/itineraries/{itin.Id}/tasks",
      new { order = 1, type = "Checklist", title = "Foto test", isRequired = true });

    // Re-trigger materialization via PUT (which purges + re-materializes with tasks)
    var update = new
    {
      userId = 3, pointOfSaleId = itin.PointOfSaleId, name = itin.Name,
      daysOfWeekMask = itin.DaysOfWeekMask, startDate = Tomorrow,
      endDate = DateOnly.FromDateTime(DateTime.Today.AddDays(15)).ToString("yyyy-MM-dd")
    };
    await _client.PutAsJsonAsync($"/api/fieldex/itineraries/{itin.Id}", update);

    var getResp = await _client.GetAsync($"/api/fieldex/itineraries/{itin.Id}");
    return (await getResp.Content.ReadFromJsonAsync<ItineraryTestDto>())!;
  }

  private async Task<(int visitId, int taskId)> GetVisitTaskIdAsync()
  {
    var itin = await CreateItineraryWithTaskAsync();
    var visitDate = itin.Upcoming.First();

    var visitsResp = await _client.GetAsync($"/api/fieldex/visits?date={visitDate}");
    var visitList = await visitsResp.Content.ReadFromJsonAsync<List<VisitWithItineraryDto>>();
    var visit = visitList!.First(v => v.ItineraryId == itin.Id);

    // Check in first so Ana can complete the task
    var checkinResp = await _anaClient.PostAsJsonAsync($"/api/fieldex/visits/{visit.Id}/checkin",
      new { latitude = 18.4861, longitude = -69.9312 });
    checkinResp.EnsureSuccessStatusCode();

    var tasksResp = await _anaClient.GetAsync($"/api/fieldex/visits/{visit.Id}/tasks");
    var tasks = await tasksResp.Content.ReadFromJsonAsync<List<VisitTaskTestDto>>();
    return (visit.Id, tasks!.First().Id);
  }
}

// DTOs for test deserialization (file-scoped to avoid conflicts)
file record ItineraryTaskTestDto(int Id, int ItineraryId, int Order, string Type, string Title,
  string? Description, bool IsRequired, int? MinPhotos, string? NumericUnit);

file record VisitTaskTestDto(int Id, int VisitId, string Type, string Title, string Status,
  decimal? CompletedNumericValue, string? CompletedTextValue, bool? CompletedBool,
  string? CompletedAt, string? ReviewComment, List<object> Photos);

// Local VisitDto variant that includes ItineraryId (public VisitTestDto lacks it)
file record VisitWithItineraryDto(int Id, int UserId, int PointOfSaleId, int? ItineraryId,
  string Status, string PlannedDate);

file record PdvIdDto(int Id, string Name, string Code, string Address);
