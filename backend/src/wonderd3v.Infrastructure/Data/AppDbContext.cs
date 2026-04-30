using wonderd3v.Core.ContributorAggregate;
using wonderd3v.Core.FieldExAggregate;
using wonderd3v.Core.Interfaces;

namespace wonderd3v.Infrastructure.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options,
  IDomainEventDispatcher? dispatcher,
  ITenantContext? tenantContext = null) : DbContext(options)
{
  private readonly IDomainEventDispatcher? _dispatcher = dispatcher;
  private readonly int? _tenantId = tenantContext?.CurrentTenantId;

  // Legacy
  public DbSet<Contributor> Contributors => Set<Contributor>();

  // FieldEx
  public DbSet<Tenant> Tenants => Set<Tenant>();
  public DbSet<User> FieldUsers => Set<User>();
  public DbSet<PointOfSale> PointsOfSale => Set<PointOfSale>();
  public DbSet<Product> Products => Set<Product>();
  public DbSet<Survey> Surveys => Set<Survey>();
  public DbSet<SurveyQuestion> SurveyQuestions => Set<SurveyQuestion>();
  public DbSet<Visit> Visits => Set<Visit>();
  public DbSet<SurveyResponse> SurveyResponses => Set<SurveyResponse>();
  public DbSet<Goal> Goals => Set<Goal>();
  public DbSet<VisitItinerary> VisitItineraries => Set<VisitItinerary>();
  public DbSet<ItineraryTask> ItineraryTasks => Set<ItineraryTask>();
  public DbSet<VisitTask> VisitTasks => Set<VisitTask>();
  public DbSet<TaskPhoto> TaskPhotos => Set<TaskPhoto>();
  public DbSet<TaskTemplate> TaskTemplates => Set<TaskTemplate>();

  protected override void OnModelCreating(ModelBuilder modelBuilder)
  {
    base.OnModelCreating(modelBuilder);
    modelBuilder.ApplyConfigurationsFromAssembly(Assembly.GetExecutingAssembly());

    // Global query filters — _tenantId == null means no filter (seed/background services)
    modelBuilder.Entity<Visit>().HasQueryFilter(e => _tenantId == null || e.TenantId == _tenantId);
    modelBuilder.Entity<User>().HasQueryFilter(e => _tenantId == null || e.TenantId == _tenantId);
    modelBuilder.Entity<PointOfSale>().HasQueryFilter(e => _tenantId == null || e.TenantId == _tenantId);
    modelBuilder.Entity<VisitItinerary>().HasQueryFilter(e => _tenantId == null || e.TenantId == _tenantId);
    modelBuilder.Entity<Product>().HasQueryFilter(e => _tenantId == null || e.TenantId == _tenantId);
    modelBuilder.Entity<Survey>().HasQueryFilter(e => _tenantId == null || e.TenantId == _tenantId);
    modelBuilder.Entity<Goal>().HasQueryFilter(e => _tenantId == null || e.TenantId == _tenantId);
    // VisitTask and TaskPhoto filter through Visit navigation — no TenantId column, use join
    modelBuilder.Entity<VisitTask>().HasQueryFilter(e => _tenantId == null || e.Visit!.TenantId == _tenantId);
    modelBuilder.Entity<TaskPhoto>().HasQueryFilter(e => _tenantId == null || e.VisitTask!.Visit!.TenantId == _tenantId);
    // ItineraryTask filters through VisitItinerary
    modelBuilder.Entity<ItineraryTask>().HasQueryFilter(e => _tenantId == null || e.Itinerary!.TenantId == _tenantId);
    // TaskTemplate has own TenantId column
    modelBuilder.Entity<TaskTemplate>().HasQueryFilter(e => _tenantId == null || e.TenantId == _tenantId);
  }

  public override async Task<int> SaveChangesAsync(CancellationToken cancellationToken = new CancellationToken())
  {
    int result = await base.SaveChangesAsync(cancellationToken).ConfigureAwait(false);
    if (_dispatcher == null) return result;
    var entitiesWithEvents = ChangeTracker.Entries<HasDomainEventsBase>()
        .Select(e => e.Entity)
        .Where(e => e.DomainEvents.Any())
        .ToArray();
    await _dispatcher.DispatchAndClearEvents(entitiesWithEvents);
    return result;
  }

  public override int SaveChanges() => SaveChangesAsync().GetAwaiter().GetResult();
}
