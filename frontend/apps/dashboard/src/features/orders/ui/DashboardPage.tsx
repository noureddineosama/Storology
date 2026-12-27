import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  StatusBadge,
  formatEgp,
  formatEgpValue,
  paymentStatusLabel,
  shipmentStatusLabel
} from '@storology/ui';
import { api } from '../../../shared/api';

const DAY_NAMES_AR = ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];
// RTL Egyptian week order: Saturday (rightmost) -> Friday (leftmost)
const WEEK_ORDER_SAT_TO_FRI = [6, 0, 1, 2, 3, 4, 5];
const TICK_COUNT = 34;
const ORDERS_PAGE_SIZE = 5;

/** Smooth monotone cubic Bézier curve through (x, y) points without overshoot */
function buildSmoothCurvePath(pts: Array<{ x: number; y: number }>): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0].x.toFixed(2)},${pts[0].y.toFixed(2)}`;

  let d = `M ${pts[0].x.toFixed(2)},${pts[0].y.toFixed(2)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];

    const cp1x = p1.x + (p2.x - p0.x) * 0.2;
    const cp1y = Math.min(96, Math.max(12, p1.y + (p2.y - p0.y) * 0.2));
    const cp2x = p2.x - (p3.x - p1.x) * 0.2;
    const cp2y = Math.min(96, Math.max(12, p2.y - (p3.y - p1.y) * 0.2));

    d += ` C ${cp1x.toFixed(2)},${cp1y.toFixed(2)} ${cp2x.toFixed(2)},${cp2y.toFixed(2)} ${p2.x.toFixed(2)},${p2.y.toFixed(2)}`;
  }
  return d;
}

