using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace CommerceHub.Api.Migrations
{
    /// <inheritdoc />
    public partial class StoreImageFiles : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterColumn<byte[]>(
                name: "Content",
                table: "ManagedImages",
                type: "varbinary(max)",
                nullable: true,
                oldClrType: typeof(byte[]),
                oldType: "varbinary(max)");

            migrationBuilder.AddColumn<string>(
                name: "ContentType",
                table: "ManagedImages",
                type: "nvarchar(16)",
                maxLength: 16,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "RelativePath",
                table: "ManagedImages",
                type: "nvarchar(96)",
                maxLength: 96,
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "SizeBytes",
                table: "ManagedImages",
                type: "int",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                IF EXISTS (SELECT 1 FROM ManagedImages WHERE Content IS NULL OR RelativePath IS NOT NULL)
                    THROW 51000, 'Restore file-backed images to SQL before downgrading.', 1;
                """);
            migrationBuilder.DropColumn(
                name: "ContentType",
                table: "ManagedImages");

            migrationBuilder.DropColumn(
                name: "RelativePath",
                table: "ManagedImages");

            migrationBuilder.DropColumn(
                name: "SizeBytes",
                table: "ManagedImages");

            migrationBuilder.AlterColumn<byte[]>(
                name: "Content",
                table: "ManagedImages",
                type: "varbinary(max)",
                nullable: false,
                oldClrType: typeof(byte[]),
                oldType: "varbinary(max)",
                oldNullable: true);
        }
    }
}
