using System.Diagnostics;

namespace Storology.Application.Common.Diagnostics;

public static class ApplicationDiagnostics
{
    public const string ActivitySourceName = "Storology.Application";
    public static readonly ActivitySource ActivitySource = new(ActivitySourceName);
}
