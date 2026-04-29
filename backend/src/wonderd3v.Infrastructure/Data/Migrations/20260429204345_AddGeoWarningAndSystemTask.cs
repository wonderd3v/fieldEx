using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace wonderd3v.Infrastructure.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddGeoWarningAndSystemTask : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "IsSystemTask",
                table: "VisitTasks",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<double>(
                name: "CheckInDistanceMeters",
                table: "Visits",
                type: "double precision",
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "CheckInGeoWarning",
                table: "Visits",
                type: "boolean",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "IsSystemTask",
                table: "VisitTasks");

            migrationBuilder.DropColumn(
                name: "CheckInDistanceMeters",
                table: "Visits");

            migrationBuilder.DropColumn(
                name: "CheckInGeoWarning",
                table: "Visits");
        }
    }
}
