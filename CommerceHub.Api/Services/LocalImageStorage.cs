namespace CommerceHub.Api.Services;

// The database owns visibility. Only server-generated keys reach this boundary.
public interface IImageStorage
{
    Task WriteAsync(string key, byte[] content, CancellationToken ct);
    Stream? Open(string key);
    void Mark(string key);
    void Resolve(string key, bool referenced);
    IEnumerable<string> Pending(DateTime before);
}

public sealed class LocalImageStorage : IImageStorage
{
    private static readonly string[] Folders = ["products", "avatars", "logos", "banners"];
    private readonly string root;

    public LocalImageStorage(IConfiguration configuration, IWebHostEnvironment environment)
    {
        var configured = configuration["ImageStorage:Root"];
        if (string.IsNullOrWhiteSpace(configured))
            configured = Path.Combine(environment.ContentRootPath, "CommerceHubStorage");
        if (!Path.IsPathFullyQualified(configured))
            throw new InvalidOperationException("ImageStorage:Root must be an absolute directory for this host.");
        root = Path.GetFullPath(configured);
        foreach (var folder in Folders) Directory.CreateDirectory(Path.Combine(root, folder));
    }

    private string Folder(string folder)
    {
        if (!Folders.Contains(folder)) throw new InvalidDataException("Unknown image folder.");
        var path = Path.Combine(root, folder);
        if ((File.GetAttributes(path) & FileAttributes.ReparsePoint) != 0)
            throw new IOException("Linked image directories are not supported.");
        return path;
    }

    private string ResolvePath(string key)
    {
        var parts = key.Split('/');
        if (parts.Length != 2 || parts[1].Length != 36 ||
            !Guid.TryParseExact(parts[1][..32], "N", out _) || parts[1][32..] is not (".jpg" or ".png"))
            throw new InvalidDataException("Invalid image key.");
        return Path.Combine(Folder(parts[0]), parts[1]);
    }

    public async Task WriteAsync(string key, byte[] content, CancellationToken ct)
    {
        await using var file = new FileStream(ResolvePath(key), FileMode.CreateNew, FileAccess.Write,
            FileShare.None, 65536, FileOptions.Asynchronous | FileOptions.WriteThrough);
        await file.WriteAsync(content, ct);
    }

    public Stream? Open(string key)
    {
        var path = ResolvePath(key);
        try
        {
            if ((File.GetAttributes(path) & FileAttributes.ReparsePoint) != 0) return null;
            return new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.Read | FileShare.Delete,
                65536, FileOptions.Asynchronous | FileOptions.SequentialScan);
        }
        catch (FileNotFoundException) { return null; }
    }

    // Durable markers cover both sides of a replacement, including a process crash.
    public void Mark(string key)
    {
        using var marker = new FileStream(ResolvePath(key) + ".pending", FileMode.OpenOrCreate, FileAccess.Write);
    }

    public void Resolve(string key, bool referenced)
    {
        var path = ResolvePath(key);
        if (!referenced) File.Delete(path);
        File.Delete(path + ".pending");
    }

    public IEnumerable<string> Pending(DateTime before)
    {
        foreach (var folder in Folders)
        foreach (var marker in Directory.EnumerateFiles(Folder(folder), "*.pending"))
        {
            var name = Path.GetFileNameWithoutExtension(marker);
            if (name.Length == 36 && Guid.TryParseExact(name[..32], "N", out _) &&
                name[32..] is ".jpg" or ".png" && File.GetLastWriteTimeUtc(marker) < before)
                yield return folder + "/" + name;
        }
    }
}
