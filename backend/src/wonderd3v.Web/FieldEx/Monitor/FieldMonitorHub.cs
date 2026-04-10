using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

namespace wonderd3v.Web.FieldEx.Monitor;

[Authorize]
public class FieldMonitorHub : Hub
{
  // Clients connect and receive pushed events — no client-to-server methods needed yet.
}

public record VisitStatusChangedEvent(
  int VisitId,
  int UserId,
  string UserName,
  int PdvId,
  string PdvName,
  string Status,
  double? Latitude,
  double? Longitude,
  DateTimeOffset Timestamp
);
