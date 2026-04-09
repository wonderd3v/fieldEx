using wonderd3v.Core.FieldExAggregate;

namespace wonderd3v.Infrastructure.Data.Config;

public class TenantConfiguration : IEntityTypeConfiguration<Tenant>
{
  public void Configure(EntityTypeBuilder<Tenant> builder)
  {
    builder.Property(t => t.Name).HasMaxLength(200).IsRequired();
    builder.Property(t => t.Slug).HasMaxLength(100).IsRequired();
    builder.HasIndex(t => t.Slug).IsUnique();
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
