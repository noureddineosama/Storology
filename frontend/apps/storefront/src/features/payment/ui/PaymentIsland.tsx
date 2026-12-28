import { useCallback, useEffect, useState } from 'react';
import { ApiError, type StorefrontOrderStatusDto } from '@storology/api-client';
import { Button, Card, StatusBadge, Stepper, Timeline, formatEgp } from '@storology/ui';
import { browserApi } from '../../../shared/api';

export function PaymentIsland({ slug }: { slug: string }) {
  const [orderId, setOrderId] = useState<string | null>(null);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [isFakeMode, setIsFakeMode] = useState(false);
  const [status, setStatus] = useState<StorefrontOrderStatusDto | null>(null);
  const [busy, setBusy] = useState(false);
  const [waitingWebhook, setWaitingWebhook] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setOrderId(params.get('orderId'));
    setAttemptId(params.get('attemptId'));
    setIsFakeMode(params.get('mode') === 'fake');
  }, []);

  const fetchStatus = useCallback(async () => {
    if (!orderId) return;
    try {
      const data = await browserApi.getOrderStatus(slug, orderId);
      setStatus(data);
      if (data.paymentStatus === 'Paid' && data.trackingNumber) {
        setWaitingWebhook(false);
      } else if (data.paymentStatus === 'Failed') {
        setWaitingWebhook(false);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر قراءة حالة الدفع.');
    }
  }, [orderId, slug]);

  useEffect(() => {
    void fetchStatus();
    if (!orderId) return;
    const timer = window.setInterval(() => {
      void fetchStatus();
    }, 1500);
    return () => window.clearInterval(timer);
  }, [fetchStatus, orderId]);

  const triggerFakeOutcome = async (outcome: 'succeed' | 'fail' | 'pending') => {
    if (!attemptId) return;
    setBusy(true);
    setError(null);
    try {
      await browserApi.completeFakePayment(attemptId, outcome);
      if (outcome !== 'pending') {
        setWaitingWebhook(true);
      }
      await fetchStatus();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر إرسال إشعار الدفع.');
    } finally {
      setBusy(false);
    }
  };

  const handleRetry = async () => {
    if (!orderId) return;
    setBusy(true);
    setError(null);
    try {
      const res = await browserApi.initiatePayment(slug, orderId, crypto.randomUUID());
      window.location.href = res.checkoutUrl;
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر بدء محاولة دفع جديدة.');
    } finally {
      setBusy(false);
    }
  };

  if (!orderId) {
    return <div className="st-alert st-alert-danger">رقم الطلب غير موجود في الرابط.</div>;
  }

  const isPaid = status?.paymentStatus === 'Paid';
  const isFailed = status?.paymentStatus === 'Failed';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <Stepper steps={['السلة', 'بيانات الشحن', 'الدفع', 'تأكيد الطلب']} activeIndex={isPaid ? 3 : 2} />
      {error && <div className="st-alert st-alert-danger" role="alert">{error}</div>}

      <div className="st-two-col">
        <Card>
          {isPaid ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <StatusBadge label="تم الدفع وتأكيد الطلب ✓" variant="success" />
                <span className="ltr" style={{ fontWeight: 700 }}>{status.orderNumber}</span>
              </div>
              <h2>شكرًا لطلبك! تم تأكيد الدفع عبر الخادم</h2>
              {status.trackingNumber ? (
                <div
                  style={{
                    padding: '20px 24px',
                    borderRadius: 20,
                    background: 'linear-gradient(155deg, #FAFCFB 0%, #E7F5EE 100%)',
                    border: '1.5px solid #B7E4D1'
                  }}
                >
                  <div style={{ fontSize: 13, color: '#0B6B4F', fontWeight: 600 }}>رقم تتبع الشحنة</div>
                  <div dir="ltr" className="st-heading" style={{ fontSize: 26, color: '#0C100F', fontWeight: 700, marginTop: 4, textAlign: 'right' }}>
                    {status.trackingNumber}
                  </div>
                </div>
              ) : (
                <div className="st-alert st-alert-warning">جاري إنشاء رقم التتبع...</div>
              )}

              {status.trackingToken && (
                <a href={`/store/${slug}/track?token=${encodeURIComponent(status.trackingToken)}`} className="st-btn st-btn-emerald">
                  تابع شحنتك الآن ←
                </a>
              )}

              <Timeline items={status.timeline} />
            </div>
          ) : isFailed ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <StatusBadge label="فشل الدفع · في انتظار الدفع" variant="danger" />
              <h2>لم تكتمل عملية الدفع</h2>
              <p style={{ color: 'var(--st-muted)', margin: 0 }}>
                تم تحرير المخزون المحجوز ولم يتم إنشاء شحنة. يمكنك إعادة المحاولة الآن.
              </p>
              <Button variant="mint" onClick={handleRetry} disabled={busy}>
                {busy ? 'جاري إنشاء محاولة جديدة...' : 'حاول تاني ←'}
              </Button>
            </div>
          ) : waitingWebhook ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <StatusBadge label="جاري التحقق من الدفع..." variant="warning" />
              <h2>في انتظار تأكيد الخادم (Webhook)</h2>
              <p style={{ color: 'var(--st-muted)', margin: 0 }}>لا تدفع مرة أخرى — يتم التحقق من التوقيع والمبلغ وتحديث الطلب تلقائيًا.</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h2>إتمام الدفع</h2>
                <StatusBadge label={isFakeMode ? 'Dev FakePaymentGateway' : 'Paymob Test Mode'} variant="warning" />
              </div>

              {isFakeMode && attemptId ? (
                <div style={{ padding: 20, border: '2px dashed var(--st-dashed-border)', borderRadius: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <p style={{ margin: 0, fontSize: 14, color: 'var(--st-muted)' }}>
                    وضع المحاكاة المحلية (Development Only): كل زر يرسل Callback حقيقي موقّع بـ <strong>HMAC-SHA512</strong> عبر نفس مسار التحقق الكامل في الخادم.
                  </p>
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <Button variant="mint" disabled={busy} onClick={() => triggerFakeOutcome('succeed')}>
                      محاكاة نجاح الدفع ✓
                    </Button>
                    <Button variant="danger-soft" disabled={busy} onClick={() => triggerFakeOutcome('fail')}>
                      محاكاة فشل الدفع ✕
                    </Button>
                    <Button variant="outline" disabled={busy} onClick={() => triggerFakeOutcome('pending')}>
                      إرسال إشعار Pending
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="st-alert st-alert-warning">
                  جاري التحقق من حالة الدفع عبر الخادم...
                </div>
              )}
            </div>
          )}
        </Card>

        {status && (
          <Card>
            <h3 style={{ marginBottom: 12 }}>ملخص الطلب <span className="ltr">{status.orderNumber}</span></h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>المنتجات</span><span>{formatEgp(status.subtotalPiasters)}</span></div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>الشحن</span><span>{formatEgp(status.shippingFeePiasters)}</span></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: 18 }}>
                <span>الإجمالي</span>
                <span style={{ color: 'var(--st-primary)' }}>{formatEgp(status.totalPiasters)}</span>
              </div>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
