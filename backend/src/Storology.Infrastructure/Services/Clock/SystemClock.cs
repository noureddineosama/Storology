using Storology.Application.Common.Interfaces;

namespace Storology.Infrastructure.Services.Clock;

public sealed class SystemClock : IClock
{
    public DateTimeOffset UtcNow => DateTimeOffset.UtcNow;
}
