using Storology.Domain.Catalog;
using Storology.Domain.Catalog.Enums;
using Storology.Domain.Common;
using Storology.Domain.Customers;
using Storology.Domain.Idempotency;
using Storology.Domain.Merchants;
using Storology.Domain.Orders;
using Storology.Domain.Orders.Enums;
using Storology.Domain.Orders.Events;
using Storology.Domain.Payments;
using Storology.Domain.Payments.Enums;
using Storology.Domain.Payments.Events;
using Storology.Domain.Shipments;
using Storology.Domain.Shipments.Enums;
using Storology.Domain.Shipments.Events;
using Storology.Domain.Stores;
using Storology.Domain.Wallets;
using Storology.Domain.Wallets.Enums;
using Storology.Domain.ValueObjects;
using Xunit;

namespace Storology.Domain.Tests;

public sealed class DomainStateMachineAndRuleTests
{
    private static readonly DateTimeOffset Now = new(2026, 12, 27, 10, 0, 0, TimeSpan.Zero);

    private static Order CreateSampleOrder(out Guid storeId)
    {
        storeId = Guid.CreateVersion7();
        var item = OrderItem.Create(
            storeId,
            Guid.CreateVersion7(),
            Guid.CreateVersion7(),
            "تيشيرت قطن مصري",
            "L · أخضر",
            "BQ-TEE-01",
            35_000,
            2,
            220).Value;

        var address = new ShippingAddress("القاهرة", "المعادي", "شارع 9", "12", "3", "6", null);
        return Order.Create(storeId, "ST-1001", Guid.CreateVersion7(), [item], 6_000, address, Now).Value;
    }

    [Fact]
    public void Order_HappyPath_TransitionsFollowD06AndCalculateTotals()
    {
        var order = CreateSampleOrder(out _);
        Assert.Equal(70_000, order.SubtotalPiasters);
        Assert.Equal(6_000, order.ShippingFeePiasters);
        Assert.Equal(76_000, order.TotalPiasters);
        Assert.Equal(OrderStatus.PendingPayment, order.Status);
        Assert.Equal(PaymentStatus.Pending, order.PaymentStatus);

        var attemptId = Guid.CreateVersion7();
        var outcome = order.ApplyVerifiedPayment(attemptId, stockSecured: true, Now.AddMinutes(1));
        Assert.Equal(PaymentApplicationOutcome.ConfirmedNormal, outcome);
        Assert.Equal(OrderStatus.Confirmed, order.Status);
        Assert.Equal(PaymentStatus.Paid, order.PaymentStatus);
        Assert.False(order.NeedsRefund);

        Assert.True(order.StartProcessing(Now.AddMinutes(2)).IsSuccess);
        Assert.Equal(OrderStatus.Processing, order.Status);

        Assert.True(order.MarkShipped(Now.AddMinutes(3)).IsSuccess);
        Assert.Equal(OrderStatus.Shipped, order.Status);

        Assert.True(order.MarkCompleted(Now.AddMinutes(4)).IsSuccess);
        Assert.Equal(OrderStatus.Completed, order.Status);
    }

    [Fact]
    public void Order_InvalidTransitions_AreRejected()
    {
        var order = CreateSampleOrder(out _);

        Assert.True(order.StartProcessing(Now).IsFailure);
        Assert.True(order.MarkShipped(Now).IsFailure);
        Assert.True(order.MarkCompleted(Now).IsFailure);

        order.ApplyVerifiedPayment(Guid.CreateVersion7(), stockSecured: true, Now);
        Assert.True(order.MarkCompleted(Now).IsFailure);
        Assert.True(order.CancelExpired(Now).IsFailure);
    }

    [Fact]
    public void Order_LateFailureNeverDowngradesPaid()
    {
        var order = CreateSampleOrder(out _);
        order.ApplyVerifiedPayment(Guid.CreateVersion7(), stockSecured: true, Now);

        order.MarkPaymentFailed(Now.AddMinutes(5));

        Assert.Equal(PaymentStatus.Paid, order.PaymentStatus);
        Assert.Equal(OrderStatus.Confirmed, order.Status);
    }

    [Fact]
    public void Order_LateSuccessAfterCancelled_ReactivatesWhenStockAvailable_ElseFlagsNeedsRefund()
    {
        var orderWithStock = CreateSampleOrder(out _);
        Assert.True(orderWithStock.CancelExpired(Now.AddMinutes(20)).IsSuccess);
        Assert.Equal(OrderStatus.Cancelled, orderWithStock.Status);

        var outcome1 = orderWithStock.ApplyVerifiedPayment(Guid.CreateVersion7(), stockSecured: true, Now.AddMinutes(21));
        Assert.Equal(PaymentApplicationOutcome.ReactivatedFromCancelled, outcome1);
        Assert.Equal(OrderStatus.Confirmed, orderWithStock.Status);
        Assert.Equal(PaymentStatus.Paid, orderWithStock.PaymentStatus);
        Assert.False(orderWithStock.NeedsRefund);

        var orderNoStock = CreateSampleOrder(out _);
        Assert.True(orderNoStock.CancelExpired(Now.AddMinutes(20)).IsSuccess);

        var outcome2 = orderNoStock.ApplyVerifiedPayment(Guid.CreateVersion7(), stockSecured: false, Now.AddMinutes(21));
        Assert.Equal(PaymentApplicationOutcome.NeedsRefundOutOfStock, outcome2);
        Assert.Equal(OrderStatus.Cancelled, orderNoStock.Status);
        Assert.Equal(PaymentStatus.Paid, orderNoStock.PaymentStatus);
        Assert.True(orderNoStock.NeedsRefund);
    }

