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

    // Catmull-Rom tension = 0.22 with Y clamped to avoid dipping below baseline or overshooting peaks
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

    // Build 34-tick segmented bar colors for Order Distribution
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

  if (isLoading) return <div style={{ color: '#5B6964', padding: 24 }}>جاري تحميل لوحة التحكم...</div>;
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

  // Build smooth SVG cubic Bézier curve for the 7-day sales chart (viewBox 700 x 104)
  // RTL order: idx 0 (Saturday) is rightmost at x=650, idx 6 (Friday) is leftmost at x=50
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
      {/* ROW 1: Dark Sales Hero (76%) + Mint Wallet & Orders Stack (24%) */}
      <div className="st-cockpit-top">
        {/* Dark Sales Hero Card */}
        <section
          style={{
            background: '#0A100F',
            color: '#FFFFFF',
            borderRadius: 22,
            padding: '16px 24px 12px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            minHeight: 0
          }}
        >
          {/* Top Header + Live Pill */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
            <div>
              <h1 style={{ fontFamily: 'var(--font-heading)', fontSize: 28, fontWeight: 600, color: '#FFFFFF', lineHeight: 1.25 }}>لوحة التحكم</h1>
              <p style={{ color: '#9FB0AA', fontSize: 13, lineHeight: 1.6, marginTop: 2 }}>
                تابع مبيعات متجرك والطلبات والمخزون لحظة بلحظة.
              </p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              {data.needsRefundCount > 0 && (
                <StatusBadge label={`${data.needsRefundCount} يتطلب استرداد`} variant="danger" />
              )}
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  border: '1px solid #22352F',
                  background: '#111C19',
                  color: '#9FB0AA',
                  borderRadius: 99,
                  padding: '3px 12px',
                  fontSize: 13,
                  lineHeight: 1.4
                }}
              >
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#57E3B5' }} />
                مباشر
              </span>
            </div>
          </div>

          {/* Inline Sales KPIs */}
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 30, flexWrap: 'wrap', marginTop: 2 }}>
            <div>
              <span style={{ fontSize: 13, color: '#9FB0AA', lineHeight: 1.6, display: 'block' }}>إجمالي المبيعات</span>
              <strong style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: 38, lineHeight: 1.2 }}>
                {formatEgpValue(data.totalPaidSalesPiasters)}{' '}
                <span style={{ fontFamily: 'var(--font-body)', fontSize: 14, fontWeight: 400, color: '#9FB0AA' }}>ج.م</span>
              </strong>
            </div>
            <div style={{ paddingBottom: 4 }}>
              <span style={{ fontSize: 13, color: '#9FB0AA', lineHeight: 1.6, display: 'block' }}>طلبات مدفوعة</span>
              <strong style={{ fontFamily: 'var(--font-heading)', fontWeight: 500, fontSize: 20, lineHeight: 1.2 }}>{analytics.paidCount}</strong>
            </div>
            <div style={{ paddingBottom: 4 }}>
              <span style={{ fontSize: 13, color: '#9FB0AA', lineHeight: 1.6, display: 'block' }}>مبيعات آخر 7 أيام</span>
              <strong style={{ fontFamily: 'var(--font-heading)', fontWeight: 500, fontSize: 20, lineHeight: 1.2 }}>
                {formatEgp(analytics.weekSalesPiasters)}
              </strong>
            </div>
          </div>

          {/* 7-Day Smooth Curved Chart + Interactive Hover Points + Weekday Axis */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 2 }}>
            <div style={{ position: 'relative', width: '100%', height: 68 }}>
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

              {/* Crisp HTML overlay for hover hit zones, circular points, guide line & tooltip */}
              <div
                onMouseLeave={() => setHoveredDay(null)}
                style={{ position: 'absolute', inset: 0 }}
              >
                {/* Vertical guide line on hover */}
                {activePoint && (
                  <div
                    style={{
                      position: 'absolute',
                      left: `${(activePoint.x / 700) * 100}%`,
                      top: `${(activePoint.y / 104) * 100}%`,
                      bottom: 4,
                      width: 1,
                      borderLeft: '1px dashed rgba(87, 227, 181, 0.45)',
                      pointerEvents: 'none',
                      transform: 'translateX(-0.5px)'
                    }}
                  />
                )}

                {/* Crisp circular data points */}
                {chartPoints.map((p) => {
                  const isActive = hoveredDay === p.idx;
                  return (
                    <div
                      key={p.day.key}
                      onMouseEnter={() => setHoveredDay(p.idx)}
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
                          width: isActive ? 12 : 7,
                          height: isActive ? 12 : 7,
                          borderRadius: '50%',
                          background: isActive ? '#57E3B5' : '#0A100F',
                          border: `2px solid ${isActive ? '#0A100F' : '#57E3B5'}`,
                          boxShadow: isActive ? '0 0 0 4px rgba(87, 227, 181, 0.25)' : 'none',
                          transform: 'translate(-50%, -50%)',
                          transition: 'all 140ms ease',
                          pointerEvents: 'none'
                        }}
                      />
                    </div>
                  );
                })}

                {/* Floating tooltip above active point */}
                {activePoint && (
                  <div
                    style={{
                      position: 'absolute',
                      left: `${Math.min(88, Math.max(12, (activePoint.x / 700) * 100))}%`,
                      top: `${Math.max(4, (activePoint.y / 104) * 100 - 12)}%`,
                      transform: 'translate(-50%, -100%)',
                      background: '#13201C',
                      border: '1px solid #2A433B',
                      borderRadius: 12,
                      padding: '6px 12px',
                      boxShadow: '0 8px 20px rgba(0,0,0,0.45)',
                      pointerEvents: 'none',
                      whiteSpace: 'nowrap',
                      zIndex: 5,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      fontSize: 13,
                      lineHeight: 1.5
                    }}
                  >
                    <span style={{ color: '#9FB0AA', fontWeight: 500 }}>
                      {activePoint.day.label} {activePoint.day.dateShort}
                    </span>
                    <strong style={{ color: '#57E3B5', fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: 14 }}>
                      {formatEgp(activePoint.day.salesPiasters)}
                    </strong>
                    <span style={{ color: '#9FB0AA' }}>
                      {activePoint.day.paidOrderCount} مدفوع
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div dir="rtl" style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', textAlign: 'center' }}>
              {analytics.days.map((day, idx) => {
                const isToday = day.isToday;
                return (
                  <button
                    key={day.key}
                    type="button"
                    onMouseEnter={() => setHoveredDay(idx)}
                    onMouseLeave={() => setHoveredDay(null)}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      padding: '2px 0',
                      cursor: 'pointer',
                      fontSize: 13,
                      lineHeight: 1.5,
                      fontFamily: 'inherit',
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

        {/* Left Column: Mint Wallet Card + White Total Orders Card */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minHeight: 0 }}>
          <Link
            to="/wallet"
            style={{
              flex: 1.4,
              background: '#57E3B5',
              color: '#04201A',
              borderRadius: 20,
              padding: '15px 18px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              textDecoration: 'none'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 14, fontWeight: 600, lineHeight: 1.5 }}>رصيد المحفظة</span>
              <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#04201A" strokeWidth="1.8" strokeLinejoin="round">
                <path d="M3 7h16v12H3zM3 7l13-3v3M15 13h4" />
              </svg>
            </div>

            <div style={{ textAlign: 'left' }}>
              <strong style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: 36, lineHeight: 1.2 }}>
                {formatEgpValue(data.walletBalancePiasters)}
              </strong>{' '}
              <span style={{ fontSize: 14, fontWeight: 500 }}>ج.م</span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13, lineHeight: 1.5, borderTop: '1px solid rgba(4,32,26,0.12)', paddingTop: 8 }}>
              <span>عمولة المنصة 1%</span>
              <strong style={{ fontWeight: 600 }}>{formatEgp(data.totalCommissionPiasters)}</strong>
            </div>
          </Link>

          <div
            className="st-cockpit-card"
            style={{
              flex: 0.85,
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '12px 18px'
            }}
          >
            <div>
              <span style={{ fontSize: 13, color: '#5B6964', lineHeight: 1.6, display: 'block' }}>إجمالي الطلبات</span>
              <strong style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: 32, lineHeight: 1.2 }}>
                {data.totalOrdersCount}
              </strong>
            </div>
            <div style={{ textAlign: 'left', fontSize: 13, color: '#5B6964', lineHeight: 1.6 }}>
              <div>{data.completedOrdersCount} مكتمل</div>
              <div>{analytics.inProgressCount} قيد الشحن</div>
            </div>
          </div>
        </div>
      </div>

      {/* ROW 2: 50/50 Split — Order Distribution + Inventory Statistics */}
      <div className="st-cockpit-mid">
        {/* Right 50%: Order Distribution with Segmented Strip + 2x2 Grid */}
        <section className="st-cockpit-card" style={{ justifyContent: 'space-between' }}>
          <h2 style={{ fontFamily: 'var(--font-heading)', fontSize: 18, fontWeight: 600, lineHeight: 1.35 }}>توزيع الطلبات</h2>

          {/* Order Distribution Bar: proportional rounded segments when populated, ticks when empty */}
          {analytics.completedCount + analytics.inProgressCount + analytics.pendingCount + analytics.cancelledCount > 0 ? (
            <div style={{ display: 'flex', gap: 5, height: 8, width: '100%' }}>
              {analytics.completedCount > 0 && (
                <span style={{ flex: analytics.completedCount, borderRadius: 99, background: '#2EC896', display: 'block' }} />
              )}
              {analytics.inProgressCount > 0 && (
                <span style={{ flex: analytics.inProgressCount, borderRadius: 99, background: '#3B82F6', display: 'block' }} />
              )}
              {analytics.pendingCount > 0 && (
                <span style={{ flex: analytics.pendingCount, borderRadius: 99, background: '#D99B00', display: 'block' }} />
              )}
              {analytics.cancelledCount > 0 && (
                <span style={{ flex: analytics.cancelledCount, borderRadius: 99, background: '#C9362C', display: 'block' }} />
              )}
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${TICK_COUNT}, 1fr)`, gap: 4 }}>
              {analytics.tickColors.map((color, i) => (
                <span key={i} style={{ height: 8, borderRadius: 4, background: color, display: 'block' }} />
              ))}
            </div>
          )}

          {/* 2x2 Status Tiles */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, flex: 1 }}>
            <div style={{ background: '#F6F7F7', borderRadius: 14, padding: '8px 14px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, lineHeight: 1.6, color: '#5B6964' }}>
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#57E3B5' }} />
                مكتمل
              </span>
              <strong style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: 20, lineHeight: 1.2 }}>{analytics.completedCount}</strong>
            </div>

            <div style={{ background: '#F6F7F7', borderRadius: 14, padding: '8px 14px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, lineHeight: 1.6, color: '#5B6964' }}>
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#3B82F6' }} />
                قيد الشحن
              </span>
              <strong style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: 20, lineHeight: 1.2 }}>{analytics.inProgressCount}</strong>
            </div>

            <div style={{ background: '#F6F7F7', borderRadius: 14, padding: '8px 14px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, lineHeight: 1.6, color: '#5B6964' }}>
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#F59E0B' }} />
                بانتظار الدفع
              </span>
              <strong style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: 20, lineHeight: 1.2 }}>{analytics.pendingCount}</strong>
            </div>

            <div style={{ background: '#F6F7F7', borderRadius: 14, padding: '8px 14px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, lineHeight: 1.6, color: '#5B6964' }}>
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#DC2626' }} />
                ملغي
              </span>
              <strong style={{ fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: 20, lineHeight: 1.2 }}>{analytics.cancelledCount}</strong>
            </div>
          </div>
        </section>

        {/* Left 50%: Inventory Statistics */}
        <section className="st-cockpit-card" style={{ justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 style={{ fontFamily: 'var(--font-heading)', fontSize: 18, fontWeight: 600, lineHeight: 1.35 }}>إحصائيات المخزون</h2>
            <span style={{ fontSize: 13, color: '#5B6964', fontWeight: 500, lineHeight: 1.6 }}>{totalStockUnits} قطعة</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div>
              <div className="st-kv" style={{ fontSize: 14, lineHeight: 1.6, marginBottom: 4 }}>
                <span className="st-kv-label">المنتجات المنشورة</span>
                <strong style={{ fontWeight: 600 }}>{publishedProducts} من {totalProducts}</strong>
              </div>
              <div style={{ height: 7, borderRadius: 99, background: '#EDF0EF', overflow: 'hidden' }}>
                <div style={{ width: `${publishedPct}%`, height: '100%', background: '#0B6B53', borderRadius: 99 }} />
              </div>
            </div>

            <div>
              <div className="st-kv" style={{ fontSize: 14, lineHeight: 1.6, marginBottom: 4 }}>
                <span className="st-kv-label">المتاح بالمخزون</span>
                <strong style={{ fontWeight: 600 }}>{inStockProducts} متاح · {outOfStockProducts} نفد</strong>
              </div>
              <div style={{ height: 7, borderRadius: 99, background: '#EDF0EF', overflow: 'hidden', display: 'flex', gap: 2 }}>
                <div style={{ width: `${inStockPct}%`, height: '100%', background: '#57E3B5', borderRadius: 99 }} />
                {outStockPct > 0 && (
                  <div style={{ width: `${outStockPct}%`, height: '100%', background: '#E5989B', borderRadius: 99 }} />
                )}
              </div>
            </div>

            <div>
              <div className="st-kv" style={{ fontSize: 14, lineHeight: 1.6, marginBottom: 4 }}>
                <span className="st-kv-label">نجاح الدفع</span>
                <strong style={{ fontWeight: 600 }}>{analytics.paymentSuccessRate}%</strong>
              </div>
              <div style={{ height: 7, borderRadius: 99, background: '#EDF0EF', overflow: 'hidden' }}>
                <div style={{ width: `${analytics.paymentSuccessRate}%`, height: '100%', background: '#0B6B53', borderRadius: 99 }} />
              </div>
            </div>
          </div>

          {outOfStockProducts > 0 && (
            <Link
              to="/products"
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                background: '#FDECEC',
                color: '#8C2317',
                borderRadius: 12,
                padding: '7px 14px',
                fontSize: 14,
                lineHeight: 1.5,
                fontWeight: 600
              }}
            >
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

      {/* ROW 3: Full-Width Recent Orders Card (takes remaining height; only rows scroll) */}
      <section className="st-cockpit-card st-cockpit-orders" style={{ gap: 8 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, flex: 'none' }}>
          <h2 style={{ fontFamily: 'var(--font-heading)', fontSize: 18, fontWeight: 600, lineHeight: 1.35 }}>الطلبات الأخيرة</h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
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
                onClick={() => {
                  setFilter(key);
                  setPage(1);
                }}
                style={{
                  border: 'none',
                  cursor: 'pointer',
                  borderRadius: 99,
                  padding: '4px 13px',
                  fontSize: 13,
                  lineHeight: 1.5,
                  fontWeight: 600,
                  fontFamily: 'inherit',
                  background: filter === key ? '#0A100F' : '#F3F5F4',
                  color: filter === key ? '#FFFFFF' : '#5B6964'
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Fixed Table Header + Scrollable Rows Container */}
        <div style={{ flex: '1 1 0', minHeight: 0, display: 'flex', flexDirection: 'column' }}>
          <div
            style={{
              flex: 'none',
              display: 'grid',
              gridTemplateColumns: '1.1fr 1.3fr 1fr 1fr 1fr',
              background: '#F6F7F7',
              borderRadius: 10,
              padding: '6px 14px',
              fontSize: 13,
              lineHeight: 1.6,
              color: '#5B6964',
              fontWeight: 500
            }}
          >
            <span>الطلب</span>
            <span>العميل</span>
            <span>الإجمالي</span>
            <span>الدفع</span>
            <span>الشحنة</span>
          </div>

          {filtered.length === 0 ? (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: '#5B6964', gap: 4, padding: 12 }}>
              <strong style={{ color: '#0B1210', fontSize: 14, lineHeight: 1.6 }}>لا توجد طلبات بعد</strong>
              <span style={{ fontSize: 13, lineHeight: 1.6 }}>ستظهر الطلبات الجديدة هنا تلقائيًا فور إتمامها من المتجر.</span>
            </div>
          ) : (
            <>
              <div style={{ flex: '1 1 0', minHeight: 0, overflowY: 'auto' }}>
                {pageOrders.map((o) => {
                  const ps = paymentStatusLabel(o.paymentStatus);
                  const ss = o.shipmentStatus ? shipmentStatusLabel(o.shipmentStatus) : null;
                  return (
                    <div
                      key={o.orderId}
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '1.1fr 1.3fr 1fr 1fr 1fr',
                        alignItems: 'center',
                        padding: '6px 14px',
                        borderBottom: '1px solid #EEF1F0',
                        fontSize: 14,
                        lineHeight: 1.6
                      }}
                    >
                      <Link
                        to={`/orders/${o.orderId}`}
                        style={{ fontWeight: 600, direction: 'ltr', unicodeBidi: 'embed', textAlign: 'right' }}
                      >
                        {o.orderNumber}
                      </Link>
                      <span>{o.customerName}</span>
                      <strong style={{ fontWeight: 600 }}>{formatEgp(o.totalPiasters)}</strong>
                      <span><StatusBadge label={ps.label} variant={ps.variant} /></span>
                      <span>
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
              <div
                style={{
                  flex: 'none',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 12,
                  padding: '6px 14px 0',
                  fontSize: 13,
                  lineHeight: 1.5,
                  color: '#5B6964'
                }}
              >
                <span>
                  عرض {pageStartIdx + 1}–{Math.min(pageStartIdx + ORDERS_PAGE_SIZE, filtered.length)} من {filtered.length} طلب
                </span>
                {totalPages > 1 && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <button
                      type="button"
                      disabled={currentPage <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      style={{
                        border: 'none',
                        borderRadius: 99,
                        padding: '3px 12px',
                        fontSize: 13,
                        lineHeight: 1.5,
                        fontWeight: 500,
                        fontFamily: 'inherit',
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
                        onClick={() => setPage(n)}
                        style={{
                          border: 'none',
                          borderRadius: 99,
                          minWidth: 28,
                          height: 28,
                          padding: '0 8px',
                          fontSize: 13,
                          fontWeight: 600,
                          fontFamily: 'var(--font-heading)',
                          background: n === currentPage ? '#0A100F' : '#F3F5F4',
                          color: n === currentPage ? '#FFFFFF' : '#5B6964',
                          cursor: 'pointer'
                        }}
                      >
                        {n}
                      </button>
                    ))}
                    <button
                      type="button"
                      disabled={currentPage >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                      style={{
                        border: 'none',
                        borderRadius: 99,
                        padding: '3px 12px',
                        fontSize: 13,
                        lineHeight: 1.5,
                        fontWeight: 500,
                        fontFamily: 'inherit',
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
