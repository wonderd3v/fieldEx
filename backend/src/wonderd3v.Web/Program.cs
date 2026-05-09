using System.Text;
using Amazon.S3;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;
using wonderd3v.Core.Interfaces;
using wonderd3v.Infrastructure.Storage;
using wonderd3v.Web.Configurations;
using wonderd3v.Web.FieldEx;

var builder = WebApplication.CreateBuilder(args);

var logger = Log.Logger = new LoggerConfiguration()
  .Enrich.FromLogContext()
  .WriteTo.Console()
  .CreateLogger();

logger.Information("Starting web host");

builder.AddLoggerConfigs();

var appLogger = new SerilogLoggerFactory(logger)
    .CreateLogger<Program>();

builder.Services.AddOptionConfigs(builder.Configuration, appLogger, builder);
builder.Services.AddServiceConfigs(appLogger, builder);

// JWT Auth
var jwtKey = builder.Configuration["Jwt:Key"]
  ?? throw new InvalidOperationException("Jwt:Key is not configured.");
if (!builder.Environment.IsDevelopment())
{
  string[] blockedKeys = [
    "fieldex-super-secret-key-change-in-prod-2024",
    "CHANGE-ME-generate-a-secure-random-key-32-chars-minimum"
  ];
  if (blockedKeys.Contains(jwtKey) || jwtKey.Length < 32)
    throw new InvalidOperationException(
      "Jwt:Key must be a secure random value of at least 32 characters in non-development environments.");
}
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
  .AddJwtBearer(options =>
  {
    options.TokenValidationParameters = new TokenValidationParameters
    {
      ValidateIssuer = true,
      ValidateAudience = true,
      ValidateLifetime = true,
      ValidateIssuerSigningKey = true,
      ValidIssuer = "fieldex",
      ValidAudience = "fieldex",
      IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey))
    };
    options.Events = new JwtBearerEvents
    {
      OnMessageReceived = ctx =>
      {
        var token = ctx.Request.Query["access_token"];
        if (!string.IsNullOrEmpty(token) && ctx.Request.Path.StartsWithSegments("/hubs"))
          ctx.Token = token;
        return Task.CompletedTask;
      }
    };
  });
builder.Services.AddAuthorization();

builder.Services.AddHttpContextAccessor();
builder.Services.AddScoped<ITenantContext, HttpTenantContext>();

builder.Services.AddCors(options =>
{
  options.AddDefaultPolicy(policy =>
    policy.WithOrigins(
            "http://localhost:5173", "http://localhost:3000",
            "http://localhost:8081", "http://127.0.0.1:8081",
            "http://localhost:19006", "http://127.0.0.1:19006")
          .AllowAnyHeader()
          .AllowAnyMethod()
          .AllowCredentials());
});

builder.Services.Configure<R2Options>(builder.Configuration.GetSection("R2"));

builder.Services.AddSingleton<IAmazonS3>(sp =>
{
    var opts = sp.GetRequiredService<IOptions<R2Options>>().Value;

    if (string.IsNullOrWhiteSpace(opts.AccountId) ||
        string.IsNullOrWhiteSpace(opts.AccessKeyId) ||
        string.IsNullOrWhiteSpace(opts.SecretAccessKey) ||
        string.IsNullOrWhiteSpace(opts.BucketName))
        throw new InvalidOperationException(
            "R2 storage is not configured. Set R2__AccountId, R2__AccessKeyId, R2__SecretAccessKey, and R2__BucketName.");

    return new AmazonS3Client(
        opts.AccessKeyId,
        opts.SecretAccessKey,
        new AmazonS3Config
        {
            ServiceURL = $"https://{opts.AccountId}.r2.cloudflarestorage.com",
            ForcePathStyle = true,
            AuthenticationRegion = "auto"
        });
});

builder.Services.AddSingleton<IPhotoStorage>(sp =>
{
    var opts = sp.GetRequiredService<IOptions<R2Options>>().Value;
    return new R2PhotoStorage(sp.GetRequiredService<IAmazonS3>(), opts.BucketName);
});

builder.Services.AddScoped<wonderd3v.Web.FieldEx.Itineraries.IItineraryMaterializer,
                             wonderd3v.Web.FieldEx.Itineraries.ItineraryMaterializer>();
builder.Services.AddHostedService<wonderd3v.Web.FieldEx.Itineraries.ItineraryMaterializerService>();

builder.Services.AddFastEndpoints()
                .SwaggerDocument(o => { o.ShortSchemaNames = true; });

builder.Services.AddSignalR();

builder.AddServiceDefaults();

builder.WebHost.ConfigureKestrel(options =>
  options.Limits.MaxRequestBodySize = 10 * 1024 * 1024); // 10 MB

var app = builder.Build();

app.UseCors();
app.UseAuthentication();
app.UseAuthorization();

await app.UseAppMiddlewareAndSeedDatabase();

app.MapHub<wonderd3v.Web.FieldEx.Monitor.FieldMonitorHub>("/hubs/monitor");

app.Run();

public partial class Program { }
