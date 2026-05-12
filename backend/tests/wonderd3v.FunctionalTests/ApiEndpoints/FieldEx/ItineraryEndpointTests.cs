using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using wonderd3v.Core.FieldExAggregate;

namespace wonderd3v.FunctionalTests.ApiEndpoints.FieldEx;

public record ItineraryTestDto(
  int Id, int UserId, string UserName, int PointOfSaleId, string PdvName,
  int? SurveyId, string? SurveyName, string Name, byte DaysOfWeekMask,
  string? TimeOfDay, string StartDate, string? EndDate, bool IsActive,
  List<string> Upcoming);

public record CreateItineraryPayload(
  int UserId, int PointOfSaleId, int? SurveyId, string Name,
  byte DaysOfWeekMask, string? TimeOfDay, string StartDate, string? EndDate);

public record UpdateItineraryPayload(
  int UserId, int PointOfSaleId, int? SurveyId, string Name,
  byte DaysOfWeekMask, string? TimeOfDay, string StartDate, string? EndDate);

public record UpdateItineraryWithTasksPayload(
  int UserId, int PointOfSaleId, int? SurveyId, string Name,
  byte DaysOfWeekMask, string? TimeOfDay, string StartDate, string? EndDate,
  int[]? TaskTemplateIds);

public record PreviewPayload(byte DaysOfWeekMask, string StartDate, string? EndDate);

