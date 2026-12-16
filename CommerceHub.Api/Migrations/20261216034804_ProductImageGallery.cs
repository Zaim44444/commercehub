using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CommerceHub.Api.Migrations
{
    /// <inheritdoc />
    public partial class ProductImageGallery : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_ManagedImages_ProductId",
                table: "ManagedImages");

            migrationBuilder.DropIndex(
                name: "IX_ManagedImages_UserId_Slot_ProductId",
                table: "ManagedImages");

            migrationBuilder.AddColumn<int>(
                name: "DisplayOrder",
                table: "ManagedImages",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.CreateIndex(
                name: "IX_ManagedImages_ProductId_DisplayOrder",
                table: "ManagedImages",
                columns: new[] { "ProductId", "DisplayOrder" },
                unique: true,
                filter: "[ProductId] IS NOT NULL");

            migrationBuilder.CreateIndex(
                name: "IX_ManagedImages_UserId_Slot",
                table: "ManagedImages",
                columns: new[] { "UserId", "Slot" },
                unique: true,
                filter: "[ProductId] IS NULL");

            migrationBuilder.AddCheckConstraint(
                name: "CK_ImageSlotOrder",
                table: "ManagedImages",
                sql: "([ProductId] IS NULL AND [Slot] <> 'product' AND [DisplayOrder] = 0) OR ([ProductId] IS NOT NULL AND [Slot] = 'product' AND [DisplayOrder] BETWEEN 0 AND 4)");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_ManagedImages_ProductId_DisplayOrder",
                table: "ManagedImages");

            migrationBuilder.DropIndex(
                name: "IX_ManagedImages_UserId_Slot",
                table: "ManagedImages");

            migrationBuilder.DropCheckConstraint(
                name: "CK_ImageSlotOrder",
                table: "ManagedImages");

            migrationBuilder.DropColumn(
                name: "DisplayOrder",
                table: "ManagedImages");

            migrationBuilder.CreateIndex(
                name: "IX_ManagedImages_ProductId",
                table: "ManagedImages",
                column: "ProductId");

            migrationBuilder.CreateIndex(
                name: "IX_ManagedImages_UserId_Slot_ProductId",
                table: "ManagedImages",
                columns: new[] { "UserId", "Slot", "ProductId" },
                unique: true);
        }
    }
}
