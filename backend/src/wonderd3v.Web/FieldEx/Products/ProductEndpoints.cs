using System.Security.Claims;
using wonderd3v.Core.FieldExAggregate;
using wonderd3v.Infrastructure.Data;

namespace wonderd3v.Web.FieldEx.Products;

public record ProductDto(int Id, string Name, string Code, string? Barcode, string? Category, string? Brand, decimal? SuggestedPrice, bool IsActive, string? ImageUrl);
public record CreateProductRequest(string Name, string Code, string? Barcode, string? Category, string? Brand, decimal? SuggestedPrice);
public record UpdateProductRequest(string Name, string Code, string? Barcode, string? Category, string? Brand, decimal? SuggestedPrice);

public class ListProductsEndpoint(AppDbContext db) : EndpointWithoutRequest<List<ProductDto>>
{
  public override void Configure() { Get("/api/fieldex/products"); Claims("tenantId"); }
  public override async Task HandleAsync(CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var products = await db.Products
      .Where(p => p.TenantId == tenantId)
      .OrderBy(p => p.Category).ThenBy(p => p.Name)
      .Select(p => new ProductDto(p.Id, p.Name, p.Code, p.Barcode, p.Category, p.Brand, p.SuggestedPrice, p.IsActive, p.ImageUrl))
      .ToListAsync(ct);
    await SendOkAsync(products, ct);
  }
}

public class CreateProductEndpoint(AppDbContext db) : Endpoint<CreateProductRequest, ProductDto>
{
  public override void Configure()
  {
    Post("/api/fieldex/products");
    Claims("tenantId");
    Roles("Director", "Supervisor");
  }
  public override async Task HandleAsync(CreateProductRequest req, CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var product = new Product
    {
      TenantId = tenantId, Name = req.Name, Code = req.Code, Barcode = req.Barcode,
      Category = req.Category, Brand = req.Brand, SuggestedPrice = req.SuggestedPrice, IsActive = true
    };
    db.Products.Add(product);
    await db.SaveChangesAsync(ct);
    var dto = new ProductDto(product.Id, product.Name, product.Code, product.Barcode, product.Category, product.Brand, product.SuggestedPrice, product.IsActive, null);
    await SendAsync(dto, statusCode: 201, cancellation: ct);
  }
}

public class UpdateProductEndpoint(AppDbContext db) : Endpoint<UpdateProductRequest, ProductDto>
{
  public override void Configure()
  {
    Put("/api/fieldex/products/{id}");
    Claims("tenantId");
    Roles("Director", "Supervisor");
  }

  public override async Task HandleAsync(UpdateProductRequest req, CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var id = Route<int>("id");

    var product = await db.Products.FirstOrDefaultAsync(p => p.Id == id && p.TenantId == tenantId, ct);
    if (product is null) { await SendNotFoundAsync(ct); return; }

    product.Name = req.Name;
    product.Code = req.Code;
    product.Barcode = req.Barcode;
    product.Category = req.Category;
    product.Brand = req.Brand;
    product.SuggestedPrice = req.SuggestedPrice;
    await db.SaveChangesAsync(ct);

    await SendOkAsync(new ProductDto(
      product.Id, product.Name, product.Code, product.Barcode,
      product.Category, product.Brand, product.SuggestedPrice, product.IsActive, product.ImageUrl
    ), ct);
  }
}

public class ToggleProductActiveEndpoint(AppDbContext db) : EndpointWithoutRequest
{
  public override void Configure()
  {
    Patch("/api/fieldex/products/{id}/toggle-active");
    Claims("tenantId");
    Roles("Director", "Supervisor");
  }

  public override async Task HandleAsync(CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var id = Route<int>("id");

    var product = await db.Products.FirstOrDefaultAsync(p => p.Id == id && p.TenantId == tenantId, ct);
    if (product is null) { await SendNotFoundAsync(ct); return; }

    product.IsActive = !product.IsActive;
    await db.SaveChangesAsync(ct);
    await SendNoContentAsync(ct);
  }
}