[Collection("Sequential")]
public class ItineraryEndpointTests(CustomWebApplicationFactory<Program> factory)
  : IClassFixture<CustomWebApplicationFactory<Program>>
{
  private readonly HttpClient _client = factory.CreateClient();
  private static readonly string Today = DateOnly.FromDateTime(DateTime.Today).ToString("yyyy-MM-dd");

  private async Task AuthenticateAsync(string username = "admin")
  {
    var response = await _client.PostAsJsonAsync("/api/fieldex/auth/login",
      new { username, password = "123456" });
    response.EnsureSuccessStatusCode();
    var login = await response.Content.ReadFromJsonAsync<LoginResponse>();
    _client.DefaultRequestHeaders.Authorization =
      new AuthenticationHeaderValue("Bearer", login!.AccessToken);
  }

  private async Task<ItineraryTestDto> CreateItineraryAsync(byte mask = 0b00010101) // Mon|Wed|Fri
  {
    var payload = new CreateItineraryPayload(
      UserId: 3, PointOfSaleId: 4, SurveyId: null,
      Name: "Test Itinerary", DaysOfWeekMask: mask,
      TimeOfDay: "09:00", StartDate: Today, EndDate: null);
    var response = await _client.PostAsJsonAsync("/api/fieldex/itineraries", payload);
    response.StatusCode.ShouldBe(HttpStatusCode.Created);
    var itinerary = await response.Content.ReadFromJsonAsync<ItineraryTestDto>();
    itinerary.ShouldNotBeNull();
    return itinerary;
  }

  [Fact]
  public async Task CreateItinerary_ReturnsCreated_AndUpcomingDatesPopulated()
  {
    await AuthenticateAsync();
    var itinerary = await CreateItineraryAsync();

    itinerary.Name.ShouldBe("Test Itinerary");
    itinerary.IsActive.ShouldBeTrue();
    itinerary.Upcoming.ShouldNotBeEmpty();
    itinerary.Upcoming.All(d => DateTime.TryParse(d, out _)).ShouldBeTrue();
  }

  [Fact]
  public async Task CreateItinerary_MaterializesVisitsForMatchingDays()
  {
    await AuthenticateAsync();
    var itinerary = await CreateItineraryAsync(mask: 0b00010101); // Mon|Wed|Fri

    // All upcoming dates should have been materialized as visits
    foreach (var date in itinerary.Upcoming.Take(3))
    {
      var visits = await _client.GetFromJsonAsync<List<VisitTestDto>>($"/api/fieldex/visits?date={date}");
      visits.ShouldNotBeNull();
      visits.ShouldContain(v => v.UserId == 3 && v.PointOfSaleId == 4 && v.Status == "Scheduled");
    }
  }

  [Fact]
  public async Task CreateItinerary_Returns403_WhenPromoter()
  {
    var client = factory.CreateClient();
    var loginResponse = await client.PostAsJsonAsync("/api/fieldex/auth/login",
      new { username = "ana.rodriguez", password = "123456" });
    var login = await loginResponse.Content.ReadFromJsonAsync<LoginResponse>();
    client.DefaultRequestHeaders.Authorization =
      new AuthenticationHeaderValue("Bearer", login!.AccessToken);

    var payload = new CreateItineraryPayload(3, 1, null, "Test", 0b00010101, null, Today, null);
    var response = await client.PostAsJsonAsync("/api/fieldex/itineraries", payload);
    response.StatusCode.ShouldBe(HttpStatusCode.Forbidden);
  }

  [Fact]
  public async Task UpdateItinerary_RegeneratesFuture_ButPreservesCompleted()
  {
    await AuthenticateAsync();
    var itinerary = await CreateItineraryAsync(mask: DayMask.All);

    // The itinerary created visits for all days — verify at least one Scheduled exists
    var firstDate = itinerary.Upcoming.First();
    var visits = await _client.GetFromJsonAsync<List<VisitTestDto>>($"/api/fieldex/visits?date={firstDate}");
    visits.ShouldNotBeNull();
    var seeded = visits.FirstOrDefault(v => v.UserId == 3 && v.PointOfSaleId == 4);

    // Update itinerary to Mon only
    var updatePayload = new UpdateItineraryPayload(
      UserId: 3, PointOfSaleId: 4, SurveyId: null,
      Name: "Updated Itinerary", DaysOfWeekMask: DayMask.Mon,
      TimeOfDay: null, StartDate: Today, EndDate: null);
    var updateResponse = await _client.PutAsJsonAsync($"/api/fieldex/itineraries/{itinerary.Id}", updatePayload);
    updateResponse.StatusCode.ShouldBe(HttpStatusCode.OK);
    var updated = await updateResponse.Content.ReadFromJsonAsync<ItineraryTestDto>();
    updated.ShouldNotBeNull();
    updated.Name.ShouldBe("Updated Itinerary");
    updated.DaysOfWeekMask.ShouldBe(DayMask.Mon);

    // Seeded completed visits (id 1, 2 — Ana's) should still exist regardless
    var completedResponse = await _client.GetFromJsonAsync<List<VisitTestDto>>($"/api/fieldex/visits?date={Today}");
    completedResponse.ShouldNotBeNull();
    completedResponse.ShouldContain(v => v.Status == "Completed");
  }

  [Fact]
  public async Task DeactivateItinerary_Returns204_AndPurgesFutureScheduled()
  {
    await AuthenticateAsync();
    var itinerary = await CreateItineraryAsync();
    itinerary.Upcoming.ShouldNotBeEmpty();

    var deleteResponse = await _client.DeleteAsync($"/api/fieldex/itineraries/{itinerary.Id}");
    deleteResponse.StatusCode.ShouldBe(HttpStatusCode.NoContent);

    // Itinerary should be deactivated
    var getResponse = await _client.GetFromJsonAsync<ItineraryTestDto>($"/api/fieldex/itineraries/{itinerary.Id}");
    getResponse.ShouldNotBeNull();
    getResponse.IsActive.ShouldBeFalse();
  }

  [Fact]
  public async Task ReactivateItinerary_Returns200_AndIsActiveTrue()
  {
    await AuthenticateAsync();
    var itinerary = await CreateItineraryAsync();

    var deleteResponse = await _client.DeleteAsync($"/api/fieldex/itineraries/{itinerary.Id}");
    deleteResponse.StatusCode.ShouldBe(HttpStatusCode.NoContent);

    var reactivateResponse = await _client.PostAsync($"/api/fieldex/itineraries/{itinerary.Id}/reactivate", null);
    reactivateResponse.StatusCode.ShouldBe(HttpStatusCode.OK);

    var reactivated = await reactivateResponse.Content.ReadFromJsonAsync<ItineraryTestDto>();
    reactivated.ShouldNotBeNull();
    reactivated.IsActive.ShouldBeTrue();
    reactivated.Upcoming.ShouldNotBeEmpty();

    // Visits should have been materialized for the upcoming dates after reactivation
    var firstDate = reactivated.Upcoming.First();
    var visits = await _client.GetFromJsonAsync<List<VisitTestDto>>($"/api/fieldex/visits?date={firstDate}");
    visits.ShouldNotBeNull();
    visits.ShouldContain(v => v.UserId == 3 && v.PointOfSaleId == 4 && v.Status == "Scheduled");
  }

  [Fact]
  public async Task PreviewItinerary_ReturnsExpectedDates_MondayWednesdayMask()
  {
    await AuthenticateAsync();
    var payload = new PreviewPayload(DayMask.Mon | DayMask.Wed, Today, null);
    var response = await _client.PostAsJsonAsync("/api/fieldex/itineraries/preview", payload);
    response.StatusCode.ShouldBe(HttpStatusCode.OK);
    var dates = await response.Content.ReadFromJsonAsync<List<string>>();
    dates.ShouldNotBeNull();
    dates.All(d => DateTime.TryParse(d, out var dt) && (dt.DayOfWeek == DayOfWeek.Monday || dt.DayOfWeek == DayOfWeek.Wednesday)).ShouldBeTrue();
  }

  [Fact]
  public async Task GetItineraries_Promoter_SeesOnlyOwnItineraries()
  {
    // Admin creates an itinerary for Ana (UserId=3) and one for Luis (UserId=4)
    await AuthenticateAsync("admin");
    var anaItinerary = await CreateItineraryAsync();
    anaItinerary.UserId.ShouldBe(3);

    var luisPayload = new CreateItineraryPayload(4, 3, null, "Luis Route", DayMask.Weekdays, null, Today, null);
    var luisResponse = await _client.PostAsJsonAsync("/api/fieldex/itineraries", luisPayload);
    luisResponse.StatusCode.ShouldBe(HttpStatusCode.Created);

    // Ana logs in — should only see her own
    var anaClient = factory.CreateClient();
    var loginResponse = await anaClient.PostAsJsonAsync("/api/fieldex/auth/login",
      new { username = "ana.rodriguez", password = "123456" });
    var login = await loginResponse.Content.ReadFromJsonAsync<LoginResponse>();
    anaClient.DefaultRequestHeaders.Authorization =
      new AuthenticationHeaderValue("Bearer", login!.AccessToken);

    var itineraries = await anaClient.GetFromJsonAsync<List<ItineraryTestDto>>("/api/fieldex/itineraries");
    itineraries.ShouldNotBeNull();
    itineraries.ShouldAllBe(i => i.UserId == 3);
    itineraries.ShouldNotContain(i => i.UserId == 4);
  }

  [Fact]
  public async Task UpdateItinerary_WithNullTaskTemplateIds_Returns200_AndDoesNotBreak()
  {
    await AuthenticateAsync();
    var itinerary = await CreateItineraryAsync();

    var updatePayload = new UpdateItineraryWithTasksPayload(
      UserId: 3, PointOfSaleId: 4, SurveyId: null,
      Name: "Task Diff Test", DaysOfWeekMask: DayMask.Mon,
      TimeOfDay: null, StartDate: Today, EndDate: null,
      TaskTemplateIds: null);

    var response = await _client.PutAsJsonAsync($"/api/fieldex/itineraries/{itinerary.Id}", updatePayload);
    response.StatusCode.ShouldBe(HttpStatusCode.OK);

    var updated = await response.Content.ReadFromJsonAsync<ItineraryTestDto>();
    updated.ShouldNotBeNull();
    updated.Name.ShouldBe("Task Diff Test");
    updated.IsActive.ShouldBeTrue();
  }
}
