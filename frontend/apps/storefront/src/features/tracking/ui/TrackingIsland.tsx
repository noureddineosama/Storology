import { useCallback, useEffect, useState } from 'react';
import { HubConnectionBuilder, LogLevel } from '@microsoft/signalr';
import { ApiError, type PublicTrackingDto } from '@storology/api-client';
import { Button, Card, Field, ProductArtwork, Timeline, formatEgp, shipmentStatusLabel } from '@storology/ui';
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
      setError(err instanceof ApiError ? err.message : 'مفيش طلب بالبيانات دي.');
    } finally {
      setBusy(false);
    }
  };

  if (!token || !tracking) {
    return (
      <div style={{ maxWidth: 620, width: '100%', margin: '0 auto' }}>
        <Card>
          <div><h2 style={{ fontSize: 20 }}>فين طلبك؟</h2></div>
          <form onSubmit={handleLookup} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <Field label="رقم الطلب أو رقم التتبع" ltr value={code} onChange={(e) => setCode(e.target.value)} required placeholder="ST-1001" />
            <Field label="رقم الموبايل المسجل في الطلب" ltr value={phone} onChange={(e) => setPhone(e.target.value)} required placeholder="01000000000" />
            {error && <p role="alert" style={{ color: '#8C2317' }}>{error}</p>}
            <Button type="submit" variant="dark" disabled={busy}>
              {busy ? 'جاري البحث...' : 'بحث'}
            </Button>
          </form>
        </Card>
      </div>
    );
  }

  const badge = shipmentStatusLabel(tracking.shipmentStatus);
  const activeIndex = Math.max(0, STEPS.indexOf(tracking.shipmentStatus));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
      <section style={{ background: '#0A100F', color: '#FFFFFF', borderRadius: 36, padding: 40, display: 'flex', flexWrap: 'wrap', gap: 24, justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <p style={{ color: '#AEBDB8' }}>الحالة الحالية</p>
          <h1 style={{ fontSize: 40, color: '#57E3B5' }}>{badge.label}</h1>
        </div>
        <div>
          <p style={{ color: '#AEBDB8' }}>رقم التتبع</p>
          <strong dir="ltr" style={{ font: "500 24px 'Readex Pro', sans-serif" }}>{tracking.trackingNumber}</strong>
        </div>
        <div>
          <p style={{ color: '#AEBDB8' }}>شركة الشحن</p>
          <strong style={{ fontSize: 22 }}>{tracking.carrier}</strong>
        </div>
      </section>

      <Card>
        <div><h2 style={{ fontSize: 20 }}>مسار الشحنة</h2></div>
        <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexWrap: 'wrap', gap: 12 }}>
          {STEP_LABELS.map((label, k) => (
            <li
              key={label}
              style={{
                flex: '1 1 130px',
                borderTop: `6px solid ${k <= activeIndex ? '#0B6B53' : '#D5DDDA'}`,
                paddingTop: 12
              }}
            >
              <strong style={{ color: k <= activeIndex ? '#0B1210' : '#5B6964' }}>{label}</strong>
              <p style={{ color: '#5B6964', fontSize: 13 }}>{k <= activeIndex ? 'تم' : 'لسه'}</p>
            </li>
          ))}
        </ol>
      </Card>

      <div className="st-two-col">
        <div className="st-two-col-main">
          <Card>
            <div><h2 style={{ fontSize: 20 }}>سجل التحديثات</h2></div>
            <Timeline
              items={tracking.events.map((e) => ({
                title: e.titleAr,
                detail: e.descriptionAr,
                occurredAtUtc: e.occurredAtUtc
              }))}
            />
          </Card>
        </div>

        <aside className="st-two-col-aside">
          <Card>
            <div><h2 style={{ fontSize: 20 }}>تفاصيل الشحنة</h2></div>
            <div className="st-kv"><span className="st-kv-label">شركة الشحن</span><span>{tracking.carrier}</span></div>
            <div className="st-kv"><span className="st-kv-label">رقم الطلب</span><span className="ltr">{tracking.orderNumber}</span></div>
            <div className="st-kv"><span className="st-kv-label">الوزن</span><span>{tracking.totalWeightGrams} جم</span></div>
            <div className="st-kv"><span className="st-kv-label">المستلم</span><span>{tracking.recipientName}</span></div>
            <div className="st-kv"><span className="st-kv-label">المدينة</span><span>{tracking.governorate}</span></div>
          </Card>

          <Card>
            <div><h2 style={{ fontSize: 20 }}>محتوى الطلب</h2></div>
            {tracking.items.map((i, idx) => (
              <div key={idx} style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
                <div style={{ width: 72, flex: 'none' }}>
                  <ProductArtwork alt={i.productName} hint={i.productName} height={72} />
                </div>
                <div style={{ flex: 1 }}>
                  <strong>{i.productName}</strong>
                  <p style={{ color: '#5B6964', fontSize: 14 }}>{i.variantLabel} · الكمية {i.quantity}</p>
                </div>
                <strong style={{ whiteSpace: 'nowrap' }}>{formatEgp(i.lineTotalPiasters)}</strong>
              </div>
            ))}
            <div className="st-kv-total">
              <span>الإجمالي مع الشحن</span>
              <span>{formatEgp(tracking.totalPiasters)}</span>
            </div>
          </Card>

          <Card>
            <div><h2 style={{ fontSize: 20 }}>محتاج مساعدة؟</h2></div>
            <p style={{ color: '#5B6964' }}>
              كلّم المتجر على <span dir="ltr">{tracking.storeContactPhone}</span>
            </p>
            <Button variant="outline" onClick={() => { setToken(null); setTracking(null); }}>بحث عن طلب آخر</Button>
          </Card>
        </aside>
      </div>
    </div>
  );
}
