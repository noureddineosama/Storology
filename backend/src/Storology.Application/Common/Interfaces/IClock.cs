namespace Storology.Application.Common.Interfaces;

public interface IClock
{
    DateTimeOffset UtcNow { get; }
}
