using SkiaSharp;

namespace CommerceHub.Api.Services;

public static class ImageContent
{
    public const int Limit = 768 * 1024;

    public static byte[]? Normalize(IFormFile file)
    {
        if (file.Length is <= 0 or > Limit) return null;
        using var input = file.OpenReadStream();
        using var codec = SKCodec.Create(input);
        if (codec == null || codec.Info.Width is < 1 or > 3072 ||
            codec.Info.Height is < 1 or > 3072 || codec.FrameCount > 1) return null;

        var format = codec.EncodedFormat;
        if (!(format == SKEncodedImageFormat.Jpeg && file.ContentType == "image/jpeg" ||
              format == SKEncodedImageFormat.Png && file.ContentType == "image/png")) return null;

        using var pixels = new SKBitmap(codec.Info.Width, codec.Info.Height);
        if (codec.GetPixels(pixels.Info, pixels.GetPixels()) != SKCodecResult.Success) return null;
        using var encoded = pixels.Encode(format, 88);
        return encoded?.Size <= 2 * 1024 * 1024 ? encoded.ToArray() : null;
    }
}
