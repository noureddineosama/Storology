using Storology.Application.Common.Interfaces;
using Storology.Application.Common.Models;
using Storology.Domain.Primitives;
using Wolverine.EntityFrameworkCore;

namespace Storology.Infrastructure.Persistence;

/// <summary>
/// Single owner of transactional commit and Wolverine EF Core Outbox dispatch.
/// Domain entity changes and outgoing outbox messages commit together in one PostgreSQL transaction.
/// </summary>
public sealed class WolverineUnitOfWork(IDbContextOutbox<StorologyDbContext> outbox) : IUnitOfWork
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
