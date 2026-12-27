import { useCallback, useEffect, useState } from 'react';
import { HubConnectionBuilder, LogLevel } from '@microsoft/signalr';
import { ApiError, type PublicTrackingDto } from '@storology/api-client';
import { Button, Card, Field, StatusBadge, Stepper, Timeline, formatEgp, shipmentStatusLabel } from '@storology/ui';
import { PUBLIC_API_URL, browserApi } from '../../../shared/api';

const STEPS = ['Created', 'PickedUp', 'InTransit', 'OutForDelivery', 'Delivered'];
const STEP_LABELS = ['تم إنشاء الشحنة', 'استلمتها شركة الشحن', 'في الطريق', 'خرجت للتسليم', 'تم التسليم'];

export function TrackingIsland({ slug }: { slug: string }) {
  const [token, setToken] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [phone, setPhone] = useState('');
  const [tracking, setTracking] = useState<PublicTrackingDto | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get('token');
    if (t) setToken(t);
  }, []);

  const loadTracking = useCallback(async (tok: string) => {
    try {
      const data = await browserApi.getPublicTracking(slug, tok);
      setTracking(data);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر تحميل بيانات الشحنة.');
    }
  }, [slug]);

  useEffect(() => {
    if (!token) return;
    void loadTracking(token);

    const conn = new HubConnectionBuilder()
      .withUrl(`${PUBLIC_API_URL}/hubs/tracking?token=${encodeURIComponent(token)}`)
      .withAutomaticReconnect()
      .configureLogging(LogLevel.Warning)
      .build();

    conn.on('ShipmentStatusChanged', () => void loadTracking(token));
    conn.on('PaymentStatusChanged', () => void loadTracking(token));
    conn.onreconnected(() => void loadTracking(token));
    void conn.start().catch(() => {});

    return () => {
      void conn.stop();
    };
  }, [token, loadTracking]);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await browserApi.lookupTracking(slug, code, phone);
      setToken(res.trackingToken);
      window.history.replaceState({}, '', `/s/${slug}/track?token=${encodeURIComponent(res.trackingToken)}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'لم نجد طلبًا بهذه البيانات.');
    } finally {
      setBusy(false);
    }
  };

  if (!token || !tracking) {
    return (
      <div style={{ maxWidth: 520, margin: '24px auto' }}>
        <Card>
          <h1 style={{ marginBottom: 8 }}>فين طلبك؟</h1>
          <p style={{ color: 'var(--st-muted)', marginTop: 0 }}>
            أدخل رقم الطلب أو رقم التتبع <strong>مع رقم الهاتف</strong> المستخدم في الطلب.
          </p>
          {error && <div className="st-alert st-alert-danger" role="alert" style={{ marginBottom: 12 }}>{error}</div>}
          <form onSubmit={handleLookup} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <Field label="رقم الطلب أو التتبع" ltr value={code} onChange={(e) => setCode(e.target.value)} required placeholder="ST-1001 أو MSH-20261227-0001" />
            <Field label="رقم الهاتف" ltr value={phone} onChange={(e) => setPhone(e.target.value)} required placeholder="01000000000" />
            <Button type="submit" variant="mint" fullWidth disabled={busy}>
              {busy ? 'جاري البحث...' : 'اعرض حالة الشحنة ←'}
            </Button>
          </form>
        </Card>
      </div>
    );
  }

  const badge = shipmentStatusLabel(tracking.shipmentStatus);
  const activeIndex = Math.max(0, STEPS.indexOf(tracking.shipmentStatus));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <Card dark>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <StatusBadge label={badge.label} variant={badge.variant} />
            <h1 className="ltr" style={{ marginTop: 10, color: 'var(--st-mint)' }}>{tracking.trackingNumber}</h1>
            <div style={{ color: 'var(--st-dark-muted)', marginTop: 4 }}>
              الطلب <strong className="ltr">{tracking.orderNumber}</strong> · {tracking.carrier}
            </div>
          </div>
          <Button variant="outline" onClick={() => { setToken(null); setTracking(null); }}>بحث عن طلب آخر</Button>
        </div>
      </Card>

      <Card>
        <Stepper steps={STEP_LABELS} activeIndex={activeIndex} />
      </Card>

      <div className="st-two-col">
        <Card>
          <h2 style={{ marginBottom: 12 }}>سجل التحديثات</h2>
          <Timeline
            items={tracking.events.map((e) => ({
              title: e.titleAr,
              detail: e.descriptionAr,
              occurredAtUtc: e.occurredAtUtc
            }))}
          />
        </Card>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Card>
            <h3 style={{ marginBottom: 10 }}>تفاصيل الشحنة</h3>
            <div style={{ fontSize: 14, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div>المستلم: <strong>{tracking.recipientName}</strong></div>
              <div>المحافظة: {tracking.governorate}</div>
              <div>الوزن الإجمالي: {tracking.totalWeightGrams} جم</div>
              <div>دعم المتجر: <span className="ltr">{tracking.storeContactPhone}</span></div>
            </div>
          </Card>

          <Card>
            <h3 style={{ marginBottom: 10 }}>محتويات الطلب</h3>
            {tracking.items.map((i, idx) => (
              <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, padding: '6px 0' }}>
                <span>{i.productName} ({i.variantLabel}) × {i.quantity}</span>
                <span>{formatEgp(i.lineTotalPiasters)}</span>
              </div>
            ))}
            <div style={{ borderTop: '1px solid var(--st-border)', marginTop: 8, paddingTop: 8, display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
              <span>الإجمالي</span>
              <span>{formatEgp(tracking.totalPiasters)}</span>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
