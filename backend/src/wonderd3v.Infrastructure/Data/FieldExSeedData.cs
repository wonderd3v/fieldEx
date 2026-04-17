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
      new() { Id = 1, TenantId = 4, Name = "La Sirena Plaza Central", Code = "PDV-001", Address = "Av. 27 de Febrero, Santo Domingo", City = "Santo Domingo", Channel = "Supermarket", Profile = "A", Latitude = 18.4861, Longitude = -69.9312, Status = PdvStatus.Active, AssignedUserId = 3, LastVisitAt = DateTimeOffset.UtcNow.AddDays(-1) },
      new() { Id = 2, TenantId = 4, Name = "Jumbo Acropolis", Code = "PDV-002", Address = "Av. Winston Churchill, Santo Domingo", City = "Santo Domingo", Channel = "Supermarket", Profile = "A", Latitude = 18.4762, Longitude = -69.9428, Status = PdvStatus.Active, AssignedUserId = 3, LastVisitAt = DateTimeOffset.UtcNow.AddDays(-2) },
      new() { Id = 3, TenantId = 4, Name = "Nacional Bella Vista", Code = "PDV-003", Address = "Av. Sarasota, Bella Vista", City = "Santo Domingo", Channel = "Supermarket", Profile = "B", Latitude = 18.4701, Longitude = -69.9391, Status = PdvStatus.Active, AssignedUserId = 4 },
      new() { Id = 4, TenantId = 4, Name = "Farmacia Carol Los Cacicazgos", Code = "PDV-004", Address = "Urb. Los Cacicazgos, Santo Domingo", City = "Santo Domingo", Channel = "Pharmacy", Profile = "B", Latitude = 18.4820, Longitude = -69.9156, Status = PdvStatus.Active, AssignedUserId = 5, LastVisitAt = DateTimeOffset.UtcNow.AddDays(-3) },
      new() { Id = 5, TenantId = 4, Name = "Supermercado Bravo Piantini", Code = "PDV-005", Address = "Calle Gustavo Mejía Ricart, Piantini", City = "Santo Domingo", Channel = "Supermarket", Profile = "A", Latitude = 18.4774, Longitude = -69.9360, Status = PdvStatus.Active, AssignedUserId = 5, LastVisitAt = DateTimeOffset.UtcNow.AddHours(-4) },
      new() { Id = 6, TenantId = 4, Name = "Pola Los Jardines", Code = "PDV-006", Address = "Av. Máximo Gómez, Los Jardines", City = "Santo Domingo", Channel = "Minimarket", Profile = "C", Latitude = 18.4834, Longitude = -69.9243, Status = PdvStatus.Active, AssignedUserId = 6 },
      new() { Id = 7, TenantId = 4, Name = "Tienda Don José Santiago", Code = "PDV-007", Address = "Calle del Sol, Santiago", City = "Santiago", Channel = "Traditional", Profile = "C", Latitude = 19.4508, Longitude = -70.6978, Status = PdvStatus.Active, AssignedUserId = 7 },
      new() { Id = 8, TenantId = 4, Name = "Supermercado El Rey Santiago", Code = "PDV-008", Address = "Av. Juan Pablo Duarte, Santiago", City = "Santiago", Channel = "Supermarket", Profile = "B", Latitude = 19.4623, Longitude = -70.7043, Status = PdvStatus.Active, AssignedUserId = 7, LastVisitAt = DateTimeOffset.UtcNow.AddDays(-1) },
      new() { Id = 9, TenantId = 4, Name = "Farmacia Los Hidalgos", Code = "PDV-009", Address = "Calle Hispanoamericana, Los Hidalgos", City = "Santo Domingo", Channel = "Pharmacy", Profile = "B", Latitude = 18.4712, Longitude = -69.9556, Status = PdvStatus.Active, AssignedUserId = 3 },
      new() { Id = 10, TenantId = 4, Name = "Sirena Las Américas", Code = "PDV-010", Address = "Av. Las Américas Km 14, Santo Domingo Este", City = "Santo Domingo Este", Channel = "Supermarket", Profile = "A", Latitude = 18.4593, Longitude = -69.8512, Status = PdvStatus.Active, AssignedUserId = 4 },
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

    // ── Surveys ────────────────────────────────────────────────────────────────
    var survey1 = new Survey { Id = 1, TenantId = 4, Name = "Visita Regular PDV", Description = "Formulario estándar de visita a punto de venta", IsActive = true, RequiresPhoto = true };
    survey1.AddQuestion(new SurveyQuestion { Id = 1, SurveyId = 1, Text = "¿El producto está disponible en percha?", Type = QuestionType.YesNo, IsRequired = true, Order = 1 });
    survey1.AddQuestion(new SurveyQuestion { Id = 2, SurveyId = 1, Text = "¿Cuántas unidades hay en percha?", Type = QuestionType.Number, IsRequired = true, Order = 2 });
    survey1.AddQuestion(new SurveyQuestion { Id = 3, SurveyId = 1, Text = "¿El precio marcado es correcto?", Type = QuestionType.YesNo, IsRequired = true, Order = 3 });
    survey1.AddQuestion(new SurveyQuestion { Id = 4, SurveyId = 1, Text = "Precio observado en tienda", Type = QuestionType.Price, IsRequired = false, Order = 4 });
    survey1.AddQuestion(new SurveyQuestion { Id = 5, SurveyId = 1, Text = "¿Hay material POP en el punto de venta?", Type = QuestionType.YesNo, IsRequired = true, Order = 5 });
    survey1.AddQuestion(new SurveyQuestion { Id = 6, SurveyId = 1, Text = "Foto de la percha", Type = QuestionType.Photo, IsRequired = true, Order = 6 });
    survey1.AddQuestion(new SurveyQuestion { Id = 7, SurveyId = 1, Text = "Observaciones", Type = QuestionType.Text, IsRequired = false, Order = 7 });

    var survey2 = new Survey { Id = 2, TenantId = 4, Name = "Auditoría Tienda Perfecta", Description = "Evaluación completa de ejecución en PDV", IsActive = true, RequiresPhoto = true };
    survey2.AddQuestion(new SurveyQuestion { Id = 8, SurveyId = 2, Text = "¿El producto está en posición correcta del planograma?", Type = QuestionType.YesNo, IsRequired = true, Order = 1 });
    survey2.AddQuestion(new SurveyQuestion { Id = 9, SurveyId = 2, Text = "% de frentes en percha vs meta", Type = QuestionType.Number, IsRequired = true, Order = 2 });
    survey2.AddQuestion(new SurveyQuestion { Id = 10, SurveyId = 2, Text = "¿Hay ruptura de stock?", Type = QuestionType.YesNo, IsRequired = true, Order = 3 });
    survey2.AddQuestion(new SurveyQuestion { Id = 11, SurveyId = 2, Text = "Nivel de cumplimiento general", Type = QuestionType.Rating, IsRequired = true, Order = 4 });
    survey2.AddQuestion(new SurveyQuestion { Id = 12, SurveyId = 2, Text = "Foto evidencia", Type = QuestionType.Photo, IsRequired = true, Order = 5 });

    await db.Surveys.AddRangeAsync(survey1, survey2);

    // ── Visits ─────────────────────────────────────────────────────────────────
    var today = DateOnly.FromDateTime(DateTime.Today);
    var visits = new List<Visit>
    {
      new() { Id = 1, TenantId = 4, UserId = 3, PointOfSaleId = 1, SurveyId = 1, PlannedDate = today, Status = VisitStatus.Completed, CheckInAt = DateTimeOffset.UtcNow.AddHours(-3), CheckOutAt = DateTimeOffset.UtcNow.AddHours(-2), PerfectStoreScore = 85 },
      new() { Id = 2, TenantId = 4, UserId = 3, PointOfSaleId = 2, SurveyId = 1, PlannedDate = today, Status = VisitStatus.Completed, CheckInAt = DateTimeOffset.UtcNow.AddHours(-1), CheckOutAt = DateTimeOffset.UtcNow.AddMinutes(-30), PerfectStoreScore = 72 },
      new() { Id = 3, TenantId = 4, UserId = 5, PointOfSaleId = 5, SurveyId = 2, PlannedDate = today, Status = VisitStatus.InProgress, CheckInAt = DateTimeOffset.UtcNow.AddMinutes(-45) },
      new() { Id = 4, TenantId = 4, UserId = 4, PointOfSaleId = 3, SurveyId = 1, PlannedDate = today, Status = VisitStatus.Scheduled },
      new() { Id = 5, TenantId = 4, UserId = 4, PointOfSaleId = 10, SurveyId = 1, PlannedDate = today, Status = VisitStatus.Scheduled },
      new() { Id = 6, TenantId = 4, UserId = 6, PointOfSaleId = 6, SurveyId = 1, PlannedDate = today, Status = VisitStatus.Missed, JustificationReason = "PDV cerrado" },
      new() { Id = 7, TenantId = 4, UserId = 7, PointOfSaleId = 7, SurveyId = 1, PlannedDate = today, Status = VisitStatus.Scheduled },
      new() { Id = 8, TenantId = 4, UserId = 7, PointOfSaleId = 8, SurveyId = 1, PlannedDate = today, Status = VisitStatus.Completed, CheckInAt = DateTimeOffset.UtcNow.AddHours(-2), CheckOutAt = DateTimeOffset.UtcNow.AddHours(-1), PerfectStoreScore = 90 },
      // Yesterday visits
      new() { Id = 9, TenantId = 4, UserId = 3, PointOfSaleId = 4, SurveyId = 1, PlannedDate = today.AddDays(-1), Status = VisitStatus.Completed, CheckInAt = DateTimeOffset.UtcNow.AddDays(-1).AddHours(-4), CheckOutAt = DateTimeOffset.UtcNow.AddDays(-1).AddHours(-3), PerfectStoreScore = 78 },
      new() { Id = 10, TenantId = 4, UserId = 5, PointOfSaleId = 9, SurveyId = 1, PlannedDate = today.AddDays(-1), Status = VisitStatus.Completed, CheckInAt = DateTimeOffset.UtcNow.AddDays(-1).AddHours(-2), CheckOutAt = DateTimeOffset.UtcNow.AddDays(-1).AddHours(-1), PerfectStoreScore = 65 },
    };
    await db.Visits.AddRangeAsync(visits);

    // ── Goals ──────────────────────────────────────────────────────────────────
    var goals = new List<Goal>
    {
      new() { Id = 1, TenantId = 4, Name = "Cobertura de Visitas Mensual", Type = GoalType.VisitCoverage, Period = GoalPeriod.Monthly, TargetValue = 100, CurrentValue = 68, StartDate = new DateOnly(today.Year, today.Month, 1), EndDate = new DateOnly(today.Year, today.Month, DateTime.DaysInMonth(today.Year, today.Month)), IsActive = true },
      new() { Id = 2, TenantId = 4, Name = "Tienda Perfecta Score", Type = GoalType.PerfectStore, Period = GoalPeriod.Monthly, TargetValue = 90, CurrentValue = 78, StartDate = new DateOnly(today.Year, today.Month, 1), EndDate = new DateOnly(today.Year, today.Month, DateTime.DaysInMonth(today.Year, today.Month)), IsActive = true },
      new() { Id = 3, TenantId = 4, Name = "Presencia de Producto", Type = GoalType.ProductPresence, Period = GoalPeriod.Monthly, TargetValue = 95, CurrentValue = 82, StartDate = new DateOnly(today.Year, today.Month, 1), EndDate = new DateOnly(today.Year, today.Month, DateTime.DaysInMonth(today.Year, today.Month)), IsActive = true },
    };
    await db.Goals.AddRangeAsync(goals);

    // ── Itineraries ────────────────────────────────────────────────────────────
    var itineraries = new List<VisitItinerary>
    {
      new() { Id = 1, TenantId = 4, UserId = 3, PointOfSaleId = 1, SurveyId = 1, Name = "Ana - La Sirena (Lun/Mié/Vie)", DaysOfWeekMask = DayMask.Mon | DayMask.Wed | DayMask.Fri, TimeOfDay = new TimeOnly(9, 0), StartDate = today, IsActive = true },
      new() { Id = 2, TenantId = 4, UserId = 3, PointOfSaleId = 2, SurveyId = 1, Name = "Ana - Jumbo Acropolis (Mar/Jue)", DaysOfWeekMask = DayMask.Tue | DayMask.Thu, TimeOfDay = new TimeOnly(11, 0), StartDate = today, IsActive = true },
      new() { Id = 3, TenantId = 4, UserId = 4, PointOfSaleId = 3, SurveyId = 1, Name = "Luis - Nacional Bella Vista (Lun/Jue)", DaysOfWeekMask = DayMask.Mon | DayMask.Thu, TimeOfDay = new TimeOnly(10, 0), StartDate = today, IsActive = true },
      new() { Id = 4, TenantId = 4, UserId = 5, PointOfSaleId = 5, SurveyId = 2, Name = "María - Bravo Piantini (Lun-Vie)", DaysOfWeekMask = DayMask.Weekdays, TimeOfDay = new TimeOnly(8, 30), StartDate = today, IsActive = true },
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
    await db.Database.ExecuteSqlRawAsync("SELECT setval(pg_get_serial_sequence('\"Surveys\"', 'Id'), COALESCE(MAX(\"Id\"), 1)) FROM \"Surveys\"");
    await db.Database.ExecuteSqlRawAsync("SELECT setval(pg_get_serial_sequence('\"SurveyQuestions\"', 'Id'), COALESCE(MAX(\"Id\"), 1)) FROM \"SurveyQuestions\"");
    await db.Database.ExecuteSqlRawAsync("SELECT setval(pg_get_serial_sequence('\"Visits\"', 'Id'), COALESCE(MAX(\"Id\"), 1)) FROM \"Visits\"");
    await db.Database.ExecuteSqlRawAsync("SELECT setval(pg_get_serial_sequence('\"Goals\"', 'Id'), COALESCE(MAX(\"Id\"), 1)) FROM \"Goals\"");
    await db.Database.ExecuteSqlRawAsync("SELECT setval(pg_get_serial_sequence('\"VisitItineraries\"', 'Id'), COALESCE(MAX(\"Id\"), 1)) FROM \"VisitItineraries\"");
    await db.Database.ExecuteSqlRawAsync("SELECT setval(pg_get_serial_sequence('\"ItineraryTasks\"', 'Id'), COALESCE(MAX(\"Id\"), 1)) FROM \"ItineraryTasks\"");
  }
}
