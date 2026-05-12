using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace wonderd3v.Infrastructure.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddItineraryTaskTemplateId : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "TemplateId",
                table: "ItineraryTasks",
                type: "integer",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "TemplateId",
                table: "ItineraryTasks");
        }
    }
}
