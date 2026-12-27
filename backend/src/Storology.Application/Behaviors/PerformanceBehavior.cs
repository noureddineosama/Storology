using System.Diagnostics;
using Storology.Application.Common.Constants;

namespace Storology.Application.Behaviors;

public sealed class PerformanceBehavior
{
    public static bool IsSlow(Stopwatch stopwatch) =>
        stopwatch.ElapsedMilliseconds >= ApplicationConstants.SlowRequestThresholdMs;
}
