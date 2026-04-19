using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;

namespace wonderd3v.FunctionalTests.ApiEndpoints.FieldEx;

[Collection("Sequential")]
public class VisitTaskReviewEndpointTests(CustomWebApplicationFactory<Program> factory)
  : IClassFixture<CustomWebApplicationFactory<Program>>
{
  private readonly HttpClient _adminClient = factory.CreateClient();
  private readonly HttpClient _anaClient = factory.CreateClient();
  private static readonly string Tomorrow = DateOnly.FromDateTime(DateTime.Today.AddDays(1)).ToString("yyyy-MM-dd");
  private bool _adminAuthenticated;
  private bool _anaAuthenticated;

  private async Task AuthenticateAdminAsync()
  {
    if (_adminAuthenticated) return;
    var resp = await _adminClient.PostAsJsonAsync("/api/fieldex/auth/login",
      new { username = "admin", password = "123456" });
    resp.EnsureSuccessStatusCode();
    var login = await resp.Content.ReadFromJsonAsync<LoginResponse>();
    _adminClient.DefaultRequestHeaders.Authorization =
      new AuthenticationHeaderValue("Bearer", login!.AccessToken);
    _adminAuthenticated = true;
  }

  private async Task AuthenticateAnaAsync()
  {
    if (_anaAuthenticated) return;
    var resp = await _anaClient.PostAsJsonAsync("/api/fieldex/auth/login",
      new { username = "ana.rodriguez", password = "123456" });
    resp.EnsureSuccessStatusCode();
    var login = await resp.Content.ReadFromJsonAsync<LoginResponse>();
    _anaClient.DefaultRequestHeaders.Authorization =
      new AuthenticationHeaderValue("Bearer", login!.AccessToken);
    _anaAuthenticated = true;
  }

  private async Task<int> CreateUniquePdvAsync()
  {
    var g = Guid.NewGuid().ToString("N")[..8];
    var pdvResp = await _adminClient.PostAsJsonAsync("/api/fieldex/pdvs",
      new { name = $"Test PDV {g}", code = $"T-{g}", address = "Test Address" });
    pdvResp.EnsureSuccessStatusCode();
    var pdv = await pdvResp.Content.ReadFromJsonAsync<ReviewPdvIdDto>();
    return pdv!.Id;
  }

  // Returns (visitId, taskId) for a Completed task owned by Ana
  private async Task<(int visitId, int taskId)> GetCompletedTaskAsync()
  {
    await AuthenticateAdminAsync();
    await AuthenticateAnaAsync();

    var pdvId = await CreateUniquePdvAsync();
    var itinCreate = new
    {
      userId = 3, pointOfSaleId = pdvId,
      name = $"Review test itinerary {Guid.NewGuid()}",
      daysOfWeekMask = 127, startDate = Tomorrow,
      endDate = DateOnly.FromDateTime(DateTime.Today.AddDays(15)).ToString("yyyy-MM-dd")
    };
    var itinResp = await _adminClient.PostAsJsonAsync("/api/fieldex/itineraries", itinCreate);
    itinResp.EnsureSuccessStatusCode();
    var itin = await itinResp.Content.ReadFromJsonAsync<ItineraryTestDto>();

    var taskResp = await _adminClient.PostAsJsonAsync(
      $"/api/fieldex/itineraries/{itin!.Id}/tasks",
      new { order = 1, type = "Checklist", title = "Review test task", isRequired = true });
    taskResp.EnsureSuccessStatusCode();

    await _adminClient.PutAsJsonAsync($"/api/fieldex/itineraries/{itin.Id}", itinCreate);

    var getItinResp = await _adminClient.GetAsync($"/api/fieldex/itineraries/{itin.Id}");
    var updatedItin = await getItinResp.Content.ReadFromJsonAsync<ItineraryTestDto>();
    var visitDate = updatedItin!.Upcoming.First();

    var visitsResp = await _adminClient.GetAsync($"/api/fieldex/visits?date={visitDate}");
    visitsResp.EnsureSuccessStatusCode();
    var visits = await visitsResp.Content.ReadFromJsonAsync<List<ReviewVisitWithItineraryDto>>();
    var visit = visits!.First(v => v.ItineraryId == itin.Id);

    var checkinResp = await _anaClient.PostAsJsonAsync($"/api/fieldex/visits/{visit.Id}/checkin",
      new { latitude = 18.4861, longitude = -69.9312 });
    checkinResp.EnsureSuccessStatusCode();

    var tasksResp = await _anaClient.GetAsync($"/api/fieldex/visits/{visit.Id}/tasks");
    tasksResp.EnsureSuccessStatusCode();
    var tasks = await tasksResp.Content.ReadFromJsonAsync<List<ReviewVisitTaskDto>>();
    var taskId = tasks!.First().Id;

    var completeResp = await _anaClient.PostAsJsonAsync(
      $"/api/fieldex/visit-tasks/{taskId}/complete",
      new { completedBool = true });
    completeResp.EnsureSuccessStatusCode();

    return (visit.Id, taskId);
  }

  // ── Approve tests ────────────────────────────────────────────────────────────

  [Fact]
  public async Task ApproveVisitTask_SetsStatusApproved()
  {
    var (_, taskId) = await GetCompletedTaskAsync();

    var resp = await _adminClient.PostAsJsonAsync(
      $"/api/fieldex/visit-tasks/{taskId}/approve",
      new { comment = "Looks good" });

    resp.StatusCode.ShouldBe(HttpStatusCode.OK);
    var updated = await resp.Content.ReadFromJsonAsync<ReviewVisitTaskDto>();
    updated!.Status.ShouldBe("Approved");
    updated.ReviewComment.ShouldBe("Looks good");
    updated.ReviewedAt.ShouldNotBeNull();
  }

  [Fact]
  public async Task ApproveVisitTask_Returns409_WhenNotCompleted()
  {
    await AuthenticateAdminAsync();

    var pdvId409 = await CreateUniquePdvAsync();
    var itinCreate = new
    {
      userId = 3, pointOfSaleId = pdvId409, name = $"Pending approve test {Guid.NewGuid()}",
      daysOfWeekMask = 127, startDate = Tomorrow,
      endDate = DateOnly.FromDateTime(DateTime.Today.AddDays(15)).ToString("yyyy-MM-dd")
    };
    var itinResp = await _adminClient.PostAsJsonAsync("/api/fieldex/itineraries", itinCreate);
    itinResp.EnsureSuccessStatusCode();
    var itin = await itinResp.Content.ReadFromJsonAsync<ItineraryTestDto>();

    await _adminClient.PostAsJsonAsync($"/api/fieldex/itineraries/{itin!.Id}/tasks",
      new { order = 1, type = "Text", title = "Pending task", isRequired = true });
    await _adminClient.PutAsJsonAsync($"/api/fieldex/itineraries/{itin.Id}", itinCreate);

    var getItinResp = await _adminClient.GetAsync($"/api/fieldex/itineraries/{itin.Id}");
    var updatedItin = await getItinResp.Content.ReadFromJsonAsync<ItineraryTestDto>();
    var visitDate = updatedItin!.Upcoming.First();

    var visitsResp = await _adminClient.GetAsync($"/api/fieldex/visits?date={visitDate}");
    var visits = await visitsResp.Content.ReadFromJsonAsync<List<ReviewVisitWithItineraryDto>>();
    var visit = visits!.First(v => v.ItineraryId == itin.Id);

    var tasksResp = await _adminClient.GetAsync($"/api/fieldex/visits/{visit.Id}/tasks");
    var tasks = await tasksResp.Content.ReadFromJsonAsync<List<ReviewVisitTaskDto>>();
    var taskId = tasks!.First().Id;

    var resp = await _adminClient.PostAsJsonAsync(
      $"/api/fieldex/visit-tasks/{taskId}/approve", new { });
    resp.StatusCode.ShouldBe(HttpStatusCode.Conflict);
  }

  [Fact]
  public async Task ApproveVisitTask_Returns403_WhenMercaderista()
  {
    var (_, taskId) = await GetCompletedTaskAsync();

    var resp = await _anaClient.PostAsJsonAsync(
      $"/api/fieldex/visit-tasks/{taskId}/approve", new { });
    resp.StatusCode.ShouldBe(HttpStatusCode.Forbidden);
  }

  // ── Reject tests ─────────────────────────────────────────────────────────────

  [Fact]
  public async Task RejectVisitTask_SetsStatusRejected_WithComment()
  {
    var (_, taskId) = await GetCompletedTaskAsync();

    var resp = await _adminClient.PostAsJsonAsync(
      $"/api/fieldex/visit-tasks/{taskId}/reject",
      new { comment = "Photo is blurry" });

    resp.StatusCode.ShouldBe(HttpStatusCode.OK);
    var updated = await resp.Content.ReadFromJsonAsync<ReviewVisitTaskDto>();
    updated!.Status.ShouldBe("Rejected");
    updated.ReviewComment.ShouldBe("Photo is blurry");
    updated.ReviewedAt.ShouldNotBeNull();
  }

  [Fact]
  public async Task RejectVisitTask_Returns400_WhenCommentMissing()
  {
    var (_, taskId) = await GetCompletedTaskAsync();

    var resp = await _adminClient.PostAsJsonAsync(
      $"/api/fieldex/visit-tasks/{taskId}/reject",
      new { comment = "" });
    resp.StatusCode.ShouldBe(HttpStatusCode.BadRequest);
  }

  // ── Pending review queue tests ────────────────────────────────────────────────

  [Fact]
  public async Task GetPendingReviewVisits_ReturnsVisitWithCompletedTask()
  {
    var (visitId, _) = await GetCompletedTaskAsync();

    var resp = await _adminClient.GetAsync("/api/fieldex/visits/pending-review");
    resp.StatusCode.ShouldBe(HttpStatusCode.OK);

    var visits = await resp.Content.ReadFromJsonAsync<List<PendingReviewVisitTestDto>>();
    visits.ShouldNotBeNull();
    visits.ShouldContain(v => v.Id == visitId && v.TasksAwaitingReview >= 1);
  }

  [Fact]
  public async Task GetPendingReviewVisits_Returns403_WhenMercaderista()
  {
    await AuthenticateAnaAsync();

    var resp = await _anaClient.GetAsync("/api/fieldex/visits/pending-review");
    resp.StatusCode.ShouldBe(HttpStatusCode.Forbidden);
  }
}

// DTOs local to this test file
file record ReviewVisitWithItineraryDto(
  int Id, int UserId, int PointOfSaleId, int? ItineraryId, string Status, string PlannedDate);

file record ReviewVisitTaskDto(
  int Id, int VisitId, string Type, string Title, string Status,
  string? CompletedAt, string? ReviewedAt, string? ReviewComment, List<object> Photos);

file record PendingReviewVisitTestDto(
  int Id, int UserId, string UserName, int PointOfSaleId, string PdvName,
  string PlannedDate, string VisitStatus, int TasksAwaitingReview, int TasksTotal);

file record ReviewPdvIdDto(int Id, string Name, string Code, string Address);
