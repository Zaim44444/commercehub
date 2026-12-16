using CommerceHub.Api.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace CommerceHub.Api.Data;

public class ApplicationDbContext(DbContextOptions<ApplicationDbContext> options) : IdentityDbContext<ApplicationUser>(options)
{
    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();

    public DbSet<Product> Products => Set<Product>();

    public DbSet<AdminAudit> AdminAudits => Set<AdminAudit>();

    public DbSet<VendorProfile> VendorProfiles => Set<VendorProfile>();
    public DbSet<ManagedImage> ManagedImages => Set<ManagedImage>();

    protected override void OnModelCreating(ModelBuilder builder)
    {
        // Configure Identity first, then apply our custom settings.
        base.OnModelCreating(builder);

        builder.Entity<ApplicationUser>(entity =>
        {
            entity.ToTable("Users");

            entity.Property(user => user.FullName)
                .HasMaxLength(150)
                .IsRequired();

            entity.Property(user => user.Email)
                .IsRequired();

            entity.Property(user => user.NormalizedEmail)
                .IsRequired();

            entity.HasIndex(user => user.NormalizedEmail)
                .IsUnique()
                .HasFilter(null);

            entity.Property(user => user.IsActive)
                .HasDefaultValue(true);

            entity.Property(user => user.CreatedAtUtc)
                .HasDefaultValueSql("SYSUTCDATETIME()");
        });

        builder.Entity<IdentityRole>()
            .ToTable("Roles");

        builder.Entity<IdentityUserRole<string>>()
            .ToTable("UserRoles");

        builder.Entity<IdentityUserClaim<string>>()
            .ToTable("UserClaims");

        builder.Entity<IdentityRoleClaim<string>>()
            .ToTable("RoleClaims");

        builder.Entity<IdentityUserLogin<string>>(entity =>
        {
            entity.ToTable("UserLogins");

            entity.Property(login => login.LoginProvider)
                .HasMaxLength(128);

            entity.Property(login => login.ProviderKey)
                .HasMaxLength(128);
        });

        builder.Entity<IdentityUserToken<string>>(entity =>
        {
            entity.ToTable("UserTokens");

            entity.Property(token => token.LoginProvider)
                .HasMaxLength(128);

            entity.Property(token => token.Name)
                .HasMaxLength(128);
        });

        builder.Entity<RefreshToken>(entity =>
        {
            entity.ToTable("RefreshTokens");

            entity.HasKey(token => token.Id);

            entity.Property(token => token.Id)
                .HasDefaultValueSql("NEWID()");

            entity.Property(token => token.TokenHash)
                .HasColumnType("varchar(64)")
                .IsRequired();

            entity.HasIndex(token => token.TokenHash)
                .IsUnique();

            entity.Property(token => token.CreatedAtUtc)
                .HasDefaultValueSql("SYSUTCDATETIME()");

            entity.HasOne(token => token.User)
                .WithMany()
                .HasForeignKey(token => token.UserId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        builder.Entity<AdminAudit>(entity =>
        {
            entity.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.AdministratorId)
                .OnDelete(DeleteBehavior.NoAction);
            entity.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.UserId)
                .OnDelete(DeleteBehavior.NoAction);
            entity.HasOne<Product>().WithMany().HasForeignKey(x => x.ProductId)
                .OnDelete(DeleteBehavior.NoAction);
            entity.HasIndex(x => new { x.UserId, x.Id });
            entity.HasIndex(x => new { x.AdministratorId, x.Id });
        });

        builder.Entity<VendorProfile>().HasOne<ApplicationUser>().WithOne()
            .HasForeignKey<VendorProfile>(v => v.UserId).OnDelete(DeleteBehavior.NoAction);

        builder.Entity<ManagedImage>(entity =>
        {
            entity.HasOne<ApplicationUser>().WithMany().HasForeignKey(x => x.UserId)
                .OnDelete(DeleteBehavior.NoAction);
            entity.HasOne<Product>().WithMany().HasForeignKey(x => x.ProductId)
                .OnDelete(DeleteBehavior.NoAction);
            entity.HasIndex(x => new { x.UserId, x.Slot }).IsUnique().HasFilter("[ProductId] IS NULL");
            entity.HasIndex(x => new { x.ProductId, x.DisplayOrder }).IsUnique().HasFilter("[ProductId] IS NOT NULL");
            entity.ToTable(t => t.HasCheckConstraint("CK_ImageSlotOrder",
                "([ProductId] IS NULL AND [Slot] <> 'product' AND [DisplayOrder] = 0) OR " +
                "([ProductId] IS NOT NULL AND [Slot] = 'product' AND [DisplayOrder] BETWEEN 0 AND 4)"));
        });

        builder.Entity<Product>(entity =>
        {
            entity.ToTable("Products", table =>
            {
                table.HasCheckConstraint(
                    "CK_Products_Price_Positive",
                    "[Price] > 0"
                );

                table.HasCheckConstraint(
                    "CK_Products_StockQuantity_NonNegative",
                    "[StockQuantity] >= 0"
                );
            });

            entity.HasKey(product => product.Id);

            entity.Property(product => product.VendorId)
                .HasMaxLength(450)
                .IsRequired();

            entity.Property(product => product.Name)
                .HasMaxLength(150)
                .IsRequired();

            entity.Property(product => product.Description)
                .HasMaxLength(2000);

            entity.Property(product => product.Price)
                .HasPrecision(18, 2);

            entity.Property(product => product.StockQuantity)
                .HasDefaultValue(0);

            entity.Property(product => product.IsActive)
                .HasDefaultValue(true);

            entity.Property(product => product.CreatedAtUtc)
                .HasDefaultValueSql("SYSUTCDATETIME()");

            entity.HasIndex(product => product.VendorId);

            entity.HasOne(product => product.Vendor)
                .WithMany()
                .HasForeignKey(product => product.VendorId)
                .OnDelete(DeleteBehavior.NoAction);
        });
    }
}
