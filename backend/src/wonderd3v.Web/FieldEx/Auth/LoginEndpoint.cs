using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.IdentityModel.Tokens;
using wonderd3v.Core.FieldExAggregate;
using wonderd3v.Infrastructure.Data;

namespace wonderd3v.Web.FieldEx.Auth;

public record LoginRequest(string Username, string Password);
public record LoginResponse(string AccessToken, int Id, string Username, string Name, string Role);

public class LoginEndpoint(AppDbContext db, IConfiguration config, IWebHostEnvironment env) : Endpoint<LoginRequest, LoginResponse>
{
  public override void Configure()
  {
    Post("/api/fieldex/auth/login");
    AllowAnonymous();
  }

  public override async Task HandleAsync(LoginRequest req, CancellationToken ct)
  {
    var user = await db.FieldUsers.Include(u => u.Tenant)
      .FirstOrDefaultAsync(u => u.Username == req.Username, ct);

    if (user == null || !BCrypt.Net.BCrypt.Verify(req.Password, user.PasswordHash))
    {
      await SendUnauthorizedAsync(ct);
      return;
    }

    user.LastLoginAt = DateTimeOffset.UtcNow;
    await db.SaveChangesAsync(ct);

    var token = GenerateToken(user, config, env);
    await SendOkAsync(new LoginResponse(token, user.Id, user.Username, user.Name, user.Role.ToString()), ct);
  }

  public static string GenerateToken(User user, IConfiguration config, IWebHostEnvironment env)
  {
    var jwtKey = config["Jwt:Key"] ?? "fieldex-super-secret-key-change-in-prod-2024";
    if (!env.IsDevelopment() && jwtKey == "fieldex-super-secret-key-change-in-prod-2024")
      throw new InvalidOperationException("Jwt:Key must be set to a secure value in non-development environments.");
    var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey));
    var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);
    var claims = new[]
    {
      new Claim(ClaimTypes.NameIdentifier, user.Id.ToString()),
      new Claim(ClaimTypes.Name, user.Username),
      new Claim("tenantId", user.TenantId.ToString()),
      new Claim(ClaimTypes.Role, user.Role.ToString()),
      new Claim("name", user.Name),
    };
    var token = new JwtSecurityToken(
      issuer: "fieldex",
      audience: "fieldex",
      claims: claims,
      expires: DateTime.UtcNow.AddHours(12),
      signingCredentials: creds
    );
    return new JwtSecurityTokenHandler().WriteToken(token);
  }
}
