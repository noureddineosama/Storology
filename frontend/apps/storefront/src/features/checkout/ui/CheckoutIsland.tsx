import { useEffect, useRef, useState } from 'react';
import { ApiError } from '@storology/api-client';
import { CustomSelect, formatEgp } from '@storology/ui';
import { browserApi } from '../../../shared/api';
import { type CartItem, clearCart, readCart } from '../../../shared/cart';
import { resolveProductImage } from '../../../shared/productImages';

const STEPS = ['السلة', 'البيانات والشحن', 'الدفع', 'التأكيد'] as const;

const GOVERNORATES = [
  'القاهرة', 'الجيزة', 'الإسكندرية', 'القليوبية', 'الدقهلية',
  'الشرقية', 'المنوفية', 'الغربية', 'بورسعيد', 'الإسماعيلية',
  'السويس', 'المنيا', 'أسيوط', 'الأقصر', 'أسوان'
];

const inputStyle: React.CSSProperties = {
  width: '100%',
  boxSizing: 'border-box',
  height: 48,
  padding: '0 14px',
  borderRadius: 14,
  border: '1px solid var(--sf-border, #D5DEDB)',
  background: 'var(--sf-surface-soft, #F9FBFA)',
  color: 'var(--sf-ink, #0C100F)',
  fontFamily: 'inherit',
  fontSize: 14
};

const labelStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 6,
  fontSize: 13.5,
  fontWeight: 500,
  color: 'var(--sf-ink, #0C100F)'
};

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

  const itemCount = items.reduce((acc, i) => acc + i.quantity, 0);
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
      checkoutIdemKey.current = crypto.randomUUID();
    } finally {
      setBusy(false);
    }
  };

  if (items.length === 0) {
    return (
      <section className="st-card" style={{ padding: '56px 24px', alignItems: 'center', textAlign: 'center', gap: 14 }}>
        <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700, color: 'var(--sf-ink, #0C100F)' }}>السلة فارغة</h1>
        <p style={{ margin: 0, fontSize: 15, color: 'var(--sf-muted, #55645E)' }}>أضف منتجات للسلة قبل إتمام الطلب.</p>
        <a href={`/store/${slug}`} className="st-btn st-btn-emerald" style={{ minHeight: 48, padding: '0 26px', marginTop: 6 }}>
          تصفّح المنتجات ←
        </a>
      </section>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      {/* Polished Theme-Aware 4-Step Progress Card */}
      <nav
        aria-label="خطوات الشراء"
        style={{
          background: 'var(--sf-surface, #FFFFFF)',
          border: '1px solid var(--sf-border, #E3E9E6)',
          borderRadius: 22,
          padding: '14px 20px',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
          gap: 10
        }}
      >
        {STEPS.map((label, idx) => {
          const done = idx < 1;
          const active = idx === 1;
          const inner = (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '10px 14px',
                borderRadius: 14,
                background: active ? 'var(--sf-accent-soft, #DEF5EA)' : 'transparent',
                border: `1px solid ${active ? 'var(--sf-accent-border, #B7E4D1)' : 'transparent'}`
              }}
            >
              <span
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 99,
                  flex: 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 13,
                  fontWeight: 700,
                  background: active || done ? 'var(--sf-accent, #0B6B4F)' : 'var(--sf-bg, #EEF2F0)',
                  color: active || done ? '#FFFFFF' : 'var(--sf-muted, #55645E)'
                }}
              >
                {done ? '✓' : idx + 1}
              </span>
              <span
                style={{
                  fontSize: 14,
                  fontWeight: active || done ? 600 : 500,
                  color: active || done ? 'var(--sf-ink, #0C100F)' : 'var(--sf-muted, #55645E)'
                }}
              >
                {label}
              </span>
            </div>
          );

          return idx === 0 ? (
            <a key={label} href={`/store/${slug}/cart`} style={{ textDecoration: 'none' }}>
              {inner}
            </a>
          ) : (
            <div key={label}>{inner}</div>
          );
        })}
      </nav>

      {/* Page Heading */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <h1 style={{ margin: 0, fontSize: 30, fontWeight: 700, color: 'var(--sf-ink, #0C100F)' }}>البيانات والشحن</h1>
        <p style={{ margin: 0, fontSize: 14.5, color: 'var(--sf-muted, #55645E)' }}>
          أدخل بيانات التواصل وعنوان التوصيل لإرسال طلبك بأمان وسرعة.
        </p>
      </div>

      {error && <div className="st-alert st-alert-danger" role="alert">{error}</div>}

      <div className="st-cart-layout">
        {/* Main Checkout Form */}
        <form onSubmit={handleSubmit} className="st-card" style={{ padding: '26px 28px', gap: 24 }}>
          {/* Section 1: Contact */}
          <section style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, paddingBottom: 12, borderBottom: '1px solid var(--sf-border, #E3E9E6)' }}>
              <span
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 10,
                  background: 'var(--sf-accent-soft, #DEF5EA)',
                  color: 'var(--sf-accent, #0B6B4F)',
                  fontSize: 13,
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                1
              </span>
              <h2 style={{ margin: 0, fontSize: 18.5, fontWeight: 600, color: 'var(--sf-ink, #0C100F)' }}>بيانات التواصل</h2>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
              <label style={labelStyle}>
                الاسم بالكامل *
                <input style={inputStyle} value={customerName} onChange={(e) => setCustomerName(e.target.value)} required minLength={3} placeholder="أحمد سامي" />
              </label>
              <label style={labelStyle}>
                رقم الموبايل المصري *
                <input dir="ltr" style={inputStyle} value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} required pattern="^01[0-9]{9}$" placeholder="01000000000" />
              </label>
              <label style={labelStyle}>
                رقم بديل (اختياري)
                <input dir="ltr" style={inputStyle} value={customerAltPhone} onChange={(e) => setCustomerAltPhone(e.target.value)} placeholder="01100000000" />
              </label>
              <label style={labelStyle}>
                البريد الإلكتروني (اختياري)
                <input dir="ltr" type="email" style={inputStyle} value={customerEmail} onChange={(e) => setCustomerEmail(e.target.value)} placeholder="name@example.com" />
              </label>
            </div>
          </section>

          {/* Section 2: Shipping Address */}
          <section style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, paddingBottom: 12, borderBottom: '1px solid var(--sf-border, #E3E9E6)' }}>
              <span
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 10,
                  background: 'var(--sf-accent-soft, #DEF5EA)',
                  color: 'var(--sf-accent, #0B6B4F)',
                  fontSize: 13,
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                2
              </span>
              <h2 style={{ margin: 0, fontSize: 18.5, fontWeight: 600, color: 'var(--sf-ink, #0C100F)' }}>عنوان الشحن</h2>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
              <div style={labelStyle}>
                <span>المحافظة *</span>
                <CustomSelect
                  value={governorate}
                  onChange={setGovernorate}
                  options={GOVERNORATES}
                  triggerStyle={{ minHeight: 48 }}
                />
              </div>
              <label style={labelStyle}>
                المنطقة / الحي
                <input style={inputStyle} value={area} onChange={(e) => setArea(e.target.value)} placeholder="المعادي" />
              </label>
              <label style={{ ...labelStyle, gridColumn: '1 / -1' }}>
                الشارع والعنوان التفصيلي *
                <input style={inputStyle} value={street} onChange={(e) => setStreet(e.target.value)} required minLength={3} placeholder="شارع 9، بجوار محطة المترو" />
              </label>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 12 }}>
              <label style={labelStyle}>
                العمارة
                <input style={inputStyle} value={building} onChange={(e) => setBuilding(e.target.value)} placeholder="12" />
              </label>
              <label style={labelStyle}>
                الدور
                <input style={inputStyle} value={floor} onChange={(e) => setFloor(e.target.value)} placeholder="4" />
              </label>
              <label style={labelStyle}>
                الشقة
                <input style={inputStyle} value={apartment} onChange={(e) => setApartment(e.target.value)} placeholder="15" />
              </label>
            </div>

            <label style={labelStyle}>
              ملاحظات التوصيل (اختياري)
              <input style={inputStyle} value={deliveryNotes} onChange={(e) => setDeliveryNotes(e.target.value)} placeholder="مثال: الاتصال قبل الوصول بنصف ساعة" />
            </label>
          </section>

          {/* Shipping & Payment Assurance Box */}
          <div
            style={{
              padding: '16px 18px',
              borderRadius: 18,
              border: '1px solid var(--sf-accent-border, #B7E4D1)',
              background: 'var(--sf-accent-soft, #DEF5EA)',
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              gap: 12,
              fontSize: 13.5,
              color: 'var(--sf-ink, #0C100F)'
            }}
          >
            <div>
              <strong>الشحن القياسي:</strong> {deliveryEta || '2 إلى 4 أيام عمل'} ({formatEgp(flatShippingFeePiasters)})
            </div>
            <div>
              <strong>الدفع:</strong> بطاقة بنكية · دفع إلكتروني آمن ومضمون
            </div>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="st-btn st-btn-emerald st-btn-full"
            style={{ minHeight: 52, fontSize: 15.5 }}
          >
            {busy ? 'جاري تأكيد الطلب وحجز المخزون...' : `تأكيد الطلب والمتابعة للدفع (${formatEgp(total)}) ←`}
          </button>
        </form>

        {/* Sticky Order Summary Card */}
        <aside style={{ position: 'sticky', top: 96 }}>
          <section className="st-card" style={{ padding: '24px 26px', gap: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ margin: 0, fontSize: 19, fontWeight: 600, color: 'var(--sf-ink, #0C100F)' }}>ملخص الطلب</h2>
              <a href={`/store/${slug}/cart`} style={{ fontSize: 13, fontWeight: 600, color: 'var(--sf-accent, #0B6B4F)', textDecoration: 'none' }}>
                تعديل السلة
              </a>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {items.map((i) => (
                <div key={i.variantId} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div
                    style={{
                      width: 52,
                      height: 52,
                      borderRadius: 12,
                      overflow: 'hidden',
                      border: '1px solid var(--sf-border, #E3E9E6)',
                      background: 'var(--sf-surface-soft, #FAFDFB)',
                      flex: 'none'
                    }}
                  >
                    <img
                      src={resolveProductImage(i.imageUrl, `${i.productSlug} ${i.productName}`)}
                      alt={i.productName}
                      style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                    />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--sf-ink, #0C100F)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {i.productName}
                    </div>
                    <div style={{ fontSize: 12.5, color: 'var(--sf-muted, #55645E)' }}>
                      {i.variantLabel} × {i.quantity}
                    </div>
                  </div>
                  <strong style={{ fontSize: 14.5, color: 'var(--sf-ink, #0C100F)', whiteSpace: 'nowrap' }}>
                    {formatEgp(i.unitPricePiasters * i.quantity)}
                  </strong>
                </div>
              ))}
            </div>

            <div style={{ borderTop: '1px solid var(--sf-border, #E3E9E6)', paddingTop: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14.5 }}>
                <span style={{ color: 'var(--sf-muted, #55645E)' }}>المنتجات ({itemCount})</span>
                <strong style={{ color: 'var(--sf-ink, #0C100F)' }}>{formatEgp(subtotal)}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14.5 }}>
                <span style={{ color: 'var(--sf-muted, #55645E)' }}>الشحن الثابت</span>
                <strong style={{ color: 'var(--sf-ink, #0C100F)' }}>{formatEgp(flatShippingFeePiasters)}</strong>
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '14px 16px',
                borderRadius: 16,
                background: 'var(--sf-accent-soft, #DEF5EA)',
                border: '1px solid var(--sf-accent-border, #B7E4D1)'
              }}
            >
              <span style={{ fontSize: 15, fontWeight: 600, color: 'var(--sf-ink, #0C100F)' }}>الإجمالي الكلي</span>
              <strong style={{ fontSize: 22, fontWeight: 700, color: 'var(--sf-accent, #0B6B4F)' }}>{formatEgp(total)}</strong>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
