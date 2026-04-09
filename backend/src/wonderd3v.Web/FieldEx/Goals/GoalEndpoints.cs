// using wonderd3v.Core.FieldExAggregate;
// using wonderd3v.Infrastructure.Data;
//
// namespace wonderd3v.Web.FieldEx.Goals;
//
// public record GoalDto(
//   int Id, string Name, string Type, string Period,
//   decimal TargetValue, decimal CurrentValue, double ProgressPercent,
//   string? AssignedUserName, DateOnly StartDate, DateOnly EndDate, bool IsActive
// );
//
// public record CreateGoalRequest(
//   string Name, GoalType Type, GoalPeriod Period,
//   decimal TargetValue, int? UserId,
//   DateOnly StartDate, DateOnly EndDate
// );
//
// public record UpdateGoalRequest(
//   string? Name, decimal? TargetValue, decimal? CurrentValue,
//   bool? IsActive, DateOnly? EndDate
// );
//
// // ─── LIST ───────────────────────────────────────────────────────────────────
// public class ListGoalsEndpoint(AppDbContext db) : EndpointWithoutRequest<List<GoalDto>>
// {
//   public override void Configure()
//   {
//     Get("/api/fieldex/goals");
//     Claims("tenantId");
//   }
//
//   public override async Task HandleAsync(CancellationToken ct)
//   {
//     var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
//
//     var goals = await db.Goals
//       .Where(g => g.TenantId == tenantId)
//       .OrderByDescending(g => g.IsActive)
//       .ThenByDescending(g => g.CreatedAt)
//       .ToListAsync(ct);
//
//     var userIds = goals.Where(g => g.UserId.HasValue).Select(g => g.UserId!.Value).Distinct().ToList();
//     var users = await db.FieldUsers
//       .Where(u => userIds.Contains(u.Id))
//       .Select(u => new { u.Id, u.Name })
//       .ToListAsync(ct);
//     var userMap = users.ToDictionary(u => u.Id, u => u.Name);
//
//     var dtos = goals.Select(g => new GoalDto(
//       g.Id, g.Name, g.Type.ToString(), g.Period.ToString(),
//       g.TargetValue, g.CurrentValue, (double)g.ProgressPercent,
//       g.UserId.HasValue ? userMap.GetValueOrDefault(g.UserId.Value) : null,
//       g.StartDate, g.EndDate, g.IsActive
//     )).ToList();
//
//     await SendOkAsync(dtos, ct);
//   }
// }
//
// // ─── CREATE ──────────────────────────────────────────────────────────────────
// public class CreateGoalEndpoint(AppDbContext db) : Endpoint<CreateGoalRequest, GoalDto>
// {
//   public override void Configure()
//   {
//     Post("/api/fieldex/goals");
//     Claims("tenantId");
//   }
//
//   public override async Task HandleAsync(CreateGoalRequest req, CancellationToken ct)
//   {
//     var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
//
//     var goal = new Goal
//     {
//       TenantId = tenantId,
//       Name = req.Name,
//       Type = req.Type,
//       Period = req.Period,
//       TargetValue = req.TargetValue,
//       CurrentValue = 0,
//       UserId = req.UserId,
//       StartDate = req.StartDate,
//       EndDate = req.EndDate,
//       IsActive = true,
//     };
//
//     db.Goals.Add(goal);
//     await db.SaveChangesAsync(ct);
//
//     string? userName = null;
//     if (goal.UserId.HasValue)
//       userName = await db.FieldUsers.Where(u => u.Id == goal.UserId.Value).Select(u => u.Name).FirstOrDefaultAsync(ct);
//
//     await SendCreatedAtAsync<ListGoalsEndpoint>(null, new GoalDto(
//       goal.Id, goal.Name, goal.Type.ToString(), goal.Period.ToString(),
//       goal.TargetValue, goal.CurrentValue, 0,
//       userName, goal.StartDate, goal.EndDate, goal.IsActive
//     ), cancellation: ct);
//   }
// }
//
// // ─── UPDATE ──────────────────────────────────────────────────────────────────
// public class UpdateGoalRequest2 : UpdateGoalRequest
// {
//   public int Id { get; set; }
//   public UpdateGoalRequest2() : base(null, null, null, null, null) { }
// }
//
// public class UpdateGoalEndpoint(AppDbContext db) : Endpoint<UpdateGoalRequest2, GoalDto>
// {
//   public override void Configure()
//   {
//     Put("/api/fieldex/goals/{id}");
//     Claims("tenantId");
//   }
//
//   public override async Task HandleAsync(UpdateGoalRequest2 req, CancellationToken ct)
//   {
//     var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
//     var goal = await db.Goals.FirstOrDefaultAsync(g => g.Id == req.Id && g.TenantId == tenantId, ct);
//     if (goal is null) { await SendNotFoundAsync(ct); return; }
//
//     if (req.Name is not null) goal.Name = req.Name;
//     if (req.TargetValue.HasValue) goal.TargetValue = req.TargetValue.Value;
//     if (req.CurrentValue.HasValue) goal.CurrentValue = req.CurrentValue.Value;
//     if (req.IsActive.HasValue) goal.IsActive = req.IsActive.Value;
//     if (req.EndDate.HasValue) goal.EndDate = req.EndDate.Value;
//
//     await db.SaveChangesAsync(ct);
//
//     string? userName = null;
//     if (goal.UserId.HasValue)
//       userName = await db.FieldUsers.Where(u => u.Id == goal.UserId.Value).Select(u => u.Name).FirstOrDefaultAsync(ct);
//
//     await SendOkAsync(new GoalDto(
//       goal.Id, goal.Name, goal.Type.ToString(), goal.Period.ToString(),
//       goal.TargetValue, goal.CurrentValue, (double)goal.ProgressPercent,
//       userName, goal.StartDate, goal.EndDate, goal.IsActive
//     ), ct);
//   }
// }
//
// // ─── DELETE ──────────────────────────────────────────────────────────────────
// public class DeleteGoalEndpoint(AppDbContext db) : EndpointWithoutRequest
// {
//   public override void Configure()
//   {
//     Delete("/api/fieldex/goals/{id}");
//     Claims("tenantId");
//   }
//
//   public override async Task HandleAsync(CancellationToken ct)
//   {
//     var tenantId = int.Parse(User.FindFirst("tenantId")!.Value);
//     var id = Route<int>("id");
//     var goal = await db.Goals.FirstOrDefaultAsync(g => g.Id == id && g.TenantId == tenantId, ct);
//     if (goal is null) { await SendNotFoundAsync(ct); return; }
//
//     db.Goals.Remove(goal);
//     await db.SaveChangesAsync(ct);
//     await SendNoContentAsync(ct);
//   }
// }
