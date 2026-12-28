import { useCallback, useEffect, useState } from 'react';
import { HubConnectionBuilder, LogLevel } from '@microsoft/signalr';
import { ApiError, type PublicTrackingDto } from '@storology/api-client';
import { Button, Card, Field, Timeline, formatEgp, shipmentStatusLabel } from '@storology/ui';
import { PUBLIC_API_URL, browserApi } from '../../../shared/api';
import { resolveProductImage } from '../../../shared/productImages';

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
      window.history.replaceState({}, '', `/store/${slug}/track?token=${encodeURIComponent(res.trackingToken)}`);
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
            <button type="submit" className="st-btn st-btn-emerald" disabled={busy}>
              {busy ? 'جاري البحث...' : 'بحث عن الشحنة ←'}
            </button>
          </form>
        </Card>
      </div>
    );
  }

  const badge = shipmentStatusLabel(tracking.shipmentStatus);
  const activeIndex = Math.max(0, STEPS.indexOf(tracking.shipmentStatus));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
      <section
        style={{
          background: 'linear-gradient(155deg, #FAFCFB 0%, #E7F5EE 100%)',
          border: '1px solid #D6EAE0',
          color: '#0C100F',
          borderRadius: 30,
          padding: '32px 36px',
          display: 'flex',
          flexWrap: 'wrap',
          gap: 24,
          justifyContent: 'space-between',
          alignItems: 'center'
        }}
      >
        <div>
          <p style={{ margin: 0, color: '#55645E', fontSize: 13.5 }}>الحالة الحالية</p>
          <h1 style={{ margin: '4px 0 0', fontSize: 34, fontWeight: 700, color: '#0B6B4F' }}>{badge.label}</h1>
        </div>
        <div style={{ background: '#FFFFFF', border: '1px solid #D8EAE1', borderRadius: 18, padding: '12px 20px' }}>
          <p style={{ margin: 0, color: '#55645E', fontSize: 13 }}>رقم التتبع</p>
          <strong dir="ltr" style={{ display: 'block', marginTop: 4, fontSize: 20, fontWeight: 700, color: '#0C100F' }}>
            {tracking.trackingNumber}
          </strong>
        </div>
        <div style={{ background: '#FFFFFF', border: '1px solid #D8EAE1', borderRadius: 18, padding: '12px 20px' }}>
          <p style={{ margin: 0, color: '#55645E', fontSize: 13 }}>شركة الشحن</p>
          <strong style={{ display: 'block', marginTop: 4, fontSize: 18, fontWeight: 600, color: '#0C100F' }}>
            {tracking.carrier}
          </strong>
        </div>
      </section>

      <Card>
        <div><h2 style={{ fontSize: 20, margin: 0 }}>مسار الشحنة</h2></div>
        <ol style={{ listStyle: 'none', margin: '12px 0 0', padding: 0, display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))' }}>
          {STEP_LABELS.map((label, k) => {
            const done = activeIndex === 4;
            const past = k < activeIndex || done;
            const now = k === activeIndex && !done;
            const bg = past ? '#0B6B4F' : '#FFFFFF';
            const fg = past ? '#FFFFFF' : now ? '#0B6B4F' : '#6B7672';
            const ring = past || now ? '#0B6B4F' : '#CBD5D1';
            const before = k === 0 ? 'transparent' : k <= activeIndex ? '#0B6B4F' : '#DFE6E3';
            const after = k === 4 ? 'transparent' : k < activeIndex ? '#0B6B4F' : '#DFE6E3';

            return (
              <li key={label} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, textAlign: 'center' }}>
                <div style={{ width: '100%', display: 'flex', alignItems: 'center' }}>
                  <span style={{ flex: 1, height: 3, background: before }} />
                  <span
                    style={{
                      flex: 'none',
                      width: 34,
                      height: 34,
                      boxSizing: 'border-box',
                      borderRadius: '50%',
                      border: `2px solid ${ring}`,
                      background: bg,
                      color: fg,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 13,
                      fontWeight: 600
                    }}
                  >
                    {past ? '✓' : k + 1}
                  </span>
                  <span style={{ flex: 1, height: 3, background: after }} />
                </div>
                <strong style={{ fontSize: 13, fontWeight: now ? 600 : 500, color: past || now ? '#0C100F' : '#55645E' }}>
                  {label}
                </strong>
              </li>
            );
          })}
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
                <div style={{ width: 72, height: 72, borderRadius: 14, overflow: 'hidden', border: '1px solid #DDE7E2', flex: 'none' }}>
                  <img
                    src={resolveProductImage(null, i.productName)}
                    alt={i.productName}
                    style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                  />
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
