using Microsoft.Extensions.Hosting;
using Storology.Application.Common.Interfaces;
using Storology.Domain.Common;

namespace Storology.Infrastructure.Services.Storage;

public sealed class LocalFileStorageService(IHostEnvironment environment) : IFileStorageService
{
    private const long MaxBytes = 5 * 1024 * 1024; // 5 MB

    private static readonly HashSet<string> AllowedContentTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        "image/jpeg", "image/png", "image/webp"
    };

    public async Task<Result<string>> SaveImageAsync(
        Guid storeId,
        Stream content,
        string fileName,
        string contentType,
        long length,
        CancellationToken ct = default)
    {
        if (length <= 0 || length > MaxBytes)
        {
            return Error.Validation("upload.invalid_size", "حجم الصورة يجب أن يكون أقل من 5 ميجابايت.");
        }

        if (!AllowedContentTypes.Contains(contentType))
        {
            return Error.Validation("upload.invalid_type", "يُسمح فقط بصور JPG و PNG و WEBP.");
        }

        using var ms = new MemoryStream();
        await content.CopyToAsync(ms, ct);
        var bytes = ms.ToArray();

        var ext = DetectExtensionByMagicBytes(bytes);
        if (ext is null)
        {
            return Error.Validation("upload.invalid_signature", "ملف الصورة غير صالح.");
        }

        var uploadsRoot = Path.Combine(ResolveUploadsRoot(environment), storeId.ToString("N"));
        Directory.CreateDirectory(uploadsRoot);

        var safeFileName = $"{Guid.CreateVersion7():N}{ext}";
        var fullPath = Path.Combine(uploadsRoot, safeFileName);
        await File.WriteAllBytesAsync(fullPath, bytes, ct);

        return $"/uploads/{storeId:N}/{safeFileName}";
    }

    public static string ResolveUploadsRoot(IHostEnvironment environment)
    {
        var storagePath = Environment.GetEnvironmentVariable("STORAGE_PATH");
        return !string.IsNullOrWhiteSpace(storagePath)
            ? Path.Combine(storagePath, "uploads")
            : Path.Combine(environment.ContentRootPath, "uploads");
    }

    private static string? DetectExtensionByMagicBytes(byte[] bytes)
    {
        if (bytes.Length < 12) return null;

        if (bytes[0] == 0x89 && bytes[1] == 0x50 && bytes[2] == 0x4E && bytes[3] == 0x47)
            return ".png";

        if (bytes[0] == 0xFF && bytes[1] == 0xD8 && bytes[2] == 0xFF)
            return ".jpg";

        if (bytes[0] == 0x52 && bytes[1] == 0x49 && bytes[2] == 0x46 && bytes[3] == 0x46 &&
            bytes[8] == 0x57 && bytes[9] == 0x45 && bytes[10] == 0x42 && bytes[11] == 0x50)
            return ".webp";

        return null;
    }
}