export function DashboardPage() {
  const [filter, setFilter] = useState<string>('ALL');
  const [page, setPage] = useState<number>(1);
  const [hoveredDay, setHoveredDay] = useState<number | null>(null);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => api.getDashboard()
  });

  const { data: products } = useQuery({
    queryKey: ['dashboard-products-stats'],
    queryFn: () => api.listProducts({ page: 1, pageSize: 1 })
  });

  const analytics = useMemo(() => {
    const orders = data?.recentOrders ?? [];
    const paidCount = orders.filter((o) => o.paymentStatus === 'Paid').length;
    const completedCount = orders.filter((o) => o.orderStatus === 'Completed').length;
    const inProgressCount = orders.filter(
      (o) => o.orderStatus === 'Confirmed' || o.orderStatus === 'Processing' || o.orderStatus === 'Shipped'
    ).length;
    const pendingCount = orders.filter((o) => o.orderStatus === 'PendingPayment').length;
    const cancelledCount = orders.filter((o) => o.orderStatus === 'Cancelled').length;
    const finalizedCount = paidCount + cancelledCount;
    const paymentSuccessRate = finalizedCount > 0 ? Math.round((paidCount / finalizedCount) * 100) : 0;

    const today = new Date();
    const todayKey = today.toISOString().slice(0, 10);
    const rollingDays = Array.from({ length: 7 }, (_, idx) => {
      const d = new Date(today);
      d.setDate(today.getDate() - (6 - idx));
      const key = d.toISOString().slice(0, 10);
      const dayOrders = orders.filter((o) => o.createdAtUtc.slice(0, 10) === key);
      const paidDayOrders = dayOrders.filter((o) => o.paymentStatus === 'Paid');
      const salesPiasters = paidDayOrders.reduce((s, o) => s + o.totalPiasters, 0);
      return {
        key,
        dow: d.getDay(),
        isToday: key === todayKey,
        label: DAY_NAMES_AR[d.getDay()],
        dateShort: `${d.getDate()}/${d.getMonth() + 1}`,
        salesPiasters,
        orderCount: dayOrders.length,
        paidOrderCount: paidDayOrders.length
      };
    });

    const days = WEEK_ORDER_SAT_TO_FRI.map((dow) => rollingDays.find((d) => d.dow === dow)!);

    const weekSalesPiasters = days.reduce((s, d) => s + d.salesPiasters, 0);
    const maxSales = Math.max(...days.map((d) => d.salesPiasters), 10_000);

    const total = completedCount + inProgressCount + pendingCount + cancelledCount;
    const tickColors: string[] = [];
    if (total === 0) {
      for (let i = 0; i < TICK_COUNT; i++) tickColors.push('#EAEFED');
    } else {
      const counts = [
        { n: completedCount, color: '#57E3B5' },
        { n: inProgressCount, color: '#3B82F6' },
        { n: pendingCount, color: '#F59E0B' },
        { n: cancelledCount, color: '#DC2626' }
      ];
      for (const c of counts) {
        const ticks = Math.round((c.n / total) * TICK_COUNT);
        for (let i = 0; i < ticks && tickColors.length < TICK_COUNT; i++) {
          tickColors.push(c.color);
        }
      }
      while (tickColors.length < TICK_COUNT) tickColors.push('#EAEFED');
    }

    return {
      paidCount,
      completedCount,
      inProgressCount,
      pendingCount,
      cancelledCount,
      paymentSuccessRate,
      days,
      weekSalesPiasters,
      maxSales,
      tickColors
    };
  }, [data]);

  if (isLoading) return <div style={{ color: '#5B6964', padding: '1.5rem' }}>جاري تحميل لوحة التحكم...</div>;
  if (isError || !data) return <div className="st-alert st-alert-danger">تعذر تحميل بيانات لوحة التحكم.</div>;

  const filtered = data.recentOrders.filter((o) => {
    if (filter === 'ALL') return true;
    if (filter === 'NEEDS_REFUND') return o.needsRefund;
    if (filter === 'IN_PROGRESS') return o.orderStatus === 'Confirmed' || o.orderStatus === 'Processing' || o.orderStatus === 'Shipped';
    return o.orderStatus === filter;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / ORDERS_PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageStartIdx = (currentPage - 1) * ORDERS_PAGE_SIZE;
  const pageOrders = filtered.slice(pageStartIdx, pageStartIdx + ORDERS_PAGE_SIZE);

  const totalProducts = products?.totalProducts ?? 0;
  const publishedProducts = products?.publishedCount ?? 0;
  const outOfStockProducts = products?.outOfStockCount ?? 0;
  const inStockProducts = Math.max(0, totalProducts - outOfStockProducts);
  const totalStockUnits = products?.totalStockUnits ?? 0;
  const publishedPct = totalProducts > 0 ? Math.round((publishedProducts / totalProducts) * 100) : 0;
  const inStockPct = totalProducts > 0 ? Math.round((inStockProducts / totalProducts) * 100) : 0;
  const outStockPct = totalProducts > 0 ? 100 - inStockPct : 0;

  const chartPoints = analytics.days.map((day, idx) => {
    const x = 650 - idx * 100;
    const ratio = day.salesPiasters > 0 ? day.salesPiasters / analytics.maxSales : 0;
    const y = 94 - ratio * 74;
    return { x, y, day, idx };
  });
  const curveStr = buildSmoothCurvePath(chartPoints);
  const areaStr =
    `${curveStr} L ${chartPoints[chartPoints.length - 1].x.toFixed(2)},102 L ${chartPoints[0].x.toFixed(2)},102 Z`;
  const activePoint = hoveredDay !== null ? chartPoints[hoveredDay] : null;

  return (
    <div className="st-cockpit">
      {/* ROW 1: Dark Sales Hero + Mint Wallet & Orders Stack */}
      <div className="st-cockpit-top">
        <section className="st-dash-hero">
          <div className="st-dash-hero-head">
            <div style={{ minWidth: 0 }}>
              <h1 className="st-dash-page-title">لوحة التحكم</h1>
              <p className="st-dash-subtitle">
                تابع مبيعات متجرك والطلبات والمخزون لحظة بلحظة.
              </p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flex: 'none' }}>
              {data.needsRefundCount > 0 && (
                <StatusBadge label={`${data.needsRefundCount} يتطلب استرداد`} variant="danger" />
              )}
              <span className="st-dash-live-pill">
                <span style={{ width: '0.375rem', height: '0.375rem', borderRadius: '50%', background: '#57E3B5' }} />
                مباشر
              </span>
            </div>
          </div>

          <div className="st-dash-kpis">
            <div>
              <span className="st-dash-kpi-label-dark">إجمالي المبيعات</span>
              <strong className="st-dash-big-sales">
                {formatEgpValue(data.totalPaidSalesPiasters)}{' '}
                <span style={{ fontFamily: 'var(--font-body)', fontSize: '0.875rem', fontWeight: 400, color: '#9FB0AA' }}>ج.م</span>
              </strong>
            </div>
            <div style={{ paddingBottom: '0.25rem' }}>
              <span className="st-dash-kpi-label-dark">طلبات مدفوعة</span>
              <strong className="st-dash-kpi-sub">{analytics.paidCount}</strong>
            </div>
            <div style={{ paddingBottom: '0.25rem' }}>
              <span className="st-dash-kpi-label-dark">مبيعات آخر 7 أيام</span>
              <strong className="st-dash-kpi-sub">
                {formatEgp(analytics.weekSalesPiasters)}
              </strong>
            </div>
          </div>

          {/* 7-Day Smooth Curved Chart + Interactive Hover Points + Weekday Axis */}
          <div className="st-dash-chart-wrap">
            <div className="st-dash-chart-box">
              <svg
                viewBox="0 0 700 104"
                preserveAspectRatio="none"
                shapeRendering="geometricPrecision"
                style={{ width: '100%', height: '100%', display: 'block', overflow: 'visible' }}
              >
                <defs>
                  <linearGradient id="stSalesArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#57E3B5" stopOpacity="0.28" />
                    <stop offset="85%" stopColor="#57E3B5" stopOpacity="0.03" />
                    <stop offset="100%" stopColor="#57E3B5" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <line x1="16" y1="22" x2="684" y2="22" stroke="#182420" strokeWidth="1" vectorEffect="non-scaling-stroke" />
                <line x1="16" y1="58" x2="684" y2="58" stroke="#182420" strokeWidth="1" vectorEffect="non-scaling-stroke" />
                <line x1="16" y1="94" x2="684" y2="94" stroke="#182420" strokeWidth="1" vectorEffect="non-scaling-stroke" />
                <path d={areaStr} fill="url(#stSalesArea)" />
                <path
                  d={curveStr}
                  fill="none"
                  stroke="#57E3B5"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>

              <div
                onMouseLeave={() => setHoveredDay(null)}
                style={{ position: 'absolute', inset: 0 }}
              >
                {activePoint && (
                  <div
                    style={{
                      position: 'absolute',
                      left: `${(activePoint.x / 700) * 100}%`,
                      top: `${(activePoint.y / 104) * 100}%`,
                      bottom: '0.25rem',
                      width: 1,
                      borderLeft: '1px dashed rgba(87, 227, 181, 0.45)',
                      pointerEvents: 'none',
                      transform: 'translateX(-0.5px)'
                    }}
                  />
                )}

                {chartPoints.map((p) => {
                  const isActive = hoveredDay === p.idx;
                  return (
                    <div
                      key={p.day.key}
                      onMouseEnter={() => setHoveredDay(p.idx)}
                      onClick={() => setHoveredDay((cur) => (cur === p.idx ? null : p.idx))}
                      style={{
                        position: 'absolute',
                        left: `${(p.x / 700) * 100}%`,
                        top: 0,
                        bottom: 0,
                        width: `${100 / 7}%`,
                        transform: 'translateX(-50%)',
                        cursor: 'pointer'
                      }}
                    >
                      <span
                        style={{
                          position: 'absolute',
                          left: '50%',
                          top: `${(p.y / 104) * 100}%`,
                          width: isActive ? '0.75rem' : '0.4375rem',
                          height: isActive ? '0.75rem' : '0.4375rem',
                          borderRadius: '50%',
                          background: isActive ? '#57E3B5' : '#0A100F',
                          border: `2px solid ${isActive ? '#0A100F' : '#57E3B5'}`,
                          boxShadow: isActive ? '0 0 0 0.25rem rgba(87, 227, 181, 0.25)' : 'none',
                          transform: 'translate(-50%, -50%)',
                          transition: 'all 140ms ease',
                          pointerEvents: 'none'
                        }}
                      />
                    </div>
                  );
                })}

                {activePoint && (
                  <div
                    style={{
                      position: 'absolute',
                      left: `${Math.min(84, Math.max(16, (activePoint.x / 700) * 100))}%`,
                      top: `${Math.max(4, (activePoint.y / 104) * 100 - 12)}%`,
                      transform: 'translate(-50%, -100%)',
                      background: '#13201C',
                      border: '1px solid #2A433B',
                      borderRadius: '0.75rem',
                      padding: '0.375rem 0.75rem',
                      boxShadow: '0 0.5rem 1.25rem rgba(0,0,0,0.45)',
                      pointerEvents: 'none',
                      whiteSpace: 'nowrap',
                      zIndex: 5,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.625rem',
                      fontSize: 'max(13px, 0.8125rem)',
                      lineHeight: 1.5
                    }}
                  >
                    <span style={{ color: '#9FB0AA', fontWeight: 500 }}>
                      {activePoint.day.label} {activePoint.day.dateShort}
                    </span>
                    <strong style={{ color: '#57E3B5', fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: 'max(14px, 0.875rem)' }}>
                      {formatEgp(activePoint.day.salesPiasters)}
                    </strong>
                    <span style={{ color: '#9FB0AA', fontWeight: 400 }}>
                      {activePoint.day.paidOrderCount} مدفوع
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div dir="rtl" className="st-dash-days-row">
              {analytics.days.map((day, idx) => {
                const isToday = day.isToday;
                return (
                  <button
                    key={day.key}
                    type="button"
                    className="st-dash-day-btn"
                    onMouseEnter={() => setHoveredDay(idx)}
                    onMouseLeave={() => setHoveredDay(null)}
                    onClick={() => setHoveredDay((cur) => (cur === idx ? null : idx))}
                    style={{
                      fontWeight: isToday ? 600 : 400,
                      color: isToday || hoveredDay === idx ? '#57E3B5' : '#9FB0AA'
                    }}
                  >
                    {day.label}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Wallet & Total Orders Stack (side-by-side on tablet) */}
        <div className="st-dash-side-stack">
          <Link to="/wallet" className="st-dash-wallet-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 'max(14px, 0.875rem)', fontWeight: 500, lineHeight: 1.5 }}>رصيد المحفظة</span>
              <svg aria-hidden="true" style={{ width: '1.125rem', height: '1.125rem', flex: 'none' }} viewBox="0 0 24 24" fill="none" stroke="#04201A" strokeWidth="1.8" strokeLinejoin="round">
                <path d="M3 7h16v12H3zM3 7l13-3v3M15 13h4" />
              </svg>
            </div>

            <div style={{ textAlign: 'left', whiteSpace: 'nowrap' }}>
              <strong className="st-dash-wallet-amount">
                {formatEgpValue(data.walletBalancePiasters)}
              </strong>{' '}
              <span style={{ fontSize: 'max(14px, 0.875rem)', fontWeight: 500 }}>ج.م</span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 'max(13px, 0.8125rem)', fontWeight: 500, lineHeight: 1.5, borderTop: '1px solid rgba(4,32,26,0.12)', paddingTop: '0.5rem', gap: '0.5rem' }}>
              <span>عمولة المنصة 1%</span>
              <strong style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{formatEgp(data.totalCommissionPiasters)}</strong>
            </div>
          </Link>

          <div className="st-cockpit-card st-dash-orders-kpi">
            <div>
              <span style={{ fontSize: 'max(13px, 0.8125rem)', fontWeight: 500, color: '#5B6964', lineHeight: 1.6, display: 'block' }}>إجمالي الطلبات</span>
              <strong className="st-dash-orders-count">
                {data.totalOrdersCount}
              </strong>
            </div>
            <div style={{ textAlign: 'left', fontSize: 'max(13px, 0.8125rem)', fontWeight: 400, color: '#5B6964', lineHeight: 1.6, whiteSpace: 'nowrap' }}>
              <div>{data.completedOrdersCount} مكتمل</div>
              <div>{analytics.inProgressCount} قيد الشحن</div>
            </div>
          </div>
        </div>
      </div>

      {/* ROW 2: Order Distribution + Inventory Statistics */}
      <div className="st-cockpit-mid">
        <section className="st-cockpit-card" style={{ justifyContent: 'space-between' }}>
          <h2 className="st-dash-card-title">توزيع الطلبات</h2>

          {analytics.completedCount + analytics.inProgressCount + analytics.pendingCount + analytics.cancelledCount > 0 ? (
            <div style={{ display: 'flex', gap: '0.3125rem', height: '0.5rem', width: '100%' }}>
              {analytics.completedCount > 0 && (
                <span style={{ flex: analytics.completedCount, borderRadius: '99rem', background: '#2EC896', display: 'block' }} />
              )}
              {analytics.inProgressCount > 0 && (
                <span style={{ flex: analytics.inProgressCount, borderRadius: '99rem', background: '#3B82F6', display: 'block' }} />
              )}
              {analytics.pendingCount > 0 && (
                <span style={{ flex: analytics.pendingCount, borderRadius: '99rem', background: '#D99B00', display: 'block' }} />
              )}
              {analytics.cancelledCount > 0 && (
                <span style={{ flex: analytics.cancelledCount, borderRadius: '99rem', background: '#C9362C', display: 'block' }} />
              )}
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${TICK_COUNT}, 1fr)`, gap: '0.25rem' }}>
              {analytics.tickColors.map((color, i) => (
                <span key={i} style={{ height: '0.5rem', borderRadius: '0.25rem', background: color, display: 'block' }} />
              ))}
            </div>
          )}

          <div className="st-dash-dist-grid">
            <div className="st-dash-dist-tile">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.375rem', fontSize: '0.8125rem', lineHeight: 1.6, color: '#5B6964' }}>
                <span style={{ width: '0.375rem', height: '0.375rem', borderRadius: '50%', background: '#57E3B5' }} />
                مكتمل
              </span>
              <strong className="st-dash-dist-num">{analytics.completedCount}</strong>
            </div>

            <div className="st-dash-dist-tile">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.375rem', fontSize: '0.8125rem', lineHeight: 1.6, color: '#5B6964' }}>
                <span style={{ width: '0.375rem', height: '0.375rem', borderRadius: '50%', background: '#3B82F6' }} />
                قيد الشحن
              </span>
              <strong className="st-dash-dist-num">{analytics.inProgressCount}</strong>
            </div>

            <div className="st-dash-dist-tile">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.375rem', fontSize: '0.8125rem', lineHeight: 1.6, color: '#5B6964' }}>
                <span style={{ width: '0.375rem', height: '0.375rem', borderRadius: '50%', background: '#F59E0B' }} />
                بانتظار الدفع
              </span>
              <strong className="st-dash-dist-num">{analytics.pendingCount}</strong>
            </div>

            <div className="st-dash-dist-tile">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.375rem', fontSize: '0.8125rem', lineHeight: 1.6, color: '#5B6964' }}>
                <span style={{ width: '0.375rem', height: '0.375rem', borderRadius: '50%', background: '#DC2626' }} />
                ملغي
              </span>
              <strong className="st-dash-dist-num">{analytics.cancelledCount}</strong>
            </div>
          </div>
        </section>

        <section className="st-cockpit-card" style={{ justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
            <h2 className="st-dash-card-title">إحصائيات المخزون</h2>
            <span style={{ fontSize: '0.8125rem', color: '#5B6964', fontWeight: 500, lineHeight: 1.6 }}>{totalStockUnits} قطعة</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.625rem' }}>
            <div>
              <div className="st-kv" style={{ fontSize: '0.875rem', lineHeight: 1.6, marginBottom: '0.25rem' }}>
                <span className="st-kv-label">المنتجات المنشورة</span>
                <strong style={{ fontWeight: 600 }}>{publishedProducts} من {totalProducts}</strong>
              </div>
              <div style={{ height: '0.4375rem', borderRadius: '99rem', background: '#EDF0EF', overflow: 'hidden' }}>
                <div style={{ width: `${publishedPct}%`, height: '100%', background: '#0B6B53', borderRadius: '99rem' }} />
              </div>
            </div>

            <div>
              <div className="st-kv" style={{ fontSize: '0.875rem', lineHeight: 1.6, marginBottom: '0.25rem' }}>
                <span className="st-kv-label">المتاح بالمخزون</span>
                <strong style={{ fontWeight: 600 }}>{inStockProducts} متاح · {outOfStockProducts} نفد</strong>
              </div>
              <div style={{ height: '0.4375rem', borderRadius: '99rem', background: '#EDF0EF', overflow: 'hidden', display: 'flex', gap: '0.125rem' }}>
                <div style={{ width: `${inStockPct}%`, height: '100%', background: '#57E3B5', borderRadius: '99rem' }} />
                {outStockPct > 0 && (
                  <div style={{ width: `${outStockPct}%`, height: '100%', background: '#E5989B', borderRadius: '99rem' }} />
                )}
              </div>
            </div>

            <div>
              <div className="st-kv" style={{ fontSize: '0.875rem', lineHeight: 1.6, marginBottom: '0.25rem' }}>
                <span className="st-kv-label">نجاح الدفع</span>
                <strong style={{ fontWeight: 600 }}>{analytics.paymentSuccessRate}%</strong>
              </div>
              <div style={{ height: '0.4375rem', borderRadius: '99rem', background: '#EDF0EF', overflow: 'hidden' }}>
                <div style={{ width: `${analytics.paymentSuccessRate}%`, height: '100%', background: '#0B6B53', borderRadius: '99rem' }} />
              </div>
            </div>
          </div>

          {outOfStockProducts > 0 && (
            <Link to="/products" className="st-dash-inv-alert">
              <span>
                {outOfStockProducts === 1
                  ? 'منتج واحد نفد من المخزون'
                  : `${outOfStockProducts} منتجات نفدت من المخزون`}
              </span>
              <span>←</span>
            </Link>
          )}
        </section>
      </div>

      {/* ROW 3: Recent Orders (table on tablet/desktop, card rows on mobile) */}
      <section className="st-cockpit-card st-cockpit-orders">
        <div className="st-dash-orders-head">
          <h2 className="st-dash-card-title">الطلبات الأخيرة</h2>
          <div className="st-dash-filters">
            {[
              ['ALL', `الكل ${data.recentOrders.length}`],
              ['PendingPayment', `بانتظار الدفع ${analytics.pendingCount}`],
              ['IN_PROGRESS', `قيد الشحن ${analytics.inProgressCount}`],
              ['Completed', `مكتمل ${data.completedOrdersCount}`],
              ...(data.needsRefundCount > 0 ? [['NEEDS_REFUND', `استرداد ${data.needsRefundCount}`]] : [])
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                className="st-dash-filter-btn"
                onClick={() => {
                  setFilter(key);
                  setPage(1);
                }}
                style={{
                  background: filter === key ? '#0A100F' : '#F3F5F4',
                  color: filter === key ? '#FFFFFF' : '#5B6964'
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="st-dash-table-shell">
          <div className="st-dash-table-head">
            <span>الطلب</span>
            <span>العميل</span>
            <span>الإجمالي</span>
            <span>الدفع</span>
            <span>الشحنة</span>
          </div>

          {filtered.length === 0 ? (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: '#5B6964', gap: '0.25rem', padding: '0.75rem' }}>
              <strong style={{ color: '#0B1210', fontSize: '0.875rem', lineHeight: 1.6 }}>لا توجد طلبات بعد</strong>
              <span style={{ fontSize: '0.8125rem', lineHeight: 1.6 }}>ستظهر الطلبات الجديدة هنا تلقائيًا فور إتمامها من المتجر.</span>
            </div>
          ) : (
            <>
              <div className="st-dash-table-body">
                {pageOrders.map((o) => {
                  const ps = paymentStatusLabel(o.paymentStatus);
                  const ss = o.shipmentStatus ? shipmentStatusLabel(o.shipmentStatus) : null;
                  return (
                    <div key={o.orderId} className="st-dash-order-row">
                      <Link to={`/orders/${o.orderId}`} className="st-dash-order-id">
                        {o.orderNumber}
                      </Link>
                      <span className="st-dash-order-customer">{o.customerName}</span>
                      <strong className="st-dash-order-total">{formatEgp(o.totalPiasters)}</strong>
                      <span className="st-dash-order-pay"><StatusBadge label={ps.label} variant={ps.variant} /></span>
                      <span className="st-dash-order-ship">
                        {ss ? (
                          <StatusBadge label={ss.label} variant={ss.variant} />
                        ) : o.orderStatus === 'Cancelled' ? (
                          <StatusBadge label="ملغي" variant="danger" />
                        ) : (
                          <span style={{ color: '#5B6964' }}>—</span>
                        )}
                      </span>
                    </div>
                  );
                })}
              </div>
              <div className="st-dash-orders-footer">
                <span>
                  عرض {pageStartIdx + 1}–{Math.min(pageStartIdx + ORDERS_PAGE_SIZE, filtered.length)} من {filtered.length} طلب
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
            </>
          )}
        </div>
      </section>
    </div>
  );
}
