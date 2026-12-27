using Storology.Common;

namespace Storology.Application.Common.Errors;

public static class ApplicationErrors
{
    public static readonly Error StoreNotFound = Error.NotFound("store.not_found", "المتجر غير موجود.");
    public static readonly Error ProductNotFound = Error.NotFound("product.not_found", "المنتج غير موجود.");
    public static readonly Error OrderNotFound = Error.NotFound("order.not_found", "الطلب غير موجود.");
    public static readonly Error ShipmentNotFound = Error.NotFound("shipment.not_found", "الشحنة غير موجودة في متجرك.");
    public static readonly Error InsufficientStock = Error.Conflict("stock.insufficient", "الكمية المطلوبة غير متوفرة في المخزون حاليًا.");
    public static readonly Error IdempotencyMismatch = Error.Conflict("idempotency.mismatch", "تم استخدام نفس مفتاح العملية (Idempotency-Key) مع بيانات مختلفة.");
    public static readonly Error InvalidSignature = Error.Unauthorized("payment.invalid_signature", "توقيع إشعار الدفع غير صالح.");
    public static readonly Error Forbidden = Error.Forbidden("auth.forbidden", "غير مصرح لك بتنفيذ هذه العملية.");
}
