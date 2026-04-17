namespace wonderd3v.Infrastructure.Data;

public static class FieldExTimeZone
{
  public const string Id = "America/Santo_Domingo";

  public static DateOnly Today() =>
    DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeBySystemTimeZoneId(DateTime.UtcNow, Id));
}