    [Fact]
    public void Order_SecondVerifiedSuccessOnPaidOrder_FlagsNeedsRefundWithoutCrashing()
    {
        var order = CreateSampleOrder(out _);
        var attempt1 = Guid.CreateVersion7();
        var attempt2 = Guid.CreateVersion7();

        Assert.Equal(PaymentApplicationOutcome.ConfirmedNormal, order.ApplyVerifiedPayment(attempt1, true, Now));
        Assert.Equal(PaymentApplicationOutcome.NeedsRefundDuplicatePayment, order.ApplyVerifiedPayment(attempt2, true, Now.AddMinutes(1)));
        Assert.True(order.NeedsRefund);
        Assert.Equal(attempt1, order.PrimaryPaymentAttemptId);
    }

    [Fact]
    public void PaymentAttempt_FailedCanTransitionToSucceededOnLateCallback_ButSucceededNeverReverts()
    {
        var attempt = PaymentAttempt.Create(Guid.CreateVersion7(), Guid.CreateVersion7(), "Fake", 76_000, "EGP", Now);
        attempt.MarkFailed("txn-1", "timeout", Now.AddMinutes(1));
        Assert.Equal(PaymentAttemptStatus.Failed, attempt.Status);

        attempt.MarkSucceeded("txn-1", Now.AddMinutes(2));
        Assert.Equal(PaymentAttemptStatus.Succeeded, attempt.Status);

        attempt.MarkFailed("txn-1", "late-fail", Now.AddMinutes(3));
        Assert.Equal(PaymentAttemptStatus.Succeeded, attempt.Status);
    }

    [Fact]
    public void Shipment_MustFollowStrictSequentialTransitions()
    {
        var shipment = Shipment.Create(Guid.CreateVersion7(), Guid.CreateVersion7(), "MSH-20261227-0001", "Mock Shipping", Now);
        Assert.Equal(ShipmentStatus.Created, shipment.Status);

        // Skipping PickedUp -> InTransit is rejected
        Assert.True(shipment.TransitionTo(ShipmentStatus.InTransit, Now.AddMinutes(1)).IsFailure);
        Assert.True(shipment.TransitionTo(ShipmentStatus.Delivered, Now.AddMinutes(1)).IsFailure);

        Assert.True(shipment.AdvanceNext(Now.AddMinutes(1)).IsSuccess);
        Assert.Equal(ShipmentStatus.PickedUp, shipment.Status);
        Assert.True(shipment.AdvanceNext(Now.AddMinutes(2)).IsSuccess);
        Assert.Equal(ShipmentStatus.InTransit, shipment.Status);
        Assert.True(shipment.AdvanceNext(Now.AddMinutes(3)).IsSuccess);
        Assert.Equal(ShipmentStatus.OutForDelivery, shipment.Status);
        Assert.True(shipment.AdvanceNext(Now.AddMinutes(4)).IsSuccess);
        Assert.Equal(ShipmentStatus.Delivered, shipment.Status);
        Assert.True(shipment.AdvanceNext(Now.AddMinutes(5)).IsFailure);
        Assert.Equal(5, shipment.Events.Count);
    }

    [Fact]
    public void Merchant_OtpLockoutAfterFiveFailedAttempts()
    {
        var merchant = Merchant.Create(Guid.CreateVersion7(), "owner@example.com", "مينا عازر", Now);
        merchant.IssueVerificationCode("HASH-123456", Now.AddMinutes(10));

        for (var i = 0; i < 4; i++)
        {
            var fail = merchant.VerifyCode(_ => false, Now.AddMinutes(1));
            Assert.True(fail.IsFailure);
            Assert.Equal("auth.otp_invalid", fail.Error.Code);
        }

        // 5th failure locks and invalidates the code
        var locked = merchant.VerifyCode(_ => false, Now.AddMinutes(1));
        Assert.True(locked.IsFailure);
        Assert.Equal("auth.otp_locked", locked.Error.Code);

        // Even the right code no longer works until a new one is issued
        var afterLock = merchant.VerifyCode(h => h == "HASH-123456", Now.AddMinutes(1));
        Assert.True(afterLock.IsFailure);
        Assert.Equal("auth.otp_missing", afterLock.Error.Code);
    }

    [Fact]
    public void StoreSlug_RejectsReservedAndSuggestsLatinForArabicNames()
    {
        Assert.True(StoreSlug.Create("api").IsFailure);
        Assert.True(StoreSlug.Create("admin").IsFailure);
        Assert.True(StoreSlug.Create("bayt-elqotn").IsSuccess);

        var suggested = StoreSlug.SuggestFromName("بيت القطن");
        Assert.True(StoreSlug.Create(suggested).IsSuccess);
    }

    [Fact]
    public void StoreWallet_DebitsOnePercentCommissionFromOrderTotal()
    {
        var storeId = Guid.CreateVersion7();
        var (wallet, seed) = StoreWallet.CreateWithSeedBalance(storeId, 10_000, Now);
        Assert.Equal(10_000, wallet.BalancePiasters);
        Assert.Equal(10_000, seed.BalanceAfterPiasters);

        var entry = wallet.DebitOrderCommission(Guid.CreateVersion7(), "ST-1001", 76_000, Now.AddMinutes(5));
        Assert.Equal(-760, entry.AmountPiasters);
        Assert.Equal(9_240, entry.BalanceAfterPiasters);
        Assert.Equal(9_240, wallet.BalancePiasters);
    }
}
