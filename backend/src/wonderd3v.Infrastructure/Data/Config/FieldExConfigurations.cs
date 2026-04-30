using wonderd3v.Core.FieldExAggregate;

namespace wonderd3v.Infrastructure.Data.Config;

public class TenantConfiguration : IEntityTypeConfiguration<Tenant>
{
  public void Configure(EntityTypeBuilder<Tenant> builder)
  {
    builder.Property(t => t.Name).HasMaxLength(200).IsRequired();
    builder.Property(t => t.Slug).HasMaxLength(100).IsRequired();
    builder.HasIndex(t => t.Slug).IsUnique();
    builder.OwnsOne(t => t.Settings, s => s.ToJson());
  }
}

public class UserConfiguration : IEntityTypeConfiguration<User>
{
  public void Configure(EntityTypeBuilder<User> builder)
  {
    builder.Property(u => u.Name).HasMaxLength(200).IsRequired();
    builder.Property(u => u.Email).HasMaxLength(200).IsRequired();
    builder.Property(u => u.Username).HasMaxLength(100).IsRequired();
    builder.Property(u => u.PasswordHash).HasMaxLength(500).IsRequired();
    builder.HasIndex(u => new { u.TenantId, u.Username }).IsUnique();
  }
}

public class PointOfSaleConfiguration : IEntityTypeConfiguration<PointOfSale>
{
  public void Configure(EntityTypeBuilder<PointOfSale> builder)
  {
    builder.Property(p => p.Name).HasMaxLength(300).IsRequired();
    builder.Property(p => p.Code).HasMaxLength(100).IsRequired();
    builder.HasIndex(p => new { p.TenantId, p.Code }).IsUnique();
  }
}

public class ProductConfiguration : IEntityTypeConfiguration<Product>
{
  public void Configure(EntityTypeBuilder<Product> builder)
  {
    builder.Property(p => p.Name).HasMaxLength(300).IsRequired();
    builder.Property(p => p.Code).HasMaxLength(100).IsRequired();
    builder.Property(p => p.SuggestedPrice).HasColumnType("decimal(18,2)");
  }
}

public class SurveyConfiguration : IEntityTypeConfiguration<Survey>
{
  public void Configure(EntityTypeBuilder<Survey> builder)
  {
    builder.Property(s => s.Name).HasMaxLength(300).IsRequired();
    builder.HasMany(s => s.Questions)
           .WithOne(q => q.Survey)
           .HasForeignKey(q => q.SurveyId)
           .OnDelete(DeleteBehavior.Cascade);
  }
}

public class VisitConfiguration : IEntityTypeConfiguration<Visit>
{
  public void Configure(EntityTypeBuilder<Visit> builder)
  {
    builder.HasMany(v => v.Responses)
           .WithOne()
           .HasForeignKey(r => r.VisitId)
           .OnDelete(DeleteBehavior.Cascade);
    builder.HasOne(v => v.Itinerary)
           .WithMany()
           .HasForeignKey(v => v.ItineraryId)
           .OnDelete(DeleteBehavior.Restrict);
    builder.HasIndex(v => new { v.TenantId, v.UserId, v.PointOfSaleId, v.PlannedDate });
  }
}

public class GoalConfiguration : IEntityTypeConfiguration<Goal>
{
  public void Configure(EntityTypeBuilder<Goal> builder)
  {
    builder.Property(g => g.Name).HasMaxLength(200).IsRequired();
    builder.Property(g => g.TargetValue).HasColumnType("decimal(18,2)");
    builder.Property(g => g.CurrentValue).HasColumnType("decimal(18,2)");
  }
}

