import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { formatDateAr, formatEgpValue } from '@storology/ui';
import { api } from '../../../shared/api';

type EntryFilter = 'all' | 'out' | 'in';
const PAGE_SIZE = 4;

export function WalletPage() {
  const [filter, setFilter] = useState<EntryFilter>('all');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['wallet'],
    queryFn: () => api.getWallet({ page: 1, pageSize: 100 })
  });

  const entries = data?.entries ?? [];

  const seedCreditPiasters = useMemo(() => {
    const credits = entries.filter((e) => e.amountPiasters > 0).reduce((s, e) => s + e.amountPiasters, 0);
    return credits > 0 ? credits : Math.max(data?.currentBalancePiasters ?? 0, 10_000);
  }, [entries, data?.currentBalancePiasters]);

  const remainingPct = useMemo(() => {
    if (!data || seedCreditPiasters <= 0) return 0;
    return Math.max(0, Math.min(100, (data.currentBalancePiasters / seedCreditPiasters) * 100));
  }, [data, seedCreditPiasters]);

  const bars = useMemo(() => {
    const commissions = entries.filter((e) => e.amountPiasters < 0).slice(0, 7).reverse();
    const maxBal = Math.max(...commissions.map((e) => e.balanceAfterPiasters), seedCreditPiasters, 100);
    return commissions.map((e, idx) => {
      const orderMatch = e.descriptionAr.match(/ST-\d+/i);
      const label = orderMatch ? orderMatch[0].replace(/^ST-/i, '') : `#${idx + 1}`;
      const heightPx = Math.max(18, Math.round((Math.max(0, e.balanceAfterPiasters) / maxBal) * 145));
      return {
        id: e.entryId,
        value: formatEgpValue(e.balanceAfterPiasters),
        order: label,
        height: heightPx,
        color: idx === commissions.length - 1 ? '#0b6b4f' : '#bfe8d8'
      };
    });
  }, [entries, seedCreditPiasters]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((e) => {
      if (filter === 'out' && e.amountPiasters >= 0) return false;
      if (filter === 'in' && e.amountPiasters <= 0) return false;
      if (!q) return true;
      return e.descriptionAr.toLowerCase().includes(q);
    });
  }, [entries, filter, query]);

  if (isLoading) return <div style={{ color: '#5B6964', padding: '1.5rem' }}>جاري تحميل المحفظة...</div>;
  if (isError || !data) return <div className="st-alert st-alert-danger">تعذر تحميل بيانات المحفظة.</div>;

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const startIdx = (currentPage - 1) * PAGE_SIZE;
  const pageEntries = filtered.slice(startIdx, startIdx + PAGE_SIZE);

  const tabs: Array<{ id: EntryFilter; label: string }> = [
    { id: 'all', label: 'الكل' },
    { id: 'out', label: 'العمولات' },
    { id: 'in', label: 'الإضافات' }
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18, minWidth: 0 }}>
      {/* Header */}
      <header style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <h1 style={{ margin: 0, fontSize: 30, fontWeight: 600 }}>المحفظة</h1>
          <p style={{ margin: 0, fontSize: 14, color: '#56615d' }}>عمولة المنصة بتتخصم من هنا مع كل طلب.</p>
        </div>
      </header>

      {/* Top Row: Dark Balance Hero + Commissions/Rate Stack + Last 7 Commissions Chart */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
        <section
          style={{
            flex: '1 1 340px',
            padding: 26,
            borderRadius: 26,
            background: '#F5F7F6',
            color: '#0C100F',
            border: '1px solid #E3E9E6',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: 18
          }}
        >
          <span style={{ fontSize: 14, color: '#55645E', fontWeight: 500 }}>الرصيد الحالي</span>
          <strong style={{ fontSize: 44, fontWeight: 600, lineHeight: 1.15, color: '#0C100F' }}>
            {formatEgpValue(data.currentBalancePiasters)}{' '}
            <span style={{ fontSize: 18, fontWeight: 400, color: '#55645E' }}>ج.م</span>
          </strong>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div
              role="img"
              aria-label={`متبقي ${formatEgpValue(data.currentBalancePiasters)} من ${formatEgpValue(seedCreditPiasters)} جنيه`}
              style={{ height: 10, borderRadius: 5, background: '#E2E8E5', overflow: 'hidden' }}
            >
              <div style={{ width: `${remainingPct.toFixed(1)}%`, height: 10, background: '#0B6B4F', borderRadius: 5 }} />
            </div>
            <span style={{ fontSize: 13, color: '#55645E' }}>
              متبقي {formatEgpValue(data.currentBalancePiasters)} من رصيد مبدئي {formatEgpValue(seedCreditPiasters)} ج.م
            </span>
          </div>
        </section>

        <div style={{ flex: '1 1 200px', display: 'flex', flexDirection: 'column', gap: 16 }}>
          <section
            style={{
              flex: 1,
              padding: '20px 22px',
              borderRadius: 22,
              background: '#fff',
              border: '1px solid #e3eae7',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              gap: 6
            }}
          >
            <span style={{ fontSize: 13, color: '#56615d' }}>إجمالي العمولات</span>
            <strong style={{ fontSize: 28, fontWeight: 600, lineHeight: 1.2 }}>
              {formatEgpValue(data.totalCommissionsPiasters)} ج.م
            </strong>
          </section>

          <section
            style={{
              flex: 1,
              padding: '20px 22px',
              borderRadius: 22,
              background: '#fff',
              border: '1px solid #e3eae7',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              gap: 6
            }}
          >
            <span style={{ fontSize: 13, color: '#56615d' }}>نسبة العمولة</span>
            <strong style={{ fontSize: 28, fontWeight: 600, lineHeight: 1.2 }}>{data.commissionRatePercent}%</strong>
            <span style={{ fontSize: 13, color: '#56615d' }}>متجر عادي</span>
          </section>
        </div>

        <section
          style={{
            flex: '2 1 380px',
            padding: 22,
            borderRadius: 26,
            background: '#fff',
            border: '1px solid #e3eae7',
            display: 'flex',
            flexDirection: 'column',
            gap: 14
          }}
        >
          <h2 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>الرصيد بعد آخر 7 عمولات</h2>
          {bars.length === 0 ? (
            <div style={{ flex: 1, minHeight: 170, display: 'grid', placeItems: 'center', color: '#56615d', fontSize: 13 }}>
              لم يتم خصم أي عمولات بعد
            </div>
          ) : (
            <div style={{ flex: 1, minHeight: 170, display: 'flex', alignItems: 'flex-end', gap: 8 }}>
              {bars.map((b) => (
                <div key={b.id} style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: 13, color: '#111615', fontWeight: 500 }}>{b.value}</span>
                  <div style={{ width: '100%', maxWidth: 40, height: b.height, borderRadius: 8, background: b.color }} />
                  <span dir="ltr" style={{ fontSize: 13, color: '#56615d' }}>{b.order}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Wallet Ledger Card */}
      <section style={{ padding: 22, borderRadius: 26, background: '#fff', border: '1px solid #e3eae7', display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>حركة المحفظة</h2>

          <div role="group" aria-label="نوع العملية" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {tabs.map((t) => {
              const active = filter === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setFilter(t.id);
                    setPage(1);
                  }}
                  style={{
                    height: 44,
                    padding: '0 18px',
                    borderRadius: 22,
                    border: `1px solid ${active ? '#0c100f' : '#d5ddda'}`,
                    background: active ? '#0c100f' : '#fff',
                    color: active ? '#fff' : '#111615',
                    fontSize: 13,
                    fontWeight: 500,
                    cursor: 'pointer',
                    transition: 'background-color 380ms ease, color 380ms ease, border-color 380ms ease'
                  }}
                >
                  {t.label}
                </button>
              );
            })}
          </div>

          <input
            type="search"
            aria-label="ابحث برقم الطلب"
            placeholder="ابحث برقم الطلب..."
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            style={{
              flex: '1 1 200px',
              maxWidth: 300,
              height: 46,
              boxSizing: 'border-box',
              padding: '0 18px',
              borderRadius: 16,
              border: '1px solid #d5ddda',
              background: '#f9fbfa',
              fontFamily: 'inherit',
              fontSize: 14,
              color: '#111615'
            }}
          />
        </div>

        <div style={{ overflowX: 'auto', overflowY: 'hidden', display: 'flex', flexDirection: 'column' }}>
          <div className="st-wallet-row" style={{ padding: '12px 14px', borderRadius: 14, background: '#f3f6f5', fontSize: 13, color: '#56615d', fontWeight: 500 }}>
            <span>العملية</span>
            <span>التاريخ</span>
            <span>المبلغ</span>
            <span>الرصيد</span>
          </div>

          <div key={`${filter}-${currentPage}`} className="st-list-transition" style={{ minHeight: 276 }}>
            {pageEntries.length === 0 ? (
            <p style={{ margin: 0, padding: 36, textAlign: 'center', color: '#56615d', fontSize: 14 }}>
              مفيش عمليات مطابقة.
            </p>
          ) : (
            pageEntries.map((e) => {
              const plus = e.amountPiasters >= 0;
              const color = plus ? '#0b6b4f' : '#8c1d18';
              const iconBg = plus ? '#dff5ec' : '#fbe9e7';
              const formattedAmount = `${plus ? '+' : '−'}${formatEgpValue(Math.abs(e.amountPiasters))}`;
              return (
                <div key={e.entryId} className="st-wallet-row" style={{ padding: 14, borderBottom: '1px solid #edf1ef' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <span
                      aria-hidden="true"
                      style={{
                        flex: 'none',
                        width: 40,
                        height: 40,
                        borderRadius: 14,
                        background: iconBg,
                        color,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 18,
                        fontWeight: 600
                      }}
                    >
                      {plus ? '+' : '−'}
                    </span>
                    <strong style={{ fontSize: 14, fontWeight: 500 }}>{e.descriptionAr}</strong>
                  </div>
                  <span style={{ fontSize: 13, color: '#56615d' }}>{formatDateAr(e.createdAtUtc)}</span>
                  <strong dir="ltr" style={{ fontSize: 14, textAlign: 'right', color }}>{formattedAmount}</strong>
                  <span style={{ fontSize: 14 }}>{formatEgpValue(e.balanceAfterPiasters)}</span>
                </div>
              );
            })
          )}
          </div>
        </div>

        {/* Pagination Footer */}
        {filtered.length > 0 && (
          <div className="st-dash-orders-footer" style={{ paddingTop: 10 }}>
            <span>
              عرض {startIdx + 1}–{Math.min(startIdx + PAGE_SIZE, filtered.length)} من {filtered.length} عملية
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
      </section>
    </div>
  );
}
