using wonderd3v.Core.FieldExAggregate;

namespace wonderd3v.Infrastructure.Data;

public static class FieldExSeedData
{
  public static async Task SeedAsync(AppDbContext db)
  {
    if (await db.Tenants.AnyAsync()) return;

    // ── Tenants ────────────────────────────────────────────────────────────────
    var tenants = new List<Tenant>
    {
      new() { Id = 1, Name = "Bepensa Dominicana", Slug = "bepensa", IsActive = true },
      new() { Id = 2, Name = "Helados Bon", Slug = "helados-bon", IsActive = true },
      new() { Id = 3, Name = "Red Bull RD", Slug = "redbull", IsActive = true },
      new() { Id = 4, Name = "Demo Company", Slug = "demo", IsActive = true },
    };
    await db.Tenants.AddRangeAsync(tenants);

    // ── Users ──────────────────────────────────────────────────────────────────
    var passwordHash = BCrypt.Net.BCrypt.HashPassword("123456");
    var users = new List<User>
    {
      // Demo tenant - Directors / Supervisors / Promoters
      new() { Id = 1, TenantId = 4, Name = "Admin Demo", Username = "admin", Email = "admin@demo.com", PasswordHash = passwordHash, Role = UserRole.Director, Status = UserStatus.Active },
      new() { Id = 2, TenantId = 4, Name = "Carlos Martínez", Username = "carlos.martinez", Email = "carlos@demo.com", PasswordHash = passwordHash, Role = UserRole.Supervisor, Status = UserStatus.Active, Phone = "+1 809-555-0101" },
      new() { Id = 3, TenantId = 4, Name = "Ana Rodríguez", Username = "ana.rodriguez", Email = "ana@demo.com", PasswordHash = passwordHash, Role = UserRole.Promoter, Status = UserStatus.Active, SupervisorId = 2, Phone = "+1 809-555-0102", IsOnline = true },
      new() { Id = 4, TenantId = 4, Name = "Luis García", Username = "luis.garcia", Email = "luis@demo.com", PasswordHash = passwordHash, Role = UserRole.Promoter, Status = UserStatus.Active, SupervisorId = 2, Phone = "+1 809-555-0103", IsOnline = false },
      new() { Id = 5, TenantId = 4, Name = "María Santos", Username = "maria.santos", Email = "maria@demo.com", PasswordHash = passwordHash, Role = UserRole.Promoter, Status = UserStatus.Active, SupervisorId = 2, Phone = "+1 809-555-0104", IsOnline = true },
      new() { Id = 6, TenantId = 4, Name = "Pedro Pérez", Username = "pedro.perez", Email = "pedro@demo.com", PasswordHash = passwordHash, Role = UserRole.Promoter, Status = UserStatus.Active, SupervisorId = 2, Phone = "+1 809-555-0105", IsOnline = false },
      new() { Id = 7, TenantId = 4, Name = "Sofia Díaz", Username = "sofia.diaz", Email = "sofia@demo.com", PasswordHash = passwordHash, Role = UserRole.Promoter, Status = UserStatus.Active, SupervisorId = 2, Phone = "+1 809-555-0106", IsOnline = true },
      // Bepensa
      new() { Id = 8, TenantId = 1, Name = "Dany Mejía", Username = "dany.mejia", Email = "dany@bepensa.com", PasswordHash = passwordHash, Role = UserRole.Director },
    };
    await db.FieldUsers.AddRangeAsync(users);

    // ── Points of Sale ─────────────────────────────────────────────────────────
    var pdvs = new List<PointOfSale>
    {
      new() { Id = 1, TenantId = 4, Name = "La Sirena Plaza Central", Code = "PDV-001", Address = "Av. 27 de Febrero, Santo Domingo", City = "Santo Domingo", Channel = "Supermarket", Profile = "A", Latitude = 18.4861, Longitude = -69.9312, Status = PdvStatus.Active, LastVisitAt = DateTimeOffset.UtcNow.AddDays(-1) },
      new() { Id = 2, TenantId = 4, Name = "Jumbo Acropolis", Code = "PDV-002", Address = "Av. Winston Churchill, Santo Domingo", City = "Santo Domingo", Channel = "Supermarket", Profile = "A", Latitude = 18.4762, Longitude = -69.9428, Status = PdvStatus.Active, LastVisitAt = DateTimeOffset.UtcNow.AddDays(-2) },
      new() { Id = 3, TenantId = 4, Name = "Nacional Bella Vista", Code = "PDV-003", Address = "Av. Sarasota, Bella Vista", City = "Santo Domingo", Channel = "Supermarket", Profile = "B", Latitude = 18.4701, Longitude = -69.9391, Status = PdvStatus.Active },
      new() { Id = 4, TenantId = 4, Name = "Farmacia Carol Los Cacicazgos", Code = "PDV-004", Address = "Urb. Los Cacicazgos, Santo Domingo", City = "Santo Domingo", Channel = "Pharmacy", Profile = "B", Latitude = 18.4820, Longitude = -69.9156, Status = PdvStatus.Active, LastVisitAt = DateTimeOffset.UtcNow.AddDays(-3) },
      new() { Id = 5, TenantId = 4, Name = "Supermercado Bravo Piantini", Code = "PDV-005", Address = "Calle Gustavo Mejía Ricart, Piantini", City = "Santo Domingo", Channel = "Supermarket", Profile = "A", Latitude = 18.4774, Longitude = -69.9360, Status = PdvStatus.Active, LastVisitAt = DateTimeOffset.UtcNow.AddHours(-4) },
      new() { Id = 6, TenantId = 4, Name = "Pola Los Jardines", Code = "PDV-006", Address = "Av. Máximo Gómez, Los Jardines", City = "Santo Domingo", Channel = "Minimarket", Profile = "C", Latitude = 18.4834, Longitude = -69.9243, Status = PdvStatus.Active },
      new() { Id = 7, TenantId = 4, Name = "Tienda Don José Santiago", Code = "PDV-007", Address = "Calle del Sol, Santiago", City = "Santiago", Channel = "Traditional", Profile = "C", Latitude = 19.4508, Longitude = -70.6978, Status = PdvStatus.Active },
      new() { Id = 8, TenantId = 4, Name = "Supermercado El Rey Santiago", Code = "PDV-008", Address = "Av. Juan Pablo Duarte, Santiago", City = "Santiago", Channel = "Supermarket", Profile = "B", Latitude = 19.4623, Longitude = -70.7043, Status = PdvStatus.Active, LastVisitAt = DateTimeOffset.UtcNow.AddDays(-1) },
      new() { Id = 9, TenantId = 4, Name = "Farmacia Los Hidalgos", Code = "PDV-009", Address = "Calle Hispanoamericana, Los Hidalgos", City = "Santo Domingo", Channel = "Pharmacy", Profile = "B", Latitude = 18.4712, Longitude = -69.9556, Status = PdvStatus.Active },
      new() { Id = 10, TenantId = 4, Name = "Sirena Las Américas", Code = "PDV-010", Address = "Av. Las Américas Km 14, Santo Domingo Este", City = "Santo Domingo Este", Channel = "Supermarket", Profile = "A", Latitude = 18.4593, Longitude = -69.8512, Status = PdvStatus.Active },
    };
    await db.PointsOfSale.AddRangeAsync(pdvs);

    // ── Products ───────────────────────────────────────────────────────────────
    var products = new List<Product>
    {
      new() { Id = 1, TenantId = 4, Name = "Agua Cristal 500ml", Code = "P-001", Category = "Bebidas", Brand = "Cristal", SuggestedPrice = 35, IsActive = true },
      new() { Id = 2, TenantId = 4, Name = "Agua Cristal 1L", Code = "P-002", Category = "Bebidas", Brand = "Cristal", SuggestedPrice = 55, IsActive = true },
      new() { Id = 3, TenantId = 4, Name = "Pepsi 355ml", Code = "P-003", Category = "Bebidas", Brand = "Pepsi", SuggestedPrice = 45, IsActive = true },
      new() { Id = 4, TenantId = 4, Name = "Pepsi 2L", Code = "P-004", Category = "Bebidas", Brand = "Pepsi", SuggestedPrice = 95, IsActive = true },
      new() { Id = 5, TenantId = 4, Name = "Red Bull 250ml", Code = "P-005", Category = "Energizantes", Brand = "Red Bull", SuggestedPrice = 180, IsActive = true },
      new() { Id = 6, TenantId = 4, Name = "Helado Bon Vainilla 1L", Code = "P-006", Category = "Helados", Brand = "Bon", SuggestedPrice = 260, IsActive = true },
      new() { Id = 7, TenantId = 4, Name = "Helado Bon Chocolate 500ml", Code = "P-007", Category = "Helados", Brand = "Bon", SuggestedPrice = 165, IsActive = true },
      new() { Id = 8, TenantId = 4, Name = "Aceite Mazola 1L", Code = "P-008", Category = "Aceites", Brand = "Mazola", SuggestedPrice = 280, IsActive = true },
      new() { Id = 9, TenantId = 4, Name = "Jabón Palmolive 100g", Code = "P-009", Category = "Higiene", Brand = "Palmolive", SuggestedPrice = 65, IsActive = true },
      new() { Id = 10, TenantId = 4, Name = "Leche Parmalat 1L", Code = "P-010", Category = "Lácteos", Brand = "Parmalat", SuggestedPrice = 120, IsActive = true },
    };
    await db.Products.AddRangeAsync(products);

    // ── Visits ─────────────────────────────────────────────────────────────────
    var today = DateOnly.FromDateTime(DateTime.Today);
    var visits = new List<Visit>
    {
      new() { Id = 1, TenantId = 4, UserId = 3, PointOfSaleId = 1, PlannedDate = today, Status = VisitStatus.Completed, CheckInAt = DateTimeOffset.UtcNow.AddHours(-3), CheckOutAt = DateTimeOffset.UtcNow.AddHours(-2), PerfectStoreScore = 85 },
      new() { Id = 2, TenantId = 4, UserId = 3, PointOfSaleId = 2, PlannedDate = today, Status = VisitStatus.Completed, CheckInAt = DateTimeOffset.UtcNow.AddHours(-1), CheckOutAt = DateTimeOffset.UtcNow.AddMinutes(-30), PerfectStoreScore = 72 },
      new() { Id = 3, TenantId = 4, UserId = 5, PointOfSaleId = 5, PlannedDate = today, Status = VisitStatus.InProgress, CheckInAt = DateTimeOffset.UtcNow.AddMinutes(-45) },
      new() { Id = 4, TenantId = 4, UserId = 4, PointOfSaleId = 3, PlannedDate = today, Status = VisitStatus.Scheduled },
      new() { Id = 5, TenantId = 4, UserId = 4, PointOfSaleId = 10, PlannedDate = today, Status = VisitStatus.Scheduled },
      new() { Id = 6, TenantId = 4, UserId = 6, PointOfSaleId = 6, PlannedDate = today, Status = VisitStatus.Missed, JustificationReason = "PDV cerrado" },
      new() { Id = 7, TenantId = 4, UserId = 7, PointOfSaleId = 7, PlannedDate = today, Status = VisitStatus.Scheduled },
      new() { Id = 8, TenantId = 4, UserId = 7, PointOfSaleId = 8, PlannedDate = today, Status = VisitStatus.Completed, CheckInAt = DateTimeOffset.UtcNow.AddHours(-2), CheckOutAt = DateTimeOffset.UtcNow.AddHours(-1), PerfectStoreScore = 90 },
      // Yesterday visits
      new() { Id = 9, TenantId = 4, UserId = 3, PointOfSaleId = 4, PlannedDate = today.AddDays(-1), Status = VisitStatus.Completed, CheckInAt = DateTimeOffset.UtcNow.AddDays(-1).AddHours(-4), CheckOutAt = DateTimeOffset.UtcNow.AddDays(-1).AddHours(-3), PerfectStoreScore = 78 },
      new() { Id = 10, TenantId = 4, UserId = 5, PointOfSaleId = 9, PlannedDate = today.AddDays(-1), Status = VisitStatus.Completed, CheckInAt = DateTimeOffset.UtcNow.AddDays(-1).AddHours(-2), CheckOutAt = DateTimeOffset.UtcNow.AddDays(-1).AddHours(-1), PerfectStoreScore = 65 },
    };
    await db.Visits.AddRangeAsync(visits);

    // ── Itineraries ────────────────────────────────────────────────────────────
    var itineraries = new List<VisitItinerary>
    {
      new() { Id = 1, TenantId = 4, UserId = 3, PointOfSaleId = 1, Name = "Ana - La Sirena (Lun/Mié/Vie)", DaysOfWeekMask = DayMask.Mon | DayMask.Wed | DayMask.Fri, TimeOfDay = new TimeOnly(9, 0), StartDate = today, IsActive = true },
      new() { Id = 2, TenantId = 4, UserId = 3, PointOfSaleId = 2, Name = "Ana - Jumbo Acropolis (Mar/Jue)", DaysOfWeekMask = DayMask.Tue | DayMask.Thu, TimeOfDay = new TimeOnly(11, 0), StartDate = today, IsActive = true },
      new() { Id = 3, TenantId = 4, UserId = 4, PointOfSaleId = 3, Name = "Luis - Nacional Bella Vista (Lun/Jue)", DaysOfWeekMask = DayMask.Mon | DayMask.Thu, TimeOfDay = new TimeOnly(10, 0), StartDate = today, IsActive = true },
      new() { Id = 4, TenantId = 4, UserId = 5, PointOfSaleId = 5, Name = "María - Bravo Piantini (Lun-Vie)", DaysOfWeekMask = DayMask.Weekdays, TimeOfDay = new TimeOnly(8, 30), StartDate = today, IsActive = true },
    };
    await db.VisitItineraries.AddRangeAsync(itineraries);

    // ── Itinerary Tasks ────────────────────────────────────────────────────────
    var itineraryTasks = new List<ItineraryTask>
    {
      new() { Id = 1, ItineraryId = 1, Order = 1, Type = VisitTaskType.Photo,     Title = "Foto del planograma",           IsRequired = true, MinPhotos = 2 },
      new() { Id = 2, ItineraryId = 1, Order = 2, Type = VisitTaskType.Checklist, Title = "Verificar precios actualizados", IsRequired = true },
      new() { Id = 3, ItineraryId = 1, Order = 3, Type = VisitTaskType.Numeric,   Title = "Conteo de facings",              IsRequired = true, NumericUnit = "unidades" },
    };
    await db.ItineraryTasks.AddRangeAsync(itineraryTasks);

    await db.SaveChangesAsync();

    // Reset PostgreSQL identity sequences so new inserts don't conflict with seeded IDs.
    await db.Database.ExecuteSqlRawAsync("SELECT setval(pg_get_serial_sequence('\"Tenants\"', 'Id'), COALESCE(MAX(\"Id\"), 1)) FROM \"Tenants\"");
    await db.Database.ExecuteSqlRawAsync("SELECT setval(pg_get_serial_sequence('\"FieldUsers\"', 'Id'), COALESCE(MAX(\"Id\"), 1)) FROM \"FieldUsers\"");
    await db.Database.ExecuteSqlRawAsync("SELECT setval(pg_get_serial_sequence('\"PointsOfSale\"', 'Id'), COALESCE(MAX(\"Id\"), 1)) FROM \"PointsOfSale\"");
    await db.Database.ExecuteSqlRawAsync("SELECT setval(pg_get_serial_sequence('\"Products\"', 'Id'), COALESCE(MAX(\"Id\"), 1)) FROM \"Products\"");
    await db.Database.ExecuteSqlRawAsync("SELECT setval(pg_get_serial_sequence('\"Visits\"', 'Id'), COALESCE(MAX(\"Id\"), 1)) FROM \"Visits\"");
    await db.Database.ExecuteSqlRawAsync("SELECT setval(pg_get_serial_sequence('\"VisitItineraries\"', 'Id'), COALESCE(MAX(\"Id\"), 1)) FROM \"VisitItineraries\"");
    await db.Database.ExecuteSqlRawAsync("SELECT setval(pg_get_serial_sequence('\"ItineraryTasks\"', 'Id'), COALESCE(MAX(\"Id\"), 1)) FROM \"ItineraryTasks\"");
  }
}
