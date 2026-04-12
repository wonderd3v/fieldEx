using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;

namespace wonderd3v.FunctionalTests.ApiEndpoints.FieldEx;

// LoginResponse already defined in CoverageEndpointTests.cs — do not redefine.

public record CreateProductTestPayload(string Name, string Code, string? Barcode, string? Category, string? Brand, decimal? SuggestedPrice);
public record UpdateProductTestPayload(string Name, string Code, string? Barcode, string? Category, string? Brand, decimal? SuggestedPrice);
public record ProductTestDto(int Id, string Name, string Code, string? Barcode, string? Category, string? Brand, decimal? SuggestedPrice, bool IsActive, string? ImageUrl);

[Collection("Sequential")]
public class ProductEndpointTests(CustomWebApplicationFactory<Program> factory)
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

  private async Task<ProductTestDto> CreateProductAsync()
  {
    var payload = new CreateProductTestPayload("Test Product", "TEST-P-001", null, "Bebidas", "TestBrand", 100m);
    var response = await _client.PostAsJsonAsync("/api/fieldex/products", payload);
    response.StatusCode.ShouldBe(HttpStatusCode.Created);
    var product = await response.Content.ReadFromJsonAsync<ProductTestDto>();
    product.ShouldNotBeNull();
    return product;
  }

  [Fact]
  public async Task CreateProduct_Returns403_WhenPromoter()
  {
    var client = factory.CreateClient();
    var loginResponse = await client.PostAsJsonAsync("/api/fieldex/auth/login",
      new { username = "ana.rodriguez", password = "123456" });
    var login = await loginResponse.Content.ReadFromJsonAsync<LoginResponse>();
    client.DefaultRequestHeaders.Authorization =
      new AuthenticationHeaderValue("Bearer", login!.AccessToken);

    var payload = new CreateProductTestPayload("Test", "T-001", null, null, null, null);
    var response = await client.PostAsJsonAsync("/api/fieldex/products", payload);

    response.StatusCode.ShouldBe(HttpStatusCode.Forbidden);
  }

  [Fact]
  public async Task UpdateProduct_ReturnsOk_AndUpdatesFields()
  {
    await AuthenticateAsync();
    var product = await CreateProductAsync();

    var payload = new UpdateProductTestPayload("Updated Name", "UPDATED-001", "1234567890", "Lácteos", "NewBrand", 250m);
    var response = await _client.PutAsJsonAsync($"/api/fieldex/products/{product.Id}", payload);

    response.StatusCode.ShouldBe(HttpStatusCode.OK);
    var updated = await response.Content.ReadFromJsonAsync<ProductTestDto>();
    updated.ShouldNotBeNull();
    updated.Name.ShouldBe("Updated Name");
    updated.Code.ShouldBe("UPDATED-001");
    updated.Category.ShouldBe("Lácteos");
    updated.SuggestedPrice.ShouldBe(250m);
  }

  [Fact]
  public async Task UpdateProduct_ReturnsNotFound_ForUnknownId()
  {
    await AuthenticateAsync();
    var payload = new UpdateProductTestPayload("X", "X-001", null, null, null, null);
    var response = await _client.PutAsJsonAsync("/api/fieldex/products/99999", payload);
    response.StatusCode.ShouldBe(HttpStatusCode.NotFound);
  }

  [Fact]
  public async Task UpdateProduct_Returns403_WhenPromoter()
  {
    var client = factory.CreateClient();
    var loginResponse = await client.PostAsJsonAsync("/api/fieldex/auth/login",
      new { username = "ana.rodriguez", password = "123456" });
    var login = await loginResponse.Content.ReadFromJsonAsync<LoginResponse>();
    client.DefaultRequestHeaders.Authorization =
      new AuthenticationHeaderValue("Bearer", login!.AccessToken);

    var payload = new UpdateProductTestPayload("X", "X-001", null, null, null, null);
    var response = await client.PutAsJsonAsync("/api/fieldex/products/1", payload);

    response.StatusCode.ShouldBe(HttpStatusCode.Forbidden);
  }

  [Fact]
  public async Task ToggleProductActive_TogglesIsActive_BothDirections()
  {
    await AuthenticateAsync();
    var product = await CreateProductAsync();
    product.IsActive.ShouldBeTrue();

    // Deactivate
    var deactivateResponse = await _client.PatchAsync($"/api/fieldex/products/{product.Id}/toggle-active", null);
    deactivateResponse.StatusCode.ShouldBe(HttpStatusCode.NoContent);
    var afterDeactivate = await _client.GetFromJsonAsync<List<ProductTestDto>>("/api/fieldex/products");
    afterDeactivate!.First(p => p.Id == product.Id).IsActive.ShouldBeFalse();

    // Reactivate
    var reactivateResponse = await _client.PatchAsync($"/api/fieldex/products/{product.Id}/toggle-active", null);
    reactivateResponse.StatusCode.ShouldBe(HttpStatusCode.NoContent);
    var afterReactivate = await _client.GetFromJsonAsync<List<ProductTestDto>>("/api/fieldex/products");
    afterReactivate!.First(p => p.Id == product.Id).IsActive.ShouldBeTrue();
  }

  [Fact]
  public async Task ToggleProductActive_ReturnsNotFound_ForUnknownId()
  {
    await AuthenticateAsync();
    var response = await _client.PatchAsync("/api/fieldex/products/99999/toggle-active", null);
    response.StatusCode.ShouldBe(HttpStatusCode.NotFound);
  }

  [Fact]
  public async Task ToggleProductActive_Returns403_WhenPromoter()
  {
    var client = factory.CreateClient();
    var loginResponse = await client.PostAsJsonAsync("/api/fieldex/auth/login",
      new { username = "ana.rodriguez", password = "123456" });
    var login = await loginResponse.Content.ReadFromJsonAsync<LoginResponse>();
    client.DefaultRequestHeaders.Authorization =
      new AuthenticationHeaderValue("Bearer", login!.AccessToken);

    var response = await client.PatchAsync("/api/fieldex/products/1/toggle-active", null);
    response.StatusCode.ShouldBe(HttpStatusCode.Forbidden);
  }
}