public class VisitItineraryConfiguration : IEntityTypeConfiguration<VisitItinerary>
{
  public void Configure(EntityTypeBuilder<VisitItinerary> builder)
  {
    builder.Property(i => i.Name).HasMaxLength(300).IsRequired();
    builder.HasOne(i => i.User).WithMany().HasForeignKey(i => i.UserId).OnDelete(DeleteBehavior.Restrict);
    builder.HasOne(i => i.PointOfSale).WithMany().HasForeignKey(i => i.PointOfSaleId).OnDelete(DeleteBehavior.Restrict);
    builder.HasOne(i => i.Survey).WithMany().HasForeignKey(i => i.SurveyId).OnDelete(DeleteBehavior.Restrict);
    builder.HasIndex(i => new { i.TenantId, i.UserId, i.IsActive });
  }
}

public class ItineraryTaskConfiguration : IEntityTypeConfiguration<ItineraryTask>
{
  public void Configure(EntityTypeBuilder<ItineraryTask> builder)
  {
    builder.ToTable("ItineraryTasks");
    builder.Property(t => t.Title).HasMaxLength(200).IsRequired();
    builder.Property(t => t.Description).HasMaxLength(500);
    builder.Property(t => t.NumericUnit).HasMaxLength(50);
    builder.HasOne(t => t.Itinerary)
           .WithMany(i => i.Tasks)
           .HasForeignKey(t => t.ItineraryId)
           .OnDelete(DeleteBehavior.Cascade);
    builder.HasIndex(t => t.ItineraryId);
  }
}

public class VisitTaskConfiguration : IEntityTypeConfiguration<VisitTask>
{
  public void Configure(EntityTypeBuilder<VisitTask> builder)
  {
    builder.ToTable("VisitTasks");
    builder.Property(t => t.Title).HasMaxLength(200).IsRequired();
    builder.Property(t => t.Description).HasMaxLength(500);
    builder.Property(t => t.NumericUnit).HasMaxLength(50);
    builder.Property(t => t.CompletedTextValue).HasMaxLength(2000);
    builder.Property(t => t.ReviewComment).HasMaxLength(500);
    builder.Property(t => t.CompletedNumericValue).HasColumnType("decimal(18,2)");
    builder.HasOne(t => t.Visit)
           .WithMany(v => v.Tasks)
           .HasForeignKey(t => t.VisitId)
           .OnDelete(DeleteBehavior.Cascade);
    builder.HasOne(t => t.SourceTask)
           .WithMany()
           .HasForeignKey(t => t.SourceTaskId)
           .OnDelete(DeleteBehavior.SetNull);
    builder.HasOne(t => t.ReviewedBy)
           .WithMany()
           .HasForeignKey(t => t.ReviewedById)
           .OnDelete(DeleteBehavior.SetNull);
    builder.HasIndex(t => t.VisitId);
    builder.HasIndex(t => t.Status);
  }
}

public class TaskTemplateConfiguration : IEntityTypeConfiguration<TaskTemplate>
{
  public void Configure(EntityTypeBuilder<TaskTemplate> builder)
  {
    builder.ToTable("TaskTemplates");
    builder.Property(t => t.Title).HasMaxLength(200).IsRequired();
    builder.Property(t => t.Description).HasMaxLength(500);
    builder.Property(t => t.NumericUnit).HasMaxLength(50);
    builder.HasIndex(t => new { t.TenantId, t.IsActive });
  }
}

public class TaskPhotoConfiguration : IEntityTypeConfiguration<TaskPhoto>
{
  public void Configure(EntityTypeBuilder<TaskPhoto> builder)
  {
    builder.ToTable("TaskPhotos");
    builder.Property(p => p.FilePath).HasMaxLength(500).IsRequired();
    builder.Property(p => p.ThumbnailPath).HasMaxLength(500);
    builder.HasOne(p => p.VisitTask)
           .WithMany(t => t.Photos)
           .HasForeignKey(p => p.VisitTaskId)
           .OnDelete(DeleteBehavior.Cascade);
    builder.HasOne(p => p.UploadedBy)
           .WithMany()
           .HasForeignKey(p => p.UploadedById)
           .OnDelete(DeleteBehavior.Restrict);
    builder.HasIndex(p => p.VisitTaskId);
  }
}

