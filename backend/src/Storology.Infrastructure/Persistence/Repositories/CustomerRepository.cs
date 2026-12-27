using Microsoft.EntityFrameworkCore;
using Storology.Application.Common.Interfaces;
using Storology.Domain.Entities;

namespace Storology.Infrastructure.Persistence.Repositories;

public sealed class CustomerRepository(StorologyDbContext db) : ICustomerRepository
{
    public Task<Customer?> FindByPhoneAsync(Guid storeId, string normalizedPhone, CancellationToken ct = default) =>
        db.Customers.FirstOrDefaultAsync(x => x.StoreId == storeId && x.Phone == normalizedPhone, ct);

    public void Add(Customer customer) => db.Customers.Add(customer);
}
