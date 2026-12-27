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
const TICK_COUNT = 28;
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
    const rawMax = Math.max(...days.map((d) => d.salesPiasters), 10_000);
    // Round up to a clean even step (nearest 200 EGP = 20,000 piasters) for neat Y-axis labels
    const yStep = rawMax > 200_000 ? 50_000 : 20_000;
    const maxSales = Math.ceil(rawMax / yStep) * yStep;

    return {
      paidCount,
      completedCount,
      inProgressCount,
      pendingCount,
      cancelledCount,
      paymentSuccessRate,
      days,
      weekSalesPiasters,
      maxSales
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
  const totalStockUnits = products?.totalStockUnits ?? 0;

  const chartPoints = analytics.days.map((day, idx) => {
    const x = 650 - idx * 100;
    const ratio = day.salesPiasters > 0 ? day.salesPiasters / analytics.maxSales : 0;
    const y = 92 - ratio * 74;
    return { x, y, day, idx };
  });
  const curveStr = buildSmoothCurvePath(chartPoints);
  const areaStr =
    `${curveStr} L ${chartPoints[chartPoints.length - 1].x.toFixed(2)},102 L ${chartPoints[0].x.toFixed(2)},102 Z`;
  const activePoint = hoveredDay !== null ? chartPoints[hoveredDay] : null;
  const hasOrderDist =
    analytics.completedCount + analytics.inProgressCount + analytics.pendingCount + analytics.cancelledCount > 0;

  return (
    <div className="st-cockpit">
      {/* ROW 1: Tall Dark Sales Hero (80%) + Compact Mint Wallet & Unified Summary Card (20%) */}
      <div className="st-cockpit-top">
        <section className="st-dash-hero">
          <div className="st-dash-hero-head">
            <h1 className="st-dash-page-title">لوحة التحكم</h1>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem', flex: 'none' }}>
              {data.needsRefundCount > 0 && (
                <StatusBadge label={`${data.needsRefundCount} يتطلب استرداد`} variant="danger" />
              )}
              <span className="st-dash-live-pill">
                <span style={{ width: '0.375rem', height: '0.375rem', borderRadius: '50%', background: '#57E3B5' }} />
                مباشر
              </span>
              <Link to="/settings" className="st-dash-avatar-btn" title="إعدادات الحساب والمتجر" aria-label="إعدادات الحساب">
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
              </Link>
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
              <span className="st-dash-kpi-label-dark">مبيعات آخر 7 أيام</span>
              <strong className="st-dash-kpi-sub">
                {formatEgp(analytics.weekSalesPiasters)}
              </strong>
            </div>
            <div style={{ paddingBottom: '0.25rem' }}>
              <span className="st-dash-kpi-label-dark">طلبات مدفوعة</span>
              <strong className="st-dash-kpi-sub">{analytics.paidCount}</strong>
            </div>
          </div>

          {/* Expansive 7-Day Smooth Curved SVG Chart with Y-Axis */}
          <div className="st-dash-chart-wrap">
            <div style={{ display: 'flex', alignItems: 'stretch', gap: '0.625rem', flex: '1 1 0', minHeight: '9.5rem' }}>
              <div className="st-dash-chart-box">
                <svg
                  viewBox="0 0 700 104"
                  preserveAspectRatio="none"
                  shapeRendering="geometricPrecision"
                  style={{ width: '100%', height: '100%', display: 'block', overflow: 'visible' }}
                >
                  <defs>
                    <linearGradient id="stSalesArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#6FE3B6" stopOpacity="0.16" />
                      <stop offset="85%" stopColor="#6FE3B6" stopOpacity="0.03" />
                      <stop offset="100%" stopColor="#6FE3B6" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <line x1="16" y1="18" x2="684" y2="18" stroke="#1C2421" strokeWidth="1" vectorEffect="non-scaling-stroke" />
                  <line x1="16" y1="55" x2="684" y2="55" stroke="#1C2421" strokeWidth="1" vectorEffect="non-scaling-stroke" />
                  <line x1="16" y1="92" x2="684" y2="92" stroke="#1C2421" strokeWidth="1" vectorEffect="non-scaling-stroke" />
                  <path d={areaStr} fill="url(#stSalesArea)" />
                  <path
                    d={curveStr}
                    fill="none"
                    stroke="#6FE3B6"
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
                    const isToday = p.day.isToday;
                    const filled = isActive || isToday;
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
                            width: filled ? '0.6875rem' : '0.4375rem',
                            height: filled ? '0.6875rem' : '0.4375rem',
                            borderRadius: '50%',
                            background: filled ? '#6FE3B6' : '#0C100F',
                            border: `2px solid ${isActive ? '#0C100F' : '#6FE3B6'}`,
                            boxShadow: filled ? '0 0 0 0.25rem rgba(111, 227, 182, 0.22)' : 'none',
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
                        top: `${Math.max(8, (activePoint.y / 104) * 100 - 8)}%`,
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
                      <span style={{ color: '#9AA8A2', fontWeight: 500 }}>
                        {activePoint.day.label} {activePoint.day.dateShort}
                      </span>
                      <strong style={{ color: '#6FE3B6', fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: 'max(14px, 0.875rem)' }}>
                        {formatEgp(activePoint.day.salesPiasters)}
                      </strong>
                      <span style={{ color: '#9AA8A2', fontWeight: 400 }}>
                        {activePoint.day.paidOrderCount} مدفوع
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Y-Axis ticks aligned with the 3 horizontal gridlines */}
              <div
                aria-hidden="true"
                dir="ltr"
                style={{
                  position: 'relative',
                  flex: 'none',
                  width: '3.25rem',
                  fontSize: 'max(13px, 0.8125rem)',
                  color: '#9AA8A2',
                  textAlign: 'left',
                  userSelect: 'none'
                }}
              >
                <span style={{ position: 'absolute', left: 0, top: `${(18 / 104) * 100}%`, transform: 'translateY(-50%)', whiteSpace: 'nowrap' }}>
                  {formatEgpValue(analytics.maxSales)}
                </span>
                <span style={{ position: 'absolute', left: 0, top: `${(55 / 104) * 100}%`, transform: 'translateY(-50%)', whiteSpace: 'nowrap' }}>
                  {formatEgpValue(Math.round(analytics.maxSales / 2))}
                </span>
                <span style={{ position: 'absolute', left: 0, top: `${(92 / 104) * 100}%`, transform: 'translateY(-50%)', whiteSpace: 'nowrap' }}>
                  0
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '0.625rem' }}>
              <div dir="rtl" className="st-dash-days-row" style={{ flex: 1 }}>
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
                        color: isToday || hoveredDay === idx ? '#6FE3B6' : '#9AA8A2'
                      }}
                    >
                      {day.label}
                    </button>
                  );
                })}
              </div>
              <span aria-hidden="true" style={{ flex: 'none', width: '3.25rem' }} />
            </div>
          </div>
        </section>

        {/* Left Column: Compact Mint Wallet + Unified Orders & Inventory Summary Card */}
        <div className="st-dash-side-stack">
          <Link to="/wallet" className="st-dash-wallet-card">
            <span style={{ fontSize: 'max(13px, 0.8125rem)', fontWeight: 500, lineHeight: 1.4 }}>رصيد المحفظة</span>

            <div style={{ whiteSpace: 'nowrap' }}>
              <strong className="st-dash-wallet-amount">
                {formatEgpValue(data.walletBalancePiasters)}
              </strong>{' '}
              <span style={{ fontSize: 'max(13px, 0.8125rem)', fontWeight: 500 }}>ج.م</span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 'max(13px, 0.8125rem)', fontWeight: 500, lineHeight: 1.4, borderTop: '1px solid #5FC79F', paddingTop: '0.75rem', gap: '0.5rem' }}>
              <span>عمولة المنصة 1%</span>
              <strong style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{formatEgp(data.totalCommissionPiasters)}</strong>
            </div>
          </Link>

          <section className="st-cockpit-card st-dash-summary-card">
            {/* Orders Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 className="st-dash-card-title">الطلبات</h2>
              <strong style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: '1.375rem', lineHeight: 1.2 }}>
                {data.totalOrdersCount}
              </strong>
            </div>

            {/* Segmented Order Distribution Bar */}
            {hasOrderDist ? (
              <div style={{ display: 'flex', gap: '0.25rem', height: '0.4375rem', width: '100%' }}>
                {analytics.completedCount > 0 && (
                  <span style={{ flex: analytics.completedCount, borderRadius: '99rem', background: '#4CC99A', display: 'block' }} />
                )}
                {analytics.inProgressCount > 0 && (
                  <span style={{ flex: analytics.inProgressCount, borderRadius: '99rem', background: '#4C7DF0', display: 'block' }} />
                )}
                {analytics.pendingCount > 0 && (
                  <span style={{ flex: analytics.pendingCount, borderRadius: '99rem', background: '#D49A0A', display: 'block' }} />
                )}
                {analytics.cancelledCount > 0 && (
                  <span style={{ flex: analytics.cancelledCount, borderRadius: '99rem', background: '#C0352B', display: 'block' }} />
                )}
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: `repeat(${TICK_COUNT}, 1fr)`, gap: '0.1875rem' }}>
                {Array.from({ length: TICK_COUNT }, (_, i) => (
                  <span key={i} style={{ height: '0.4375rem', borderRadius: '0.25rem', background: '#EAEFED', display: 'block' }} />
                ))}
              </div>
            )}

            {/* 2x2 Soft Pill Order Status Counts */}
            <div className="st-dash-summary-counts">
              <div className="st-dash-summary-stat">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', color: '#0C100F' }}>
                  <span style={{ width: '0.5rem', height: '0.5rem', borderRadius: '50%', background: '#4CC99A', flex: 'none' }} />
                  مكتمل
                </span>
                <strong>{analytics.completedCount}</strong>
              </div>

              <div className="st-dash-summary-stat">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', color: '#0C100F' }}>
                  <span style={{ width: '0.5rem', height: '0.5rem', borderRadius: '50%', background: '#4C7DF0', flex: 'none' }} />
                  قيد الشحن
                </span>
                <strong>{analytics.inProgressCount}</strong>
              </div>

              <div className="st-dash-summary-stat">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', color: '#0C100F' }}>
                  <span style={{ width: '0.5rem', height: '0.5rem', borderRadius: '50%', background: '#D49A0A', flex: 'none' }} />
                  بانتظار الدفع
                </span>
                <strong>{analytics.pendingCount}</strong>
              </div>

              <div className="st-dash-summary-stat">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', color: '#0C100F' }}>
                  <span style={{ width: '0.5rem', height: '0.5rem', borderRadius: '50%', background: '#C0352B', flex: 'none' }} />
                  ملغي
                </span>
                <strong>{analytics.cancelledCount}</strong>
              </div>
            </div>

            {/* Compact Inventory & Payment Health Lines */}
            <div className="st-dash-summary-meta">
              <div className="st-dash-summary-row">
                <span style={{ color: '#5B6964' }}>المخزون</span>
                <strong>{totalStockUnits} قطعة</strong>
              </div>
              <div className="st-dash-summary-row">
                <span style={{ color: '#5B6964' }}>المنتجات المنشورة</span>
                <strong>{publishedProducts} من {totalProducts}</strong>
              </div>
              <div className="st-dash-summary-row">
                <span style={{ color: '#5B6964' }}>نجاح الدفع</span>
                <strong>{analytics.paymentSuccessRate}%</strong>
              </div>
            </div>

            {/* Out-of-stock alert pill */}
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
      </div>

      {/* ROW 2: Full-Width Recent Orders Card */}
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
              <strong style={{ color: '#0B1210', fontSize: 'max(14px, 0.875rem)', lineHeight: 1.6 }}>لا توجد طلبات بعد</strong>
              <span style={{ fontSize: 'max(13px, 0.8125rem)', lineHeight: 1.6 }}>ستظهر الطلبات الجديدة هنا تلقائيًا فور إتمامها من المتجر.</span>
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
