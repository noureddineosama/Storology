import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@storology/api-client';
import { api } from '../../../shared/api';

export function PaymentsPage({ embedded = false }: { embedded?: boolean } = {}) {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['payment-settings'],
    queryFn: () => api.getPaymentSettings()
  });

  const [paymobCardEnabled, setPaymobCardEnabled] = useState(true);
  const [useFakeGateway, setUseFakeGateway] = useState(true);
  const [publicKey, setPublicKey] = useState('');
  const [secretKey, setSecretKey] = useState('');
  const [hmacSecret, setHmacSecret] = useState('');
  const [cardIntegrationId, setCardIntegrationId] = useState('');
  const [showSecretKey, setShowSecretKey] = useState(false);
  const [showHmacSecret, setShowHmacSecret] = useState(false);
  const [goodsEgp, setGoodsEgp] = useState('700');
  const [shipEgp, setShipEgp] = useState('60');
  const [copiedMsg, setCopiedMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!data) return;
    setPaymobCardEnabled(data.paymobCardEnabled);
    setUseFakeGateway(data.useFakeGateway);
    setPublicKey(data.publicKey ?? '');
    setCardIntegrationId(data.cardIntegrationId ?? '');
  }, [data]);

  const saveMutation = useMutation({
    mutationFn: () =>
      api.updatePaymentSettings({
        paymobCardEnabled,
        useFakeGateway,
        publicKey: publicKey || null,
        secretKey: secretKey || null,
        hmacSecret: hmacSecret || null,
        cardIntegrationId: cardIntegrationId || null
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['payment-settings'] });
      setSecretKey('');
      setHmacSecret('');
      setStatusMsg('تم حفظ إعدادات الدفع بنجاح');
      setError(null);
    },
    onError: (err) => {
      setStatusMsg('');
      setError(err instanceof ApiError ? err.message : 'تعذر حفظ إعدادات الدفع.');
    }
  });

  if (isLoading || !data) {
    return <div style={{ color: '#5B6964', padding: '1.5rem' }}>جاري تحميل إعدادات الدفع...</div>;
  }

  const filledKeys = [
    publicKey.trim().length > 0,
    secretKey.trim().length > 0 || data.hasSecretKey,
    hmacSecret.trim().length > 0 || data.hasHmacSecret,
    cardIntegrationId.trim().length > 0
  ].filter(Boolean).length;

  const orderTotal = (Number(goodsEgp) || 0) + (Number(shipEgp) || 0);
  const commissionFee = (orderTotal / 100).toFixed(2);

  const handleCopyWebhook = () => {
    if (!navigator.clipboard) {
      setCopiedMsg('حدد الرابط وانسخه يدويًا');
      return;
    }
    navigator.clipboard.writeText(data.webhookUrl).then(
      () => {
        setCopiedMsg('تم نسخ الرابط');
        window.setTimeout(() => setCopiedMsg(''), 2500);
      },
      () => setCopiedMsg('حدد الرابط وانسخه يدويًا')
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, minWidth: 0 }}>
      {!embedded && (
        <header style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <h1 style={{ margin: 0, fontSize: 30, fontWeight: 600 }}>وسائل الدفع</h1>
            <p style={{ margin: 0, fontSize: 14, color: '#56615d' }}>
              فعّل الدفع بالبطاقات واضبط مفاتيح Paymob Test Mode (الأسرار تُشفَّر في الخادم).
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span
              style={{
                padding: '10px 16px',
                borderRadius: 22,
                background: '#fdf0cf',
                color: '#6e4c00',
                fontSize: 13,
                fontWeight: 600
              }}
            >
              وضع الاختبار
            </span>
          </div>
        </header>
      )}

      {error && (
        <div className="st-alert st-alert-danger" role="alert">
          {error}
        </div>
      )}

      {/* Two-Column Body */}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: 20 }}>
        {/* Main Form Column */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setError(null);
            saveMutation.mutate();
          }}
          style={{ flex: '999 1 560px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 16 }}
        >
          {/* Card 1: Credit/Debit Cards Toggle */}
          <section
            style={{
              padding: 22,
              borderRadius: 24,
              background: '#fff',
              border: `2px solid ${paymobCardEnabled ? '#66e3b4' : '#e1e8e5'}`,
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 16
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <span
                style={{
                  width: 56,
                  height: 56,
                  flex: 'none',
                  borderRadius: 18,
                  background: '#dff5ec',
                  color: '#0b6b4f',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <svg aria-hidden="true" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                  <rect x="3" y="5" width="18" height="14" rx="2" />
                  <path d="M3 10h18M7 15h3" />
                </svg>
              </span>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>بطاقات الائتمان والخصم</h2>
                <span style={{ fontSize: 13, color: '#56615d' }}>فيزا وماستركارد عبر صفحة دفع آمنة</span>
              </div>
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 44, fontSize: 14, fontWeight: 600, cursor: 'pointer' }}>
              {paymobCardEnabled ? 'مفعّلة' : 'متوقفة'}
              <input
                className="st-pay-sw"
                type="checkbox"
                role="switch"
                aria-label="تفعيل الدفع بالبطاقات"
                checked={paymobCardEnabled}
                onChange={(e) => {
                  setPaymobCardEnabled(e.target.checked);
                  setStatusMsg('');
                }}
              />
            </label>
          </section>

          {/* Card 2: Dev FakePaymentGateway Toggle */}
          {data.fakeGatewayAllowed && (
            <section
              style={{
                padding: '18px 22px',
                borderRadius: 20,
                background: '#fdf3da',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 16
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <h2 style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>بوابة المحاكاة المحلية (Dev FakePaymentGateway)</h2>
                <span style={{ fontSize: 13, color: '#6e4c00' }}>
                  ترسل Callback موقع بـ HMAC-SHA512 عبر نفس مسار التحقق الكامل (تطوير فقط)
                </span>
              </div>
              <input
                className="st-pay-sw"
                type="checkbox"
                role="switch"
                aria-label="تفعيل بوابة المحاكاة"
                checked={useFakeGateway}
                onChange={(e) => {
                  setUseFakeGateway(e.target.checked);
                  setStatusMsg('');
                }}
              />
            </section>
          )}

          {/* Card 3: Paymob Keys */}
          <section style={{ padding: 22, borderRadius: 24, background: '#fff', display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>مفاتيح Paymob</h2>
              <span style={{ fontSize: 13, color: '#56615d' }}>{filledKeys} من 4 حقول مكتوبة</span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 14 }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 500 }}>
                Public Key
                <input
                  className="st-pay-input"
                  dir="ltr"
                  type="text"
                  autoComplete="off"
                  placeholder="egy_pk_test_..."
                  value={publicKey}
                  onChange={(e) => { setPublicKey(e.target.value); setStatusMsg(''); }}
                />
              </label>

              <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 500 }}>
                Card Integration ID
                <input
                  className="st-pay-input"
                  dir="ltr"
                  type="text"
                  inputMode="numeric"
                  value={cardIntegrationId}
                  onChange={(e) => { setCardIntegrationId(e.target.value); setStatusMsg(''); }}
                />
              </label>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label htmlFor="paymob-sk" style={{ fontSize: 13, fontWeight: 500 }}>
                Secret Key {data.hasSecretKey ? '(محفوظ ومشفّر — اتركه فارغًا للإبقاء عليه)' : ''}
              </label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  id="paymob-sk"
                  className="st-pay-input"
                  dir="ltr"
                  type={showSecretKey ? 'text' : 'password'}
                  autoComplete="off"
                  placeholder="egy_sk_test_..."
                  value={secretKey}
                  onChange={(e) => { setSecretKey(e.target.value); setStatusMsg(''); }}
                />
                <button
                  type="button"
                  onClick={() => setShowSecretKey((v) => !v)}
                  style={{
                    flex: 'none',
                    minWidth: 76,
                    borderRadius: 14,
                    border: '1px solid #d5ddda',
                    background: '#fff',
                    color: '#111615',
                    fontFamily: 'inherit',
                    fontSize: 13,
                    cursor: 'pointer'
                  }}
                >
                  {showSecretKey ? 'إخفاء' : 'إظهار'}
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label htmlFor="paymob-hmac" style={{ fontSize: 13, fontWeight: 500 }}>
                HMAC Secret {data.hasHmacSecret ? '(محفوظ ومشفّر — اتركه فارغًا للإبقاء عليه)' : ''}
              </label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  id="paymob-hmac"
                  className="st-pay-input"
                  dir="ltr"
                  type={showHmacSecret ? 'text' : 'password'}
                  autoComplete="off"
                  value={hmacSecret}
                  onChange={(e) => { setHmacSecret(e.target.value); setStatusMsg(''); }}
                />
                <button
                  type="button"
                  onClick={() => setShowHmacSecret((v) => !v)}
                  style={{
                    flex: 'none',
                    minWidth: 76,
                    borderRadius: 14,
                    border: '1px solid #d5ddda',
                    background: '#fff',
                    color: '#111615',
                    fontFamily: 'inherit',
                    fontSize: 13,
                    cursor: 'pointer'
                  }}
                >
                  {showHmacSecret ? 'إخفاء' : 'إظهار'}
                </button>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label htmlFor="paymob-wh" style={{ fontSize: 13, fontWeight: 500 }}>Webhook URL (للقراءة فقط)</label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  id="paymob-wh"
                  className="st-pay-input"
                  dir="ltr"
                  type="text"
                  readOnly
                  value={data.webhookUrl}
                />
                <button
                  type="button"
                  onClick={handleCopyWebhook}
                  style={{
                    flex: 'none',
                    minWidth: 76,
                    borderRadius: 14,
                    border: 0,
                    background: '#dff5ec',
                    color: '#0b6b4f',
                    fontFamily: 'inherit',
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  نسخ
                </button>
              </div>
              {copiedMsg && <span role="status" style={{ fontSize: 13, color: '#0b6b4f' }}>{copiedMsg}</span>}
            </div>
          </section>

          {/* Card 4: Save Action Bar */}
          <div style={{ padding: '14px 18px', borderRadius: 22, background: '#fff', display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <span role="status" style={{ fontSize: 13, color: '#0b6b4f', fontWeight: 500 }}>{statusMsg}</span>
            <button
              type="submit"
              disabled={saveMutation.isPending}
              style={{
                marginInlineStart: 'auto',
                height: 50,
                padding: '0 40px',
                border: 0,
                borderRadius: 25,
                background: '#0c100f',
                color: '#fff',
                fontFamily: 'inherit',
                fontSize: 14,
                fontWeight: 600,
                cursor: saveMutation.isPending ? 'not-allowed' : 'pointer',
                opacity: saveMutation.isPending ? 0.7 : 1
              }}
            >
              {saveMutation.isPending ? 'جاري الحفظ...' : 'حفظ إعدادات الدفع'}
            </button>
          </div>
        </form>

        {/* Aside Column: Interactive 1% Commission Calculator + Coming Soon */}
        <aside style={{ flex: '1 1 320px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <section style={{ padding: 24, borderRadius: 26, background: '#F5F7F6', color: '#0C100F', border: '1px solid #E3E9E6', display: 'flex', flexDirection: 'column', gap: 14 }}>
            <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>حاسبة العمولة (1%)</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10 }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, color: '#55645E' }}>
                المنتجات (ج.م)
                <input
                  className="st-pay-input"
                  style={{ background: '#FFFFFF' }}
                  dir="ltr"
                  type="number"
                  min="0"
                  value={goodsEgp}
                  onChange={(e) => setGoodsEgp(e.target.value)}
                />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, color: '#55645E' }}>
                الشحن (ج.م)
                <input
                  className="st-pay-input"
                  style={{ background: '#FFFFFF' }}
                  dir="ltr"
                  type="number"
                  min="0"
                  value={shipEgp}
                  onChange={(e) => setShipEgp(e.target.value)}
                />
              </label>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: '#55645E' }}>
              <span>قيمة الطلب</span>
              <strong style={{ color: '#0C100F' }}>{orderTotal} ج.م</strong>
            </div>
            <div style={{ borderTop: '1px solid #E3E9E6', paddingTop: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 13, color: '#55645E' }}>عمولة المنصة</span>
              <strong style={{ fontSize: 30, fontWeight: 600, color: '#0B6B4F', lineHeight: 1.2 }}>{commissionFee} ج.م</strong>
            </div>
            <p style={{ margin: 0, fontSize: 13, lineHeight: 1.8, color: '#55645E' }}>
              تُخصم تلقائيًا من رصيد المحفظة عند تأكيد الدفع.
            </p>
          </section>

          <section style={{ padding: 22, borderRadius: 24, background: '#fff', display: 'flex', flexDirection: 'column', gap: 12 }}>
            <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>قريبًا في الدورة الثانية</h2>
            <div style={{ padding: 14, borderRadius: 16, border: '1px dashed #c3cdc9', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: 13 }}>الدفع عند الاستلام (COD)</span>
              <span style={{ flex: 'none', padding: '4px 10px', borderRadius: 12, background: '#eef2f0', fontSize: 13, color: '#46504d' }}>قريبًا</span>
            </div>
            <div style={{ padding: 14, borderRadius: 16, border: '1px dashed #c3cdc9', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: 13 }}>المحافظ الإلكترونية (فودافون كاش وغيرها)</span>
              <span style={{ flex: 'none', padding: '4px 10px', borderRadius: 12, background: '#eef2f0', fontSize: 13, color: '#46504d' }}>قريبًا</span>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
