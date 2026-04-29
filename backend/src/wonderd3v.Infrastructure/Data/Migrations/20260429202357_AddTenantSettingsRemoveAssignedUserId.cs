using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace wonderd3v.Infrastructure.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddTenantSettingsRemoveAssignedUserId : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "AssignedUserId",
                table: "PointsOfSale");

            migrationBuilder.AddColumn<string>(
                name: "Settings",
                table: "Tenants",
                type: "jsonb",
                nullable: false,
                defaultValue: "{}");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "Settings",
                table: "Tenants");

            migrationBuilder.AddColumn<int>(
                name: "AssignedUserId",
                table: "PointsOfSale",
                type: "integer",
                nullable: true);
        }
    }
}
