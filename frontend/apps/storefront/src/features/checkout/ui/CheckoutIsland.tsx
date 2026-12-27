import { useEffect, useRef, useState } from 'react';
import { ApiError } from '@storology/api-client';
import { Button, Card, EmptyState, Field, Stepper, formatEgp } from '@storology/ui';
import { browserApi } from '../../../shared/api';
import { type CartItem, clearCart, readCart } from '../../../shared/cart';

export function CheckoutIsland({
  storeId,
  slug,
  flatShippingFeePiasters,
  deliveryEta
}: {
  storeId: string;
  slug: string;
  flatShippingFeePiasters: number;
  deliveryEta: string;
}) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAltPhone, setCustomerAltPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [governorate, setGovernorate] = useState('القاهرة');
  const [area, setArea] = useState('');
  const [street, setStreet] = useState('');
  const [building, setBuilding] = useState('');
  const [floor, setFloor] = useState('');
  const [apartment, setApartment] = useState('');
  const [deliveryNotes, setDeliveryNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const checkoutIdemKey = useRef<string>(crypto.randomUUID());

  useEffect(() => {
    setItems(readCart(storeId));
  }, [storeId]);

  const subtotal = items.reduce((acc, i) => acc + i.unitPricePiasters * i.quantity, 0);
  const total = subtotal + flatShippingFeePiasters;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const order = await browserApi.checkout(slug, checkoutIdemKey.current, {
        items: items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
        customerName,
        customerPhone,
        customerAltPhone: customerAltPhone || null,
        customerEmail: customerEmail || null,
        governorate,
        area,
        street,
        building: building || null,
        floor: floor || null,
        apartment: apartment || null,
        deliveryNotes: deliveryNotes || null
      });

      const pay = await browserApi.initiatePayment(slug, order.orderId, crypto.randomUUID());
      clearCart(storeId);
      window.location.href = pay.checkoutUrl;
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر إتمام الطلب. حاول مرة أخرى.');
      // If stock or validation failed, allow a fresh key on next edit
      checkoutIdemKey.current = crypto.randomUUID();
    } finally {
      setBusy(false);
    }
  };

  if (items.length === 0) {
    return (
      <EmptyState
        title="السلة فارغة"
        description="أضف منتجات للسلة قبل إتمام الطلب."
        action={<a href={`/s/${slug}`} className="st-btn st-btn-mint">تصفّح المنتجات</a>}
      />
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <Stepper steps={['السلة', 'بيانات الشحن', 'الدفع', 'تأكيد الطلب']} activeIndex={1} />
      {error && <div className="st-alert st-alert-danger" role="alert">{error}</div>}

      <div className="st-two-col">
        <Card>
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <h2>بيانات التواصل</h2>
            <Field label="الاسم بالكامل *" value={customerName} onChange={(e) => setCustomerName(e.target.value)} required minLength={3} placeholder="أحمد سامي" />
            <Field label="رقم الموبايل المصري *" ltr value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} required pattern="^01[0-9]{9}$" placeholder="01000000000" />
            <Field label="رقم بديل (اختياري)" ltr value={customerAltPhone} onChange={(e) => setCustomerAltPhone(e.target.value)} />
            <Field label="البريد الإلكتروني (اختياري)" type="email" ltr value={customerEmail} onChange={(e) => setCustomerEmail(e.target.value)} />

            <h2 style={{ marginTop: 8 }}>عنوان الشحن</h2>
            <Field label="المحافظة *" value={governorate} onChange={(e) => setGovernorate(e.target.value)} required />
            <Field label="المنطقة / الحي" value={area} onChange={(e) => setArea(e.target.value)} placeholder="المعادي" />
            <Field label="الشارع *" value={street} onChange={(e) => setStreet(e.target.value)} required minLength={3} placeholder="شارع 9" />
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
              <Field label="العمارة" value={building} onChange={(e) => setBuilding(e.target.value)} />
              <Field label="الدور" value={floor} onChange={(e) => setFloor(e.target.value)} />
              <Field label="الشقة" value={apartment} onChange={(e) => setApartment(e.target.value)} />
            </div>
            <Field label="ملاحظات التوصيل" value={deliveryNotes} onChange={(e) => setDeliveryNotes(e.target.value)} />

            <div style={{ padding: 14, borderRadius: 16, border: '1px solid var(--st-border)', background: 'var(--st-bg)' }}>
              <strong>طريقة الشحن:</strong> شحن قياسي ({deliveryEta}) — {formatEgp(flatShippingFeePiasters)}<br />
              <strong>طريقة الدفع:</strong> بطاقة ائتمان / خصم (Paymob Test Mode)
            </div>

            <Button type="submit" variant="mint" fullWidth disabled={busy}>
              {busy ? 'جاري تأكيد الطلب وحجز المخزون...' : `تأكيد الطلب والمتابعة للدفع (${formatEgp(total)}) ←`}
            </Button>
          </form>
        </Card>

        <Card>
          <h2 style={{ marginBottom: 14 }}>ملخص الطلب</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {items.map((i) => (
              <div key={i.variantId} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}>
                <span>{i.productName} ({i.variantLabel}) × {i.quantity}</span>
                <span>{formatEgp(i.unitPricePiasters * i.quantity)}</span>
              </div>
            ))}
            <div style={{ borderTop: '1px solid var(--st-border)', paddingTop: 10, display: 'flex', justifyContent: 'space-between' }}>
              <span>المنتجات</span>
              <span>{formatEgp(subtotal)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span>الشحن</span>
              <span>{formatEgp(flatShippingFeePiasters)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: 20 }}>
              <span>الإجمالي</span>
              <span style={{ color: 'var(--st-primary)' }}>{formatEgp(total)}</span>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
