namespace Storology.Application.Common.Interfaces;

/// <summary>
/// Single owner of transactional commit and outbox message dispatch per command.
/// Repositories never call SaveChanges.
/// </summary>
public interface IUnitOfWork
{
    Task PublishAsync<TMessage>(TMessage message, CancellationToken ct = default) where TMessage : class;
    Task<int> CommitAsync(CancellationToken ct = default);
}
