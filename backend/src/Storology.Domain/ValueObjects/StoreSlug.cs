using System.Text;
using System.Text.RegularExpressions;
using Storology.Domain.Common;

namespace Storology.Domain.ValueObjects;

public sealed partial record StoreSlug
{
    public const int MinLength = 2;
    public const int MaxLength = 60;

    private static readonly HashSet<string> ReservedSlugs = new(StringComparer.OrdinalIgnoreCase)
    {
        "api", "admin", "dashboard", "login", "logout", "signup", "register",
        "auth", "s", "store", "stores", "hubs", "health", "ready", "live",
        "track", "tracking", "dev", "static", "assets", "uploads", "webhooks",
        "swagger", "openapi", "metrics", "www", "app", "storology"
    };

    private static readonly Dictionary<char, string> ArabicTransliteration = new()
    {
        ['ا'] = "a", ['أ'] = "a", ['إ'] = "e", ['آ'] = "a", ['ى'] = "a",
        ['ب'] = "b", ['ت'] = "t", ['ث'] = "th", ['ج'] = "g", ['ح'] = "h",
        ['خ'] = "kh", ['د'] = "d", ['ذ'] = "z", ['ر'] = "r", ['ز'] = "z",
        ['س'] = "s", ['ش'] = "sh", ['ص'] = "s", ['ض'] = "d", ['ط'] = "t",
        ['ظ'] = "z", ['ع'] = "a", ['غ'] = "gh", ['ف'] = "f", ['ق'] = "q",
        ['ك'] = "k", ['ل'] = "l", ['م'] = "m", ['ن'] = "n", ['ه'] = "h",
        ['ة'] = "a", ['و'] = "w", ['ؤ'] = "w", ['ي'] = "y", ['ئ'] = "y",
        ['ء'] = ""
    };

    public string Value { get; }

    private StoreSlug(string value) => Value = value;

    public static Result<StoreSlug> Create(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw))
        {
            return Error.Validation("slug.required", "Store slug is required.");
        }

        var normalized = raw.Trim().ToLowerInvariant();
        if (normalized.Length < MinLength || normalized.Length > MaxLength)
        {
            return Error.Validation("slug.length", $"Store slug must be between {MinLength} and {MaxLength} characters.");
        }

        if (!SlugPattern().IsMatch(normalized))
        {
            return Error.Validation("slug.format", "Store slug must use lowercase Latin letters, digits, and single hyphens only.");
        }

        if (ReservedSlugs.Contains(normalized))
        {
            return Error.Validation("slug.reserved", $"'{normalized}' is a reserved system slug.");
        }

        return new StoreSlug(normalized);
    }

    public static string SuggestFromName(string? name)
    {
        if (string.IsNullOrWhiteSpace(name))
        {
            return "my-store";
        }

        var sb = new StringBuilder();
        foreach (var ch in name.Trim().ToLowerInvariant())
        {
            if ((ch >= 'a' && ch <= 'z') || (ch >= '0' && ch <= '9'))
            {
                sb.Append(ch);
            }
            else if (ArabicTransliteration.TryGetValue(ch, out var latin))
            {
                sb.Append(latin);
            }
            else if (char.IsWhiteSpace(ch) || ch == '-' || ch == '_')
            {
                sb.Append('-');
            }
        }

        var collapsed = MultipleHyphensPattern().Replace(sb.ToString(), "-").Trim('-');
        if (collapsed.Length < MinLength || ReservedSlugs.Contains(collapsed))
        {
            return $"store-{Random.Shared.Next(1000, 9999)}";
        }

        return collapsed.Length > MaxLength ? collapsed[..MaxLength].TrimEnd('-') : collapsed;
    }

    [GeneratedRegex("^[a-z0-9]+(?:-[a-z0-9]+)*$")]
    private static partial Regex SlugPattern();

    [GeneratedRegex("-{2,}")]
    private static partial Regex MultipleHyphensPattern();
}

public sealed record ShippingAddress(
    string Governorate,
    string Area,
    string Street,
    string? Building,
    string? Floor,
    string? Apartment,
    string? DeliveryNotes);
