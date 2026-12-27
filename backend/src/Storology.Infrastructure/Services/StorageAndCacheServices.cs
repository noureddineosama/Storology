using Microsoft.Extensions.Caching.Hybrid;
using Microsoft.Extensions.Hosting;
using Storology.Application.Common.Interfaces;
using Storology.Application.Common.Models;
using Storology.Common;

namespace Storology.Infrastructure.Services;

public sealed class MockShippingProvider(IShipmentRepository shipments, IClock clock) : IShippingProvider
{
    public string CarrierName => "Mock Shipping";

    public Task<string> CreateTrackingNumberAsync(Guid storeId, Guid orderId, CancellationToken ct = default)
    {
        var today = DateOnly.FromDateTime(clock.UtcNow.UtcDateTime);
        return shipments.GenerateNextTrackingNumberAsync(today, ct);
    }
}

public sealed class HybridCatalogCacheInvalidator(HybridCache cache) : ICatalogCacheInvalidator
{
    public async Task InvalidateStoreAsync(Guid storeId, string slug, CancellationToken ct = default)
    {
        await cache.RemoveByTagAsync($"store:{storeId:N}", ct);
        await cache.RemoveAsync($"storefront:catalog:{storeId:N}", ct);
    }
}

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
            return Error.Validation("upload.invalid_size", "ط­ط¬ظ… ط§ظ„طµظˆط±ط© ظٹط¬ط¨ ط£ظ† ظٹظƒظˆظ† ط£ظ‚ظ„ ظ…ظ† 5 ظ…ظٹط¬ط§ط¨ط§ظٹطھ.");
        }

        if (!AllowedContentTypes.Contains(contentType))
        {
            return Error.Validation("upload.invalid_type", "ظٹظڈط³ظ…ط­ ظپظ‚ط· ط¨طµظˆط± JPG ظˆ PNG ظˆ WEBP.");
        }

        using var ms = new MemoryStream();
        await content.CopyToAsync(ms, ct);
        var bytes = ms.ToArray();

        var ext = DetectExtensionByMagicBytes(bytes);
        if (ext is null)
        {
            return Error.Validation("upload.invalid_signature", "ظ…ظ„ظپ ط§ظ„طµظˆط±ط© ط؛ظٹط± طµط§ظ„ط­.");
        }

        var uploadsRoot = Path.Combine(environment.ContentRootPath, "uploads", storeId.ToString("N"));
        Directory.CreateDirectory(uploadsRoot);

        var safeFileName = $"{Guid.CreateVersion7():N}{ext}";
        var fullPath = Path.Combine(uploadsRoot, safeFileName);
        await File.WriteAllBytesAsync(fullPath, bytes, ct);

        return $"/uploads/{storeId:N}/{safeFileName}";
    }

    private static string? DetectExtensionByMagicBytes(byte[] bytes)
    {
        if (bytes.Length < 12) return null;

        // PNG: 89 50 4E 47 0D 0A 1A 0A
        if (bytes[0] == 0x89 && bytes[1] == 0x50 && bytes[2] == 0x4E && bytes[3] == 0x47)
            return ".png";

        // JPEG: FF D8 FF
        if (bytes[0] == 0xFF && bytes[1] == 0xD8 && bytes[2] == 0xFF)
            return ".jpg";

        // WEBP: RIFF....WEBP
        if (bytes[0] == 0x52 && bytes[1] == 0x49 && bytes[2] == 0x46 && bytes[3] == 0x46 &&
            bytes[8] == 0x57 && bytes[9] == 0x45 && bytes[10] == 0x42 && bytes[11] == 0x50)
            return ".webp";

        return null;
    }
}
