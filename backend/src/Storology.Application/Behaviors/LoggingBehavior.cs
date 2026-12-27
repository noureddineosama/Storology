using System.Diagnostics;
using Storology.Application.Common.Diagnostics;

namespace Storology.Application.Behaviors;

public sealed class LoggingBehavior
{
    public static Activity? StartRequestActivity(string requestName) =>
        ApplicationDiagnostics.ActivitySource.StartActivity(requestName);
}
