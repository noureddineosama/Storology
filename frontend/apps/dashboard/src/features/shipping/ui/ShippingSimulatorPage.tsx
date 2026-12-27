import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../../shared/api';
import { OrderDetailModal } from '../../orders/ui/OrderDetailModal';

const STEPS = ['Created', 'PickedUp', 'InTransit', 'OutForDelivery', 'Delivered'] as const;
const STEP_LABELS = ['تم إنشاء الشحنة', 'استلمتها شركة الشحن', 'في الطريق', 'خرجت للتسليم', 'تم التسليم'] as const;
const PAGE_SIZE = 3;

type FilterKey = 'all' | 'way' | 'out' | 'done';

export function ShippingSimulatorPage() {
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<FilterKey>('all');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  const { data: shipments, isLoading, isError } = useQuery({
    queryKey: ['dev-shipments'],
    queryFn: () => api.listDevShipments()
  });

  const advanceMutation = useMutation({
    mutationFn: (shipmentId: string) => api.advanceDevShipment(shipmentId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['dev-shipments'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      await queryClient.invalidateQueries({ queryKey: ['order'] });
    }
  });

  const allItems = useMemo(
    () =>
      (shipments ?? []).map((s) => ({
        ...s,
        step: Math.max(0, STEPS.indexOf(s.status as (typeof STEPS)[number]))
      })),
    [shipments]
  );

  const tabs: Array<{ id: FilterKey; label: string; count: number; match: (step: number) => boolean }> = useMemo(
    () => [
      { id: 'all', label: 'كل الشحنات', count: allItems.length, match: () => true },
      { id: 'way', label: 'قبل الخروج للتسليم', count: allItems.filter((x) => x.step < 3).length, match: (st) => st < 3 },
      { id: 'out', label: 'خرجت للتسليم', count: allItems.filter((x) => x.step === 3).length, match: (st) => st === 3 },
      { id: 'done', label: 'تم التسليم', count: allItems.filter((x) => x.step === 4).length, match: (st) => st === 4 }
    ],
    [allItems]
  );

  const filtered = useMemo(() => {
    const activeTab = tabs.find((t) => t.id === filter) ?? tabs[0];
    const q = query.trim().toLowerCase();
    return allItems.filter((x) => {
      if (!activeTab.match(x.step)) return false;
      if (!q) return true;
      return [x.trackingNumber, x.orderNumber, x.customerName, x.governorate, x.carrier]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [allItems, tabs, filter, query]);

  if (isLoading) return <div style={{ color: '#5B6964', padding: '1.5rem' }}>جاري تحميل شحنات متجرك...</div>;
  if (isError) return <div className="st-alert st-alert-danger">محاكي الشحن متاح فقط في بيئة التطوير وللتاجر المسجّل.</div>;

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const startIdx = (currentPage - 1) * PAGE_SIZE;
  const pageItems = filtered.slice(startIdx, startIdx + PAGE_SIZE);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18, minWidth: 0 }}>
      {/* Header */}
      <header style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <h1 style={{ margin: 0, fontSize: 30, fontWeight: 600 }}>الشحن</h1>
          <p style={{ margin: 0, fontSize: 14, color: '#56615d' }}>
            حرّك شحنات متجرك خطوة بخطوة. عند الوصول إلى «تم التسليم» يكتمل الطلب تلقائيًا.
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
            Development Only
          </span>
        </div>
      </header>

      {/* 4 Filter KPI Tabs */}
      <div role="group" aria-label="تصفية الشحنات" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 14 }}>
        {tabs.map((t) => {
          const active = filter === t.id;
          return (
            <button
              key={t.id}
              type="button"
              className="st-kpi-block"
              aria-pressed={active}
              onClick={() => {
                setFilter(t.id);
                setPage(1);
              }}
              style={{
                padding: '16px 20px',
                borderRadius: 20,
                border: `2px solid ${active ? '#0B6B4F' : '#e3eae7'}`,
                background: active ? '#DEF5EA' : '#fff',
                color: active ? '#0B5C42' : '#111615',
                textAlign: 'start',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 10,
                cursor: 'pointer',
                transition: 'background-color 380ms ease, color 380ms ease, border-color 380ms ease'
              }}
            >
              <span style={{ fontSize: 14, fontWeight: 500 }}>{t.label}</span>
              <strong style={{ fontSize: 28, fontWeight: 600, lineHeight: 1.1 }}>{t.count}</strong>
            </button>
          );
        })}
      </div>

      {/* Search Bar */}
      <input
        type="search"
        aria-label="ابحث في الشحنات"
        placeholder="ابحث برقم التتبع أو الطلب أو اسم العميل أو المدينة"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setPage(1);
        }}
        style={{
          height: 52,
          boxSizing: 'border-box',
          width: '100%',
          padding: '0 20px',
          borderRadius: 18,
          border: '1px solid #d5ddda',
          background: '#fff',
          fontFamily: 'inherit',
          fontSize: 14,
          color: '#111615'
        }}
      />

      {/* Shipment Cards */}
      <div key={`${filter}-${currentPage}`} className="st-list-transition" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {pageItems.length === 0 ? (
        <p style={{ margin: 0, padding: 40, borderRadius: 24, background: '#fff', textAlign: 'center', color: '#56615d', fontSize: 14 }}>
          {allItems.length === 0
            ? 'لا توجد شحنات بعد. تُنشأ الشحنة تلقائيًا فور تأكيد دفع أي طلب في متجرك.'
            : 'مفيش شحنات مطابقة.'}
        </p>
      ) : (
        pageItems.map((r) => {
          const done = r.step === 4;
          const badgeBg = done ? '#dff5ec' : r.step === 3 ? '#e2ecfb' : '#fdf0cf';
          const badgeFg = done ? '#0b6b4f' : r.step === 3 ? '#1d4a8c' : '#6e4c00';
          const nextLabel = !done ? STEP_LABELS[r.step + 1] : '';

          return (
            <article
              key={r.shipmentId}
              style={{
                padding: '20px 24px',
                borderRadius: 24,
                background: '#fff',
                border: '1px solid #e4e9e7',
                display: 'flex',
                flexDirection: 'column',
                gap: 20
              }}
            >
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <strong dir="ltr" style={{ fontSize: 17, fontWeight: 600 }}>{r.trackingNumber}</strong>
                    <span
                      style={{
                        padding: '4px 12px',
                        borderRadius: 99,
                        background: badgeBg,
                        color: badgeFg,
                        fontSize: 13,
                        fontWeight: 500
                      }}
                    >
                      {STEP_LABELS[r.step]}
                    </span>
                  </div>
                  <span style={{ fontSize: 13, color: '#56615d' }}>
                    الطلب{' '}
                    <button
                      type="button"
                      onClick={() => setSelectedOrderId(r.orderId)}
                      dir="ltr"
                      style={{
                        background: 'none',
                        border: 0,
                        padding: 0,
                        fontFamily: 'inherit',
                        fontSize: 'inherit',
                        fontWeight: 600,
                        color: '#0b6b4f',
                        cursor: 'pointer'
                      }}
                    >
                      {r.orderNumber}
                    </button>{' '}
                    · {r.customerName} · {r.governorate} · {r.carrier}
                  </span>
                </div>

                {!done ? (
                  <button
                    type="button"
                    disabled={advanceMutation.isPending}
                    onClick={() => advanceMutation.mutate(r.shipmentId)}
                    style={{
                      minHeight: 48,
                      padding: '0 22px',
                      border: 0,
                      borderRadius: 24,
                      background: '#66e3b4',
                      color: '#0c100f',
                      fontSize: 13,
                      fontWeight: 600,
                      cursor: advanceMutation.isPending ? 'not-allowed' : 'pointer',
                      opacity: advanceMutation.isPending ? 0.7 : 1
                    }}
                  >
                    {nextLabel} ←
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setSelectedOrderId(r.orderId)}
                    role="status"
                    style={{
                      background: 'none',
                      border: 0,
                      padding: 0,
                      fontFamily: 'inherit',
                      fontSize: 13,
                      fontWeight: 600,
                      color: '#0b6b4f',
                      cursor: 'pointer'
                    }}
                  >
                    اكتمل الطلب ✓
                  </button>
                )}
              </div>

              {/* 5-Step Connected Circular Stepper */}
              <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gridTemplateColumns: 'repeat(5, minmax(0, 1fr))' }}>
                {STEP_LABELS.map((label, i) => {
                  const past = i < r.step || done;
                  const now = i === r.step && !done;
                  const bg = past ? '#0b6b4f' : '#fff';
                  const fg = past ? '#fff' : now ? '#0b6b4f' : '#6b7672';
                  const ring = past || now ? '#0b6b4f' : '#cbd5d1';
                  const before = i === 0 ? 'transparent' : i <= r.step ? '#0b6b4f' : '#dfe6e3';
                  const after = i === 4 ? 'transparent' : i < r.step ? '#0b6b4f' : '#dfe6e3';
                  const weight = now ? 600 : 400;
                  const text = past || now ? '#111615' : '#56615d';

                  return (
                    <li key={label} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, textAlign: 'center' }}>
                      <div style={{ width: '100%', display: 'flex', alignItems: 'center' }}>
                        <span style={{ flex: 1, height: 3, background: before }} />
                        <span
                          style={{
                            flex: 'none',
                            width: 32,
                            height: 32,
                            boxSizing: 'border-box',
                            borderRadius: 16,
                            border: `2px solid ${ring}`,
                            background: bg,
                            color: fg,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: 13,
                            fontWeight: 600
                          }}
                        >
                          {past ? '✓' : i + 1}
                        </span>
                        <span style={{ flex: 1, height: 3, background: after }} />
                      </div>
                      <span style={{ fontSize: 13, fontWeight: weight, color: text }}>{label}</span>
                    </li>
                  );
                })}
              </ol>
            </article>
          );
        })
      )}
      </div>

      {/* Pagination Footer */}
      {filtered.length > 0 && (
        <div
          className="st-dash-orders-footer"
          style={{
            padding: '14px 20px',
            borderRadius: 20,
            background: '#fff',
            border: '1px solid #e4e9e7'
          }}
        >
          <span>
            عرض {startIdx + 1}–{Math.min(startIdx + PAGE_SIZE, filtered.length)} من {filtered.length} شحنة
          </span>
          {totalPages > 1 && (
            <div className="st-dash-pagination">
              <button
                type="button"
                className="st-dash-page-btn"
                disabled={currentPage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                style={{
                  background: '#F3F5F4',
                  color: currentPage <= 1 ? '#B5C0BC' : '#0B1210',
                  cursor: currentPage <= 1 ? 'not-allowed' : 'pointer'
                }}
              >
                السابق
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
                <button
                  key={n}
                  type="button"
                  className="st-dash-page-num"
                  onClick={() => setPage(n)}
                  style={{
                    background: n === currentPage ? '#0A100F' : '#F3F5F4',
                    color: n === currentPage ? '#FFFFFF' : '#5B6964'
                  }}
                >
                  {n}
                </button>
              ))}
              <button
                type="button"
                className="st-dash-page-btn"
                disabled={currentPage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                style={{
                  background: '#F3F5F4',
                  color: currentPage >= totalPages ? '#B5C0BC' : '#0B1210',
                  cursor: currentPage >= totalPages ? 'not-allowed' : 'pointer'
                }}
              >
                التالي
              </button>
            </div>
          )}
        </div>
      )}

      {selectedOrderId && (
        <OrderDetailModal
          orderId={selectedOrderId}
          onClose={() => setSelectedOrderId(null)}
        />
      )}
    </div>
  );
}
