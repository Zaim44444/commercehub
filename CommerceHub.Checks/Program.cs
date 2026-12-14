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
    await db.Database.MigrateAsync();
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

        async Task Upload(string endpoint, byte[]? bytes, int expected)
        {
            using var body = new MultipartFormDataContent();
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
