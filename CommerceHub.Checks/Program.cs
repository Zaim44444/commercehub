using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Storage;
using System.Diagnostics;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text.Json;
using CommerceHub.Api.Data;
using CommerceHub.Api.Models;
using CommerceHub.Api.Services;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;

// Disposable Windows LocalDB fixture. Never use the application's connection string.
var name = $"CommerceHubChecks_{Guid.NewGuid():N}";
var connection = $@"Server=(localdb)\MSSQLLocalDB;Database={name};Trusted_Connection=True;TrustServerCertificate=True";
var options = new DbContextOptionsBuilder<ApplicationDbContext>().UseSqlServer(connection).Options;
await using var db = new ApplicationDbContext(options);
var settings = new Dictionary<string, string?>
{
    ["Jwt:Key"] = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32)),
    ["Jwt:Issuer"] = name, ["Jwt:Audience"] = name,
    ["ConnectionStrings:DefaultConnection"] = connection
};
var tokens = new JwtTokenService(new ConfigurationBuilder().AddInMemoryCollection(settings).Build());
var start = new ProcessStartInfo("dotnet")
{
    UseShellExecute = false, CreateNoWindow = true, RedirectStandardOutput = true,
    WorkingDirectory = AppContext.BaseDirectory
};
start.ArgumentList.Add("CommerceHub.Api.dll");
start.ArgumentList.Add("--urls");
start.ArgumentList.Add("http://127.0.0.1:0");
start.Environment["DOTNET_ENVIRONMENT"] = "Production";
foreach (var (key, value) in settings) start.Environment[key.Replace(":", "__")] = value;

