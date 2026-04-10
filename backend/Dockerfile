# Build stage
FROM mcr.microsoft.com/dotnet/sdk:9.0 AS build
WORKDIR /src

# Copy central build config first (layer cache friendly)
COPY Directory.Build.props .
COPY Directory.Packages.props .

# Copy project files for dependency restore (layer cache)
COPY src/wonderd3v.Core/wonderd3v.Core.csproj src/wonderd3v.Core/
COPY src/wonderd3v.UseCases/wonderd3v.UseCases.csproj src/wonderd3v.UseCases/
COPY src/wonderd3v.Infrastructure/wonderd3v.Infrastructure.csproj src/wonderd3v.Infrastructure/
COPY src/wonderd3v.ServiceDefaults/wonderd3v.ServiceDefaults.csproj src/wonderd3v.ServiceDefaults/
COPY src/wonderd3v.Web/wonderd3v.Web.csproj src/wonderd3v.Web/

RUN dotnet restore src/wonderd3v.Web/wonderd3v.Web.csproj

# Copy everything and publish
COPY . .
RUN dotnet publish src/wonderd3v.Web/wonderd3v.Web.csproj \
    -c Release -o /app/publish /p:UseAppHost=false

# Runtime stage
FROM mcr.microsoft.com/dotnet/aspnet:9.0 AS final
WORKDIR /app
COPY --from=build /app/publish .
ENTRYPOINT ["dotnet", "wonderd3v.Web.dll"]
