using System.Security.Claims;
using wonderd3v.Core.FieldExAggregate;
using wonderd3v.Infrastructure.Data;

namespace wonderd3v.Web.FieldEx.Users;

public record UserDto(int Id, string Name, string Email, string Username, string Role, string Status, string? Phone, bool IsOnline, int? SupervisorId, string? SupervisorName, DateTimeOffset? LastLoginAt, int TodayVisits, int TodayCompleted);
public record CreateUserRequest(string Name, string Email, string Username, string Password, string Role, string? Phone, int? SupervisorId);
public record UpdateUserRequest(string Name, string Email, string? Phone, string Role, string Status, int? SupervisorId);

public class ListUsersEndpoint(AppDbContext db) : EndpointWithoutRequest<List<UserDto>>
{
  public override void Configure() { Get("/api/fieldex/users"); Claims("tenantId"); Roles("Director", "Supervisor"); }
  public override async Task HandleAsync(CancellationToken ct)
  {
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var today = DateOnly.FromDateTime(DateTime.Today);
    var users = await db.FieldUsers.Where(u => u.TenantId == tenantId).ToListAsync(ct);
    var supervisors = users.ToDictionary(u => u.Id, u => u.Name);

    var visits = await db.Visits
      .Where(v => v.TenantId == tenantId && v.PlannedDate == today)
      .GroupBy(v => v.UserId)
      .Select(g => new { UserId = g.Key, Total = g.Count(), Completed = g.Count(v => v.Status == VisitStatus.Completed) })
      .ToDictionaryAsync(x => x.UserId, ct);

    var result = users.Select(u => new UserDto(
      u.Id, u.Name, u.Email, u.Username, u.Role.ToString(), u.Status.ToString(),
      u.Phone, u.IsOnline, u.SupervisorId,
      u.SupervisorId.HasValue ? supervisors.GetValueOrDefault(u.SupervisorId.Value) : null,
      u.LastLoginAt,
      visits.TryGetValue(u.Id, out var v) ? v.Total : 0,
      visits.TryGetValue(u.Id, out var vc) ? vc.Completed : 0
    )).ToList();

    await SendOkAsync(result, ct);
  }
}

public class CreateUserEndpoint(AppDbContext db) : Endpoint<CreateUserRequest, UserDto>
{
  public override void Configure() { Post("/api/fieldex/users"); Claims("tenantId"); Roles("Director", "Supervisor"); }
  public override async Task HandleAsync(CreateUserRequest req, CancellationToken ct)
  {
    var callerRole = User.FindFirst(ClaimTypes.Role)?.Value;
    if (req.Role == nameof(UserRole.Director) && callerRole != nameof(UserRole.Director)) { await SendForbiddenAsync(ct); return; }
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var user = new User
    {
      TenantId = tenantId, Name = req.Name, Email = req.Email, Username = req.Username,
      PasswordHash = BCrypt.Net.BCrypt.HashPassword(req.Password),
      Role = Enum.Parse<UserRole>(req.Role, true),
      Phone = req.Phone, SupervisorId = req.SupervisorId, Status = UserStatus.Active
    };
    db.FieldUsers.Add(user);
    await db.SaveChangesAsync(ct);
    await SendCreatedAtAsync("/api/fieldex/users/" + user.Id,
      new UserDto(user.Id, user.Name, user.Email, user.Username, user.Role.ToString(), user.Status.ToString(), user.Phone, false, user.SupervisorId, null, null, 0, 0),
      cancellation: ct);
  }
}

public class UpdateUserEndpoint(AppDbContext db) : Endpoint<UpdateUserRequest>
{
  public override void Configure() { Put("/api/fieldex/users/{id}"); Claims("tenantId"); Roles("Director", "Supervisor"); }
  public override async Task HandleAsync(UpdateUserRequest req, CancellationToken ct)
  {
    var callerRole = User.FindFirst(ClaimTypes.Role)?.Value;
    if (req.Role == nameof(UserRole.Director) && callerRole != nameof(UserRole.Director)) { await SendForbiddenAsync(ct); return; }
    var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
    var id = Route<int>("id");
    var user = await db.FieldUsers.FirstOrDefaultAsync(u => u.Id == id && u.TenantId == tenantId, ct);
    if (user == null) { await SendNotFoundAsync(ct); return; }
    user.Name = req.Name; user.Email = req.Email; user.Phone = req.Phone;
    user.Role = Enum.Parse<UserRole>(req.Role, true);
    user.Status = Enum.Parse<UserStatus>(req.Status, true);
    user.SupervisorId = req.SupervisorId;
    await db.SaveChangesAsync(ct);
    await SendNoContentAsync(ct);
  }
}