// CREATE DATABASE fails if the generated name already exists. Only clean up after successful creation.
await db.GetService<IRelationalDatabaseCreator>().CreateAsync();
try
{
    await db.Database.MigrateAsync("20261214081143_AddAdminUserManagement");
    await db.Database.ExecuteSqlRawAsync("""
        INSERT INTO Users (Id,FullName,Email,NormalizedEmail,EmailConfirmed,PhoneNumberConfirmed,TwoFactorEnabled,LockoutEnabled,AccessFailedCount)
        VALUES ('legacy','Legacy','legacy@example.invalid','LEGACY@EXAMPLE.INVALID',0,0,0,0,0);
        SET IDENTITY_INSERT Products ON;
        INSERT INTO Products (Id,VendorId,Name,Price,IsActive) VALUES (-1,'legacy','Legacy listing',1,0);
        SET IDENTITY_INSERT Products OFF;
        """);
    await db.Database.MigrateAsync();
    if (!await db.Products.AnyAsync(p => p.Id == -1 && p.IsSuspended && !p.IsActive && !p.IsArchived))
        throw new Exception("Existing moderation was lost.");
    await db.Products.Where(p => p.Id == -1).ExecuteDeleteAsync();
    await db.Users.Where(u => u.Id == "legacy").ExecuteDeleteAsync();
    if ((await db.Database.GetPendingMigrationsAsync()).Any()) throw new Exception("Pending migration.");
    Console.WriteLine("PASS migration chain");
    var admin = new ApplicationUser { FullName = "Alice", Email = "alice@example.invalid" };
    var vendor = new ApplicationUser { FullName = "Bob", Email = "bob@example.invalid" };
    var customer = new ApplicationUser { FullName = "Carol", Email = "carol@example.invalid",
        CreatedAtUtc = DateTime.UtcNow.AddDays(-9) };
    foreach (var user in new[] { admin, vendor, customer })
    {
        user.UserName = user.Email;
        user.NormalizedUserName = user.NormalizedEmail = user.Email!.ToUpperInvariant();
        db.Users.Add(user);
    }
    void Assign(string role, params ApplicationUser[] users)
    {
        var item = new IdentityRole(role) { NormalizedName = role.ToUpperInvariant() };
        db.Roles.Add(item);
        foreach (var user in users)
            db.UserRoles.Add(new IdentityUserRole<string> { UserId = user.Id, RoleId = item.Id });
    }
    Assign("Admin", admin);
    Assign("Vendor", vendor);
    Assign("Customer", vendor, customer);
    await db.SaveChangesAsync();
    customer.IsActive = false;
    db.Products.Add(new Product { Name = "Test", VendorId = vendor.Id, Price = 1 });
    await db.SaveChangesAsync();

    using var host = Process.Start(start)!;
    try
    {
        var ready = new TaskCompletionSource<string>();
        host.OutputDataReceived += (_, e) =>
        {
            if (e.Data?.Contains("Now listening on: ") == true)
                ready.TrySetResult(e.Data.Split("Now listening on: ")[1]);
            if (e.Data?.Contains("Exception") == true) Console.WriteLine(e.Data);
        };
        host.BeginOutputReadLine();
        var url = await ready.Task.WaitAsync(TimeSpan.FromSeconds(20));
        using var client = new HttpClient { BaseAddress = new Uri(url + "/api/admin/") };
        void Login(ApplicationUser user, string role) =>
            client.DefaultRequestHeaders.Authorization = new("Bearer", tokens.CreateToken(user, [role]).AccessToken);

        async Task<JsonElement> Check(string path, int expected = 200, object? change = null)
        {
            using var response = change == null ? await client.GetAsync(path) : await client.PatchAsJsonAsync(path, change);
            if ((int)response.StatusCode != expected)
                throw new Exception($"{path} expected {expected}, received {response.StatusCode}: {await response.Content.ReadAsStringAsync()}");
            Console.WriteLine($"PASS {expected} {path}");
            return expected == 200 ? await response.Content.ReadFromJsonAsync<JsonElement>() : default;
        }
        void Assert(bool condition)
        {
            if (!condition) throw new Exception("Response assertion failed.");
        }

        await Check("dashboard/stats", 401);
        Login(vendor, "Vendor");
        await Check("users", 403);
        Login(vendor, "Admin");
        await Check("dashboard/stats", 403);
        Login(customer, "Admin");
        await Check("users", 401);
        Login(admin, "Admin");
        var stats = await Check("dashboard/stats");
        Assert(stats.GetProperty("totalUsers").GetInt32() == 3 && stats.GetProperty("inactiveUsers").GetInt32() == 1);
        await Check("dashboard/trends?days=8", 400);
        foreach (var days in new[] { 7, 30, 90 })
        {
            var data = await Check($"dashboard/trends?days={days}");
            Assert(data.GetProperty("days").GetArrayLength() == days);
            Assert(data.GetProperty("previousUsers").GetInt32() == (days == 7 ? 1 : 0));
        }
        await Check("users?page=0", 400);
        await Check("users?role=unknown", 400);
        await Check("users?sort=random", 400);
        var list = await Check("users?sort=nameDesc&pageSize=1&page=2");
        Assert(list.GetProperty("items")[0].GetProperty("id").GetString() == vendor.Id);
        foreach (var term in new[] { "Bob", "bob%40example" })
        {
            var matches = await Check($"users?search={term}&role=Customer&isActive=true");
            Assert(matches.GetProperty("totalCount").GetInt32() == 1);
        }
        Assert((await Check("users?search=missing")).GetProperty("totalCount").GetInt32() == 0);
        var path = $"users/{vendor.Id}";
        var detail = await Check(path);
        Assert(detail.GetProperty("user").GetProperty("roles").GetArrayLength() == 2);
        Assert(!detail.GetProperty("user").TryGetProperty("passwordHash", out _));
        Assert(detail.GetProperty("inventory").GetProperty("activeProducts").GetInt32() == 1);
        Assert((await Check($"users/{customer.Id}")).GetProperty("inventory").ValueKind == JsonValueKind.Null);
        await Check("users/missing", 404);
        var disable = new { isActive = false, reason = "Policy violation" };
        await Check(path + "/status", 400, new { isActive = false });
        await Check($"users/{admin.Id.ToUpperInvariant()}/status", 400, disable);
        await Check($"users/{admin.Id}/roles/Admin", 400, new { assigned = false });
        await Check(path + "/roles/Vendor", 409, new { assigned = false });
        await Check(path + "/roles/Admin", 200, new { assigned = true });
        await Check(path + "/roles/Admin", 200, new { assigned = false });
        await Check(path + "/products/1/status", 200, disable);
        await Check($"users/{customer.Id}/products/1/status", 404, disable);
        await Check(path + "/status", 400, new { });
        await Check(path + "/status", 200, disable);
        await Check(path + "/status", 200, new { isActive = true });

        await Check(path + "/profile", 409, new { fullName = "Bob", email = admin.Email });
        await Check(path + "/profile", 400, new { fullName = "", email = "invalid" });
        await Check(path + "/profile", 200, new { fullName = "Bob", email = vendor.Email, phoneNumber = "+60123456789" });
        Assert((await Check(path)).GetProperty("phoneNumber").GetString() == "+60123456789");

        await Check(path + "/store", 200, new { storeName = "Shop", businessEmail = vendor.Email });
        await Check($"users/{customer.Id}/store", 404, new { storeName = "Shop" });
        await Check(path + "/selling", 200, new { isActive = false });
        var update = (await Check(path)).GetProperty("inventory").GetProperty("products")
            .GetProperty("items")[0].GetProperty("updatedAtUtc").GetString();
        var edit = new { reason = "Inventory correction", previousUpdate = update,
            product = new { name = "Item", price = "12.34", stockQuantity = "3" } };
        await Check($"users/{customer.Id}/products/1", 404, edit);
        await Check(path + "/products/1", 200, edit);
        await Check(path + "/products/1", 409, edit);
        await Check(path + "/products/1/status", 400, new { isActive = true });
        var filtered = await Check(path + "?productSearch=Item&available=false");
        Assert(filtered.GetProperty("inventory").GetProperty("products").GetProperty("totalCount").GetInt32() == 1);

        async Task Upload(string endpoint, byte[]? bytes, int expected, int? productId = null)
        {
            using var body = new MultipartFormDataContent();
            if (productId.HasValue) body.Add(new StringContent(productId.Value.ToString()), "productId");
            if (bytes == null) body.Add(new StringContent("true"), "remove");
            else
            {
                var part = new ByteArrayContent(bytes);
                part.Headers.ContentType = new("image/png");
                body.Add(part, "file", "test.png");
            }
            using var response = await client.PostAsync(endpoint, body);
            if ((int)response.StatusCode != expected) throw new Exception($"Upload returned {response.StatusCode}");
            Console.WriteLine($"PASS {expected} {endpoint}");
        }
        var imagePath = path + "/images/avatar";
        await Upload(imagePath, [1, 2, 3], 400);
        await Upload(imagePath, new byte[768 * 1024 + 1], 400);
        using var pixels = new SkiaSharp.SKBitmap(5, 5);
        using var png = pixels.Encode(SkiaSharp.SKEncodedImageFormat.Png, 100);
        await Upload(imagePath, png.ToArray(), 200);
        var imageId = (await Check(path)).GetProperty("user").GetProperty("avatarId").GetString();
        Assert((await client.GetAsync("images/" + imageId)).IsSuccessStatusCode);
        await Upload(imagePath, png.ToArray(), 200);
        await Check("images/" + imageId, 404);
        await Upload(imagePath, null, 200);

        await db.Entry(vendor).ReloadAsync();
        Login(vendor, "Vendor");
        await Check(path + "/roles/Admin", 403, new { assigned = true });
        await Check("images/" + imageId, 403);
        var sellerProduct = new { name = "Mobile", price = 10, stockQuantity = 1 };
        using var blocked = await client.PostAsJsonAsync("/api/vendor/products", sellerProduct);
        Assert((int)blocked.StatusCode == 403);
        var catalog = await Check("/api/vendor/products");
        Assert(catalog.GetProperty("items")[0].GetProperty("price").GetDecimal() == 12.34m);
        Login(admin, "Admin");
        await Check(path + "/selling", 200, new { isActive = true });
        await Check(path + "/sessions", 200, new { });
        Login(vendor, "Vendor");
        await Check("/api/auth/me", 401);
        await db.Entry(vendor).ReloadAsync();
        Login(vendor, "Vendor");
        using var allowed = await client.PostAsJsonAsync("/api/vendor/products", sellerProduct);
        Assert((int)allowed.StatusCode == 201);
        Login(admin, "Admin");
        var records = await db.AdminAudits.AsNoTracking().ToListAsync();
        Assert(records.All(x => x.AdministratorId == admin.Id));
        Assert(records.Any(x => x.Action == "Account suspended" && x.Reason == "Policy violation"));
        Assert(records.Count(x => x.Action == "Listing edited" && x.ProductId == 1 && x.After!.Contains("12.34")) == 1);
        Assert(!JsonSerializer.Serialize(records).Contains("@example"));
        Assert((await Check(path)).GetProperty("history").GetArrayLength() > 0);
        Console.WriteLine("PASS audit, session revocation, seller access and mobile compatibility");

        var other = new ApplicationUser { FullName = "Other seller", Email = "other@example.invalid",
            UserName = "other@example.invalid", NormalizedUserName = "OTHER@EXAMPLE.INVALID", NormalizedEmail = "OTHER@EXAMPLE.INVALID" };
        var password = Guid.NewGuid().ToString("N") + "Aa!1";
        other.PasswordHash = new PasswordHasher<ApplicationUser>().HashPassword(other, password);
        db.Users.Add(other);
        db.UserRoles.Add(new IdentityUserRole<string> { UserId = other.Id,
            RoleId = await db.Roles.Where(r => r.Name == "Vendor").Select(r => r.Id).SingleAsync() });
        await db.SaveChangesAsync();
        Login(other, "Vendor");
        var dashboard = "/api/vendor/dashboard";
        var sellerPath = "/api/vendor/products/1";
        Login(admin, "Admin");
        await Check(dashboard, 403);
        Login(other, "Vendor");
        Assert((await Check(dashboard)).GetProperty("total").GetInt32() == 0);
        await Check(sellerPath, 404);
        await Check(sellerPath, 404, edit);
        await Check(sellerPath + "/status", 404, new { value = true });
        await Check(sellerPath + "/stock", 404, new { quantity = 9 });
        await Check(sellerPath + "/archive", 404, new { value = true });
        await Upload("/api/vendor/images/product", png.ToArray(), 404, 1);
        await Upload("/api/vendor/images/product", null, 404, 1);
        await Check("/api/vendor/store", 200, new { storeName = "Other shop", userId = vendor.Id, sellingEnabled = false });
        Assert((await db.VendorProfiles.AsNoTracking().SingleAsync(v => v.UserId == vendor.Id)).StoreName == "Shop");
        Login(vendor, "Vendor");
        await Check(sellerPath + "/status", 403, new { value = true });
        await Check(sellerPath + "/stock", 403, new { quantity = 3 });
        await Upload("/api/vendor/images/product", png.ToArray(), 403, 1);
        Login(admin, "Admin");
        await Check(path + "/products/1/status", 200, new { isActive = true, reason = "Listing issue" });
        Login(vendor, "Vendor");
        async Task<string?> Stamp() => (await Check(sellerPath)).GetProperty("updatedAtUtc").GetString();
        var stamp = await Stamp();
        await Check(sellerPath, 200, new { previousUpdate = stamp, product = new { name = "Item", price = 10, stockQuantity = 1 } });
        await Check(sellerPath + "/stock", 409, new { previousUpdate = stamp, quantity = 2 });
        await Check(sellerPath + "/stock", 400, new { quantity = -1 });
        await Check(sellerPath + "/stock", 200, new { previousUpdate = await Stamp(), quantity = 2 });
        Assert((await Check(dashboard)).GetProperty("low").GetInt32() == 2);
        var productsUrl = "/api/vendor/products?";
        await Check(productsUrl + "page=0", 400);
        await Check(productsUrl + "sort=unknown", 400);
        var pageTwo = await Check(productsUrl + "stock=low&sort=name&pageSize=1&page=2");
        Assert(pageTwo.GetProperty("totalPages").GetInt32() == 2);
        Assert(pageTwo.GetProperty("items")[0].GetProperty("name").GetString() == "Mobile");
        var byStock = await Check(productsUrl + "sort=stock&pageSize=1");
        Assert(byStock.GetProperty("items")[0].GetProperty("stockQuantity").GetInt32() == 1);
        Assert((await Check(productsUrl + "stock=empty")).GetProperty("totalCount").GetInt32() == 0);
        await Check(sellerPath + "/status", 200, new { previousUpdate = await Stamp(), value = false });
        Assert((await Check(productsUrl + "status=inactive&search=tem")).GetProperty("totalCount").GetInt32() == 1);
        Assert((await Check(productsUrl + "status=active&search=tem")).GetProperty("totalCount").GetInt32() == 0);
        await Check(sellerPath + "/status", 200, new { previousUpdate = await Stamp(), value = true });
        await Check(sellerPath + "/archive", 200, new { previousUpdate = await Stamp(), value = true });
        Assert((await Check(dashboard)).GetProperty("total").GetInt32() == 1);
        Assert((await Check(productsUrl + "status=archived")).GetProperty("items")[0].GetProperty("id").GetInt32() == 1);
        await Check(sellerPath + "/archive", 200, new { previousUpdate = await Stamp(), value = false });
        await Upload("/api/vendor/images/product", png.ToArray(), 200, 1);
        var photo = (await Check(sellerPath)).GetProperty("imageId").GetString();
        Login(other, "Vendor");
        await Check("/api/vendor/images/" + photo, 404);
        Login(vendor, "Vendor");
        await Upload("/api/vendor/images/product", null, 200, 1);
        await Check("/api/vendor/profile", 200, new { fullName = "Bob", phoneNumber = "+60123456780", isActive = false });
        await Check("/api/vendor/store", 200, new { storeName = "Shop", businessPhone = "+60123456780" });
        Login(admin, "Admin");
        var changed = await Check(path);
        Assert(changed.GetProperty("phoneNumber").GetString() == "+60123456780");
        Assert(changed.GetProperty("inventory").GetProperty("store").GetProperty("businessPhone").GetString() == "+60123456780");
        Login(other, "Vendor");
        var replacement = Guid.NewGuid().ToString("N") + "Bb!2";
        using var changedPassword = await client.PostAsJsonAsync("/api/vendor/password",
            new { currentPassword = password, newPassword = replacement });
        Assert(changedPassword.IsSuccessStatusCode);
        await Check(dashboard, 401);
        using var login = await client.PostAsJsonAsync("/api/auth/login", new { email = other.Email, password = replacement });
        Assert(login.IsSuccessStatusCode);
        await db.Entry(other).ReloadAsync();
        Login(admin, "Admin");
        await Check($"users/{other.Id}/status", 200, disable);
        Login(other, "Vendor");
        await Check(dashboard, 401);
        Login(admin, "Admin");
        Console.WriteLine("PASS seller isolation, dashboard, profile, store, images, product lifecycle and password change");
        if (args.Contains("--browser"))
        {
            var browser = new ProcessStartInfo("node")
            {
                UseShellExecute = false, RedirectStandardInput = true
            };
            browser.ArgumentList.Add(Path.Combine(AppContext.BaseDirectory, "../../../browser.cjs"));
            browser.Environment["COMMERCE_API_URL"] = url;
            using var runner = Process.Start(browser)!;
            await runner.StandardInput.WriteLineAsync(tokens.CreateToken(admin, ["Admin"]).AccessToken);
            runner.StandardInput.Close();
            await runner.WaitForExitAsync();
            Assert(runner.ExitCode == 0);
        }
    }
    finally
    {
        if (!host.HasExited) host.Kill();
        await host.WaitForExitAsync();
    }
}
finally
{
    // Only the unique, newly created fixture above is removed.
    await db.Database.EnsureDeletedAsync();
}
