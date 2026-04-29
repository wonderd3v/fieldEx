using wonderd3v.Core.FieldExAggregate;

namespace wonderd3v.UnitTests.FieldEx;

public class GeoUtilsTests
{
  [Fact]
  public void SamePoint_ReturnsZero()
  {
    var dist = GeoUtils.HaversineMeters(4.711, -74.0721, 4.711, -74.0721);

    dist.ShouldBe(0.0, 0.001);
  }

  [Fact]
  public void BogotaToMedellin_IsApproximately239Km()
  {
    // Bogotá: 4.711°N, 74.0721°W  →  Medellín: 6.2442°N, 75.5812°W
    // Straight-line (great-circle) distance ≈ 239 km
    var dist = GeoUtils.HaversineMeters(4.711, -74.0721, 6.2442, -75.5812);

    dist.ShouldBeInRange(230_000, 250_000);
  }

  [Fact]
  public void AntipodalPoints_IsApproximatelyHalfEarthCircumference()
  {
    // (0°, 0°) to (0°, 180°) ≈ 20,015 km
    var dist = GeoUtils.HaversineMeters(0, 0, 0, 180);

    dist.ShouldBeInRange(19_900_000, 20_100_000);
  }
}
