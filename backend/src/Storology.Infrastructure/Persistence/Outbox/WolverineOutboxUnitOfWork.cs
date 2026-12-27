using Storology.Application.Common.Interfaces;
using Storology.Domain.Primitives;
using Wolverine.EntityFrameworkCore;

namespace Storology.Infrastructure.Persistence.Outbox;

/// <summary>
/// Transactional Outbox + Unit of Work implementation backed by Wolverine EF Core Outbox.
/// Domain entity changes and outgoing domain/integration events commit atomically in one PostgreSQL transaction.
/// </summary>
public sealed class WolverineOutboxUnitOfWork(IDbContextOutbox<StorologyDbContext> outbox) : IUnitOfWork
{
    public async Task PublishAsync<TMessage>(TMessage message, CancellationToken ct = default)
        where TMessage : class
    {
        await outbox.PublishAsync(message);
    }

    public async Task<int> CommitAsync(CancellationToken ct = default)
    {
        var dbContext = outbox.DbContext;
        var domainEvents = dbContext.ChangeTracker
            .Entries<AggregateRoot>()
            .SelectMany(e => e.Entity.PopDomainEvents())
            .ToList();

        foreach (var domainEvent in domainEvents)
        {
            await outbox.PublishAsync(domainEvent);
        }

        await outbox.SaveChangesAndFlushMessagesAsync(ct);
        return domainEvents.Count;
    }
}
