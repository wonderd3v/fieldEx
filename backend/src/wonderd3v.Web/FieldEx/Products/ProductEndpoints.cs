using System.Security.Claims;
using wonderd3v.Core.FieldExAggregate;
using wonderd3v.Infrastructure.Data;

namespace wonderd3v.Web.FieldEx.Products;

public record ProductDto(int Id, string Name, string Code, string? Barcode, string? Category, string? Brand, decimal? SuggestedPrice, bool IsActive, string? ImageUrl);
public record CreateProductRequest(string Name, string Code, string? Barcode, string? Category, string? Brand, decimal? SuggestedPrice);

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
  public override void Configure() { Post("/api/fieldex/products"); Claims("tenantId"); }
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
    await SendCreatedAtAsync("/api/fieldex/products/" + product.Id,
      new ProductDto(product.Id, product.Name, product.Code, product.Barcode, product.Category, product.Brand, product.SuggestedPrice, product.IsActive, null),
      cancellation: ct);
  }
}
