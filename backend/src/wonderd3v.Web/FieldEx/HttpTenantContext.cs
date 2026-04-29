using wonderd3v.Core.Interfaces;

namespace wonderd3v.Web.FieldEx;

public class HttpTenantContext(IHttpContextAccessor httpContextAccessor) : ITenantContext
{
  public int? CurrentTenantId
  {
    get
    {
      var ctx = httpContextAccessor.HttpContext;
      if (ctx == null) return null;
      var claim = ctx.User?.FindFirst("tenantId");
      if (claim == null) return null;
      return int.TryParse(claim.Value, out var id) ? id : null;
    }
  }
}
