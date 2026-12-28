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
import { OrderDetailModal } from './OrderDetailModal';

const DAY_NAMES_AR = ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];
// RTL Egyptian week order: Saturday (rightmost) -> Friday (leftmost)
const WEEK_ORDER_SAT_TO_FRI = [6, 0, 1, 2, 3, 4, 5];
const TICK_COUNT = 28;
const ORDERS_PAGE_SIZE = 4;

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
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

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
      {/* Page Header — unified with Products, Payments, Shipping, Wallet */}
      <header style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12, flex: 'none' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <h1 style={{ margin: 0, fontSize: 30, fontWeight: 600, color: '#0C100F', lineHeight: 1.25 }}>لوحة التحكم</h1>
          <p style={{ margin: 0, fontSize: 14, color: '#55645E' }}>
            تابع مبيعات متجرك والطلبات والمخزون لحظة بلحظة.
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 'none' }}>
          {data.needsRefundCount > 0 && (
            <StatusBadge label={`${data.needsRefundCount} يتطلب استرداد`} variant="danger" />
          )}
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              background: '#FFFFFF',
              border: '1px solid #E3E9E6',
              color: '#0C100F',
              borderRadius: 99,
              padding: '6px 14px',
              fontSize: 13,
              fontWeight: 500
            }}
          >
            <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#4CC99A' }} />
            مباشر
          </span>
        </div>
      </header>

      {/* ROW 1: Tall Dark Sales Hero + Compact Mint Wallet & Unified Summary Card */}
      <div className="st-cockpit-top">
        <section className="st-dash-hero">
          <div className="st-dash-kpis">
            <div
              style={{
                background: '#FAFDFB',
                border: '1.5px solid #B7E4D1',
                borderRadius: '1rem',
                padding: '0.5rem 1rem'
              }}
            >
              <span className="st-dash-kpi-label-dark" style={{ color: '#0B6B4F' }}>إجمالي المبيعات</span>
              <strong className="st-dash-big-sales">
                {formatEgpValue(data.totalPaidSalesPiasters)}{' '}
                <span style={{ fontFamily: 'var(--font-body)', fontSize: '0.875rem', fontWeight: 400, color: '#55645E' }}>ج.م</span>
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

          {/* Expansive 7-Day Smooth Curved SVG Chart */}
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
                    <stop offset="0%" stopColor="#0B6B4F" stopOpacity="0.12" />
                    <stop offset="85%" stopColor="#0B6B4F" stopOpacity="0.02" />
                    <stop offset="100%" stopColor="#0B6B4F" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <line x1="16" y1="18" x2="684" y2="18" stroke="#E2E8E5" strokeWidth="1" vectorEffect="non-scaling-stroke" />
                <line x1="16" y1="55" x2="684" y2="55" stroke="#E2E8E5" strokeWidth="1" vectorEffect="non-scaling-stroke" />
                <line x1="16" y1="92" x2="684" y2="92" stroke="#E2E8E5" strokeWidth="1" vectorEffect="non-scaling-stroke" />
                <path d={areaStr} fill="url(#stSalesArea)" />
                <path
                  d={curveStr}
                  fill="none"
                  stroke="#0B6B4F"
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
                      borderLeft: '1px dashed rgba(11, 107, 79, 0.35)',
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
                          background: filled ? '#0B6B4F' : '#F5F7F6',
                          border: `2px solid #0B6B4F`,
                          boxShadow: filled ? '0 0 0 0.25rem rgba(11, 107, 79, 0.16)' : 'none',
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
                      background: '#FFFFFF',
                      border: '1px solid #E3E9E6',
                      borderRadius: '0.75rem',
                      padding: '0.375rem 0.75rem',
                      boxShadow: '0 0.5rem 1.25rem rgba(12, 16, 15, 0.12)',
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
                    <span style={{ color: '#55645E', fontWeight: 500 }}>
                      {activePoint.day.label} {activePoint.day.dateShort}
                    </span>
                    <strong style={{ color: '#0B6B4F', fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: 'max(14px, 0.875rem)' }}>
                      {formatEgp(activePoint.day.salesPiasters)}
                    </strong>
                    <span style={{ color: '#55645E', fontWeight: 400 }}>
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
                      color: isToday || hoveredDay === idx ? '#0B6B4F' : '#55645E'
                    }}
                  >
                    {day.label}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Left Column: Compact Mint Wallet + Unified Orders & Inventory Summary Card */}
        <div className="st-dash-side-stack">
          <Link to="../wallet" className="st-dash-wallet-card">
            <span style={{ fontSize: 'max(13px, 0.8125rem)', fontWeight: 500, color: '#55645E', lineHeight: 1.4 }}>رصيد المحفظة</span>

            <div style={{ whiteSpace: 'nowrap' }}>
              <strong className="st-dash-wallet-amount">
                {formatEgpValue(data.walletBalancePiasters)}
              </strong>{' '}
              <span style={{ fontSize: 'max(13px, 0.8125rem)', fontWeight: 500, color: '#55645E' }}>ج.م</span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 'max(13px, 0.8125rem)', fontWeight: 500, color: '#55645E', lineHeight: 1.4, borderTop: '1px solid #E3E9E6', paddingTop: '0.75rem', gap: '0.5rem' }}>
              <span>عمولة المنصة 1%</span>
              <strong style={{ fontWeight: 600, color: '#0C100F', whiteSpace: 'nowrap' }}>{formatEgp(data.totalCommissionPiasters)}</strong>
            </div>
          </Link>

          <section className="st-cockpit-card st-dash-summary-card">
            {/* Orders Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 className="st-dash-card-title">الطلبات</h2>
              <strong
                style={{
                  fontFamily: 'var(--font-heading)',
                  fontWeight: 600,
                  fontSize: '1.125rem',
                  lineHeight: 1.2,
                  color: '#0B6B4F',
                  background: '#DEF5EA',
                  border: '1px solid #B7E4D1',
                  borderRadius: '99rem',
                  padding: '0.1875rem 0.75rem'
                }}
              >
                {data.totalOrdersCount}
              </strong>
            </div>

            {/* Segmented Order Distribution Bar */}
            {hasOrderDist ? (
              <div style={{ display: 'flex', gap: '0.25rem', height: 8, flex: 'none', width: '100%' }}>
                {analytics.completedCount > 0 && (
                  <span style={{ flex: analytics.completedCount, borderRadius: '99rem', background: '#0B6B4F', display: 'block', height: '100%' }} />
                )}
                {analytics.inProgressCount > 0 && (
                  <span style={{ flex: analytics.inProgressCount, borderRadius: '99rem', background: '#3B82F6', display: 'block', height: '100%' }} />
                )}
                {analytics.pendingCount > 0 && (
                  <span style={{ flex: analytics.pendingCount, borderRadius: '99rem', background: '#D99B06', display: 'block', height: '100%' }} />
                )}
                {analytics.cancelledCount > 0 && (
                  <span style={{ flex: analytics.cancelledCount, borderRadius: '99rem', background: '#C93B32', display: 'block', height: '100%' }} />
                )}
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: `repeat(${TICK_COUNT}, 1fr)`, gap: '0.1875rem', flex: 'none' }}>
                {Array.from({ length: TICK_COUNT }, (_, i) => (
                  <span key={i} style={{ height: 8, borderRadius: '0.25rem', background: '#E2E8E5', display: 'block' }} />
                ))}
              </div>
            )}

            {/* 2x2 Interactive Soft Pill Order Status Counts */}
            <div className="st-dash-summary-counts">
              <button
                type="button"
                className={`st-dash-summary-stat ${filter === 'Completed' ? 'is-active' : ''}`}
                onClick={() => {
                  setFilter((f) => (f === 'Completed' ? 'ALL' : 'Completed'));
                  setPage(1);
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', color: '#0C100F' }}>
                  <span style={{ width: '0.5rem', height: '0.5rem', borderRadius: '50%', background: '#0B6B4F', flex: 'none' }} />
                  مكتمل
                </span>
                <strong style={{ color: '#0B6B4F' }}>{analytics.completedCount}</strong>
              </button>

              <button
                type="button"
                className={`st-dash-summary-stat ${filter === 'IN_PROGRESS' ? 'is-active' : ''}`}
                onClick={() => {
                  setFilter((f) => (f === 'IN_PROGRESS' ? 'ALL' : 'IN_PROGRESS'));
                  setPage(1);
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', color: '#0C100F' }}>
                  <span style={{ width: '0.5rem', height: '0.5rem', borderRadius: '50%', background: '#3B82F6', flex: 'none' }} />
                  قيد الشحن
                </span>
                <strong style={{ color: '#0C100F' }}>{analytics.inProgressCount}</strong>
              </button>

              <button
                type="button"
                className={`st-dash-summary-stat ${filter === 'PendingPayment' ? 'is-active' : ''}`}
                onClick={() => {
                  setFilter((f) => (f === 'PendingPayment' ? 'ALL' : 'PendingPayment'));
                  setPage(1);
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', color: '#0C100F' }}>
                  <span style={{ width: '0.5rem', height: '0.5rem', borderRadius: '50%', background: '#D99B06', flex: 'none' }} />
                  بانتظار الدفع
                </span>
                <strong style={{ color: '#0C100F' }}>{analytics.pendingCount}</strong>
              </button>

              <div className="st-dash-summary-stat is-static">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', color: '#0C100F' }}>
                  <span style={{ width: '0.5rem', height: '0.5rem', borderRadius: '50%', background: '#C93B32', flex: 'none' }} />
                  ملغي
                </span>
                <strong style={{ color: '#97201A' }}>{analytics.cancelledCount}</strong>
              </div>
            </div>

            {/* Compact Inventory & Payment Health Lines */}
            <div className="st-dash-summary-meta">
              <div className="st-dash-summary-row">
                <span>المخزون</span>
                <strong style={{ color: '#0C100F' }}>{totalStockUnits} قطعة</strong>
              </div>
              <div className="st-dash-summary-row">
                <span>المنتجات المنشورة</span>
                <strong style={{ color: '#0C100F' }}>{publishedProducts} من {totalProducts}</strong>
              </div>
              <div className="st-dash-summary-row">
                <span>نجاح الدفع</span>
                <strong style={{ color: '#0B6B4F' }}>{analytics.paymentSuccessRate}%</strong>
              </div>
            </div>

            {/* Out-of-stock alert pill */}
            {outOfStockProducts > 0 && (
              <Link to="../products" className="st-dash-inv-alert">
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
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem' }}>
            <h2 className="st-dash-card-title">الطلبات الأخيرة</h2>
            <span
              style={{
                fontSize: 'max(12px, 0.75rem)',
                fontWeight: 600,
                color: '#0B6B4F',
                background: '#DEF5EA',
                border: '1px solid #B7E4D1',
                borderRadius: '99rem',
                padding: '0.1rem 0.5625rem'
              }}
            >
              {filtered.length}
            </span>
          </div>
          <div className="st-dash-filters">
            {(
              [
                ['ALL', 'الكل', data.recentOrders.length],
                ['PendingPayment', 'بانتظار الدفع', analytics.pendingCount],
                ['IN_PROGRESS', 'قيد الشحن', analytics.inProgressCount],
                ['Completed', 'مكتمل', data.completedOrdersCount],
                ...(data.needsRefundCount > 0 ? [['NEEDS_REFUND', 'استرداد', data.needsRefundCount]] : [])
              ] as Array<[string, string, number]>
            ).map(([key, label, count]) => (
              <button
                key={key}
                type="button"
                className={`st-dash-filter-btn ${filter === key ? 'is-active' : ''}`}
                onClick={() => {
                  setFilter(key);
                  setPage(1);
                }}
              >
                <span>{label}</span>
                <span className="st-dash-filter-count">{count}</span>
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
            <span aria-hidden="true" />
          </div>

          {filtered.length === 0 ? (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: '#5B6964', gap: '0.25rem', padding: '0.75rem' }}>
              <strong style={{ color: '#0B1210', fontSize: 'max(14px, 0.875rem)', lineHeight: 1.6 }}>لا توجد طلبات بعد</strong>
              <span style={{ fontSize: 'max(13px, 0.8125rem)', lineHeight: 1.6 }}>ستظهر الطلبات الجديدة هنا تلقائيًا فور إتمامها من المتجر.</span>
            </div>
          ) : (
            <>
              <div key={`${filter}-${currentPage}`} className="st-dash-table-body st-list-transition">
                {pageOrders.map((o) => {
                  const ps = paymentStatusLabel(o.paymentStatus);
                  const ss = o.shipmentStatus ? shipmentStatusLabel(o.shipmentStatus) : null;
                  const initial = (o.customerName?.trim().charAt(0) || 'ع').toUpperCase();
                  return (
                    <button
                      key={o.orderId}
                      type="button"
                      onClick={() => setSelectedOrderId(o.orderId)}
                      className="st-dash-order-row"
                    >
                      <span className="st-dash-order-id">{o.orderNumber}</span>
                      <span className="st-dash-order-customer">
                        <span className="st-dash-customer-avatar" aria-hidden="true">{initial}</span>
                        <span className="st-dash-order-customer-name">{o.customerName}</span>
                      </span>
                      <strong className="st-dash-order-total">{formatEgp(o.totalPiasters)}</strong>
                      <span className="st-dash-order-pay"><StatusBadge label={ps.label} variant={ps.variant} /></span>
                      <span className="st-dash-order-ship">
                        {ss ? (
                          <StatusBadge label={ss.label} variant={ss.variant} />
                        ) : o.orderStatus === 'Cancelled' ? (
                          <StatusBadge label="ملغي" variant="danger" />
                        ) : (
                          <span style={{ fontSize: 'max(12px, 0.75rem)', color: '#7A8A84', background: '#F3F6F5', padding: '0.15rem 0.55rem', borderRadius: '99rem' }}>
                            قيد التجهيز
                          </span>
                        )}
                      </span>
                      <span className="st-dash-order-arrow" aria-hidden="true">←</span>
                    </button>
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
                    >
                      السابق
                    </button>
                    {(() => {
                      const items: Array<number | 'ellipsis-start' | 'ellipsis-end'> = [];
                      if (totalPages <= 5) {
                        for (let i = 1; i <= totalPages; i++) items.push(i);
                      } else {
                        items.push(1);
                        const start = Math.max(2, Math.min(currentPage - 1, totalPages - 3));
                        const end = Math.min(totalPages - 1, Math.max(currentPage + 1, 3));
                        if (start > 2) items.push('ellipsis-start');
                        for (let i = start; i <= end; i++) items.push(i);
                        if (end < totalPages - 1) items.push('ellipsis-end');
                        items.push(totalPages);
                      }
                      return items.map((item) =>
                        typeof item === 'number' ? (
                          <button
                            key={item}
                            type="button"
                            className={`st-dash-page-num ${item === currentPage ? 'is-active' : ''}`}
                            onClick={() => setPage(item)}
                          >
                            {item}
                          </button>
                        ) : (
                          <span
                            key={item}
                            aria-hidden="true"
                            style={{ padding: '0 4px', color: '#7A8A84', fontSize: 14, userSelect: 'none' }}
                          >
                            …
                          </span>
                        )
                      );
                    })()}
                    <button
                      type="button"
                      className="st-dash-page-btn"
                      disabled={currentPage >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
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

      {selectedOrderId && (
        <OrderDetailModal
          orderId={selectedOrderId}
          onClose={() => setSelectedOrderId(null)}
        />
      )}
    </div>
  );
}
