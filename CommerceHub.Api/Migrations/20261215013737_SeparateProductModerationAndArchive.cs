using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CommerceHub.Api.Migrations
{
    /// <inheritdoc />
    public partial class SeparateProductModerationAndArchive : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "IsArchived",
                table: "Products",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "IsSuspended",
                table: "Products",
                type: "bit",
                nullable: false,
                defaultValue: false);
            // Before seller controls existed only administrators could deactivate a product.
            migrationBuilder.Sql("UPDATE [Products] SET [IsSuspended] = 1 WHERE [IsActive] = 0");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "IsArchived",
                table: "Products");

            migrationBuilder.DropColumn(
                name: "IsSuspended",
                table: "Products");
        }
    }
}
