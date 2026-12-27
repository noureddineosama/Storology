import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@storology/api-client';
import { Button, Card, Field, PageHeader, StatusBadge } from '@storology/ui';
import { api } from '../../../shared/api';

export function PaymentsPage() {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ['payment-settings'], queryFn: () => api.getPaymentSettings() });

  const [paymobCardEnabled, setPaymobCardEnabled] = useState(true);
  const [useFakeGateway, setUseFakeGateway] = useState(true);
  const [publicKey, setPublicKey] = useState('');
  const [secretKey, setSecretKey] = useState('');
  const [hmacSecret, setHmacSecret] = useState('');
  const [cardIntegrationId, setCardIntegrationId] = useState('');
  const [saved, setSaved] = useState(false);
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
      setSaved(true);
      setError(null);
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'تعذر حفظ إعدادات الدفع.')
  });

  if (isLoading || !data) return <div>جاري تحميل إعدادات الدفع...</div>;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <PageHeader
        icon={
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
            <path d="M3 6h18v12H3zM3 10h18M7 15h4" />
          </svg>
        }
        title="وسائل الدفع"
        subtitle="فعّل الدفع بالبطاقات واضبط مفاتيح Paymob Test Mode (الأسرار تُشفّر في الخادم)."
        actions={saved ? <StatusBadge label="تم الحفظ" variant="success" /> : undefined}
      />

      {error && <div className="st-alert st-alert-danger" role="alert">{error}</div>}

      <div className="st-two-col">
        <Card>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveMutation.mutate();
            }}
            style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 16, border: '1px solid var(--st-border)', borderRadius: 18 }}>
              <div>
                <div style={{ fontWeight: 600 }}>بطاقات الائتمان والخصم (Paymob Test Mode)</div>
                <div style={{ fontSize: 13, color: 'var(--st-muted)' }}>فيزا وماستركارد عبر صفحة دفع آمنة</div>
              </div>
              <Button type="button" variant={paymobCardEnabled ? 'mint' : 'outline'} onClick={() => setPaymobCardEnabled(!paymobCardEnabled)}>
                {paymobCardEnabled ? 'مفعّلة ✓' : 'تفعيل'}
              </Button>
            </div>

            {data.fakeGatewayAllowed && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 16, background: 'var(--st-warning-bg)', borderRadius: 18 }}>
                <div>
                  <div style={{ fontWeight: 600 }}>بوابة المحاكاة المحلية (Dev FakePaymentGateway)</div>
                  <div style={{ fontSize: 13 }}>ترسل Callback موقع بـ HMAC-SHA512 عبر نفس مسار التحقق الكامل (تطوير فقط)</div>
                </div>
                <input type="checkbox" checked={useFakeGateway} onChange={(e) => setUseFakeGateway(e.target.checked)} style={{ width: 20, height: 20 }} />
              </div>
            )}

            <Field label="Paymob Public Key" ltr value={publicKey} onChange={(e) => setPublicKey(e.target.value)} placeholder="egy_pk_test_..." />
            <Field
              label={`Paymob Secret Key ${data.hasSecretKey ? '(محفوظ ومشفّر — اتركه فارغًا للإبقاء عليه)' : ''}`}
              type="password"
              ltr
              value={secretKey}
              onChange={(e) => setSecretKey(e.target.value)}
              placeholder="egy_sk_test_..."
            />
            <Field
              label={`Paymob HMAC Secret ${data.hasHmacSecret ? '(محفوظ ومشفّر — اتركه فارغًا للإبقاء عليه)' : ''}`}
              type="password"
              ltr
              value={hmacSecret}
              onChange={(e) => setHmacSecret(e.target.value)}
            />
            <Field label="Card Integration ID" ltr value={cardIntegrationId} onChange={(e) => setCardIntegrationId(e.target.value)} />

            <div className="st-field">
              <label className="st-label">Webhook URL (للقراءة فقط)</label>
              <input className="st-input ltr" readOnly value={data.webhookUrl} />
            </div>

            <Button type="submit" variant="dark" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? 'جاري الحفظ...' : 'حفظ إعدادات الدفع'}
            </Button>
          </form>
        </Card>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Card dark>
            <h3>مثال العمولة (1%)</h3>
            <p style={{ color: 'var(--st-dark-muted)' }}>
              على طلب بقيمة <strong>760 ج.م</strong> (700 منتجات + 60 شحن)، تُخصم عمولة المنصة <strong>7.60 ج.م</strong> تلقائيًا من رصيد المحفظة عند تأكيد الدفع.
            </p>
          </Card>

          <Card>
            <h3 style={{ marginBottom: 8 }}>خارج نطاق الدورة الأولى</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 14, color: 'var(--st-muted)' }}>
              <div>• الدفع عند الاستالم (COD) — قريبًا في الدورة الثانية</div>
              <div>• المحافظ الإلكترونية (فودافون كاش وغيرها) — قريبًا في الدورة الثانية</div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
