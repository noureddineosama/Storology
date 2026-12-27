using Storology.Application.Common.Interfaces;

namespace Storology.Application.Behaviors;

public interface ITransactionalCommand;

public sealed class TransactionBehavior(IUnitOfWork unitOfWork)
{
    public Task<int> CommitAsync(CancellationToken ct = default) => unitOfWork.CommitAsync(ct);
}
