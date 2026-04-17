using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace wonderd3v.Infrastructure.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddVisitItineraries : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "ItineraryId",
                table: "Visits",
                type: "integer",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "VisitItineraries",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    TenantId = table.Column<int>(type: "integer", nullable: false),
                    UserId = table.Column<int>(type: "integer", nullable: false),
                    PointOfSaleId = table.Column<int>(type: "integer", nullable: false),
                    SurveyId = table.Column<int>(type: "integer", nullable: true),
                    Name = table.Column<string>(type: "character varying(300)", maxLength: 300, nullable: false),
                    DaysOfWeekMask = table.Column<byte>(type: "smallint", nullable: false),
                    TimeOfDay = table.Column<TimeOnly>(type: "time without time zone", nullable: true),
                    StartDate = table.Column<DateOnly>(type: "date", nullable: false),
                    EndDate = table.Column<DateOnly>(type: "date", nullable: true),
                    IsActive = table.Column<bool>(type: "boolean", nullable: false),
                    CreatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    UpdatedAt = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_VisitItineraries", x => x.Id);
                    table.ForeignKey(
                        name: "FK_VisitItineraries_FieldUsers_UserId",
                        column: x => x.UserId,
                        principalTable: "FieldUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_VisitItineraries_PointsOfSale_PointOfSaleId",
                        column: x => x.PointOfSaleId,
                        principalTable: "PointsOfSale",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_VisitItineraries_Surveys_SurveyId",
                        column: x => x.SurveyId,
                        principalTable: "Surveys",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Visits_ItineraryId",
                table: "Visits",
                column: "ItineraryId");

            migrationBuilder.CreateIndex(
                name: "IX_Visits_TenantId_UserId_PointOfSaleId_PlannedDate",
                table: "Visits",
                columns: new[] { "TenantId", "UserId", "PointOfSaleId", "PlannedDate" });

            migrationBuilder.CreateIndex(
                name: "IX_VisitItineraries_PointOfSaleId",
                table: "VisitItineraries",
                column: "PointOfSaleId");

            migrationBuilder.CreateIndex(
                name: "IX_VisitItineraries_SurveyId",
                table: "VisitItineraries",
                column: "SurveyId");

            migrationBuilder.CreateIndex(
                name: "IX_VisitItineraries_TenantId_UserId_IsActive",
                table: "VisitItineraries",
                columns: new[] { "TenantId", "UserId", "IsActive" });

            migrationBuilder.CreateIndex(
                name: "IX_VisitItineraries_UserId",
                table: "VisitItineraries",
                column: "UserId");

            migrationBuilder.AddForeignKey(
                name: "FK_Visits_VisitItineraries_ItineraryId",
                table: "Visits",
                column: "ItineraryId",
                principalTable: "VisitItineraries",
                principalColumn: "Id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Visits_VisitItineraries_ItineraryId",
                table: "Visits");

            migrationBuilder.DropTable(
                name: "VisitItineraries");

            migrationBuilder.DropIndex(
                name: "IX_Visits_ItineraryId",
                table: "Visits");

            migrationBuilder.DropIndex(
                name: "IX_Visits_TenantId_UserId_PointOfSaleId_PlannedDate",
                table: "Visits");

            migrationBuilder.DropColumn(
                name: "ItineraryId",
                table: "Visits");
        }
    }
}
