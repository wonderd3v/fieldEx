using wonderd3v.Core.ContributorAggregate;
using wonderd3v.Core.FieldExAggregate;

namespace wonderd3v.Infrastructure.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options,
  IDomainEventDispatcher? dispatcher) : DbContext(options)
{
  private readonly IDomainEventDispatcher? _dispatcher = dispatcher;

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

  protected override void OnModelCreating(ModelBuilder modelBuilder)
  {
    base.OnModelCreating(modelBuilder);
    modelBuilder.ApplyConfigurationsFromAssembly(Assembly.GetExecutingAssembly());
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
