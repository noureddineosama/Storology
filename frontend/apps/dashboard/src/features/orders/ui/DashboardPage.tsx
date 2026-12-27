import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  StatusBadge,
  formatEgp,
  formatEgpValue,
  orderStatusLabel,
  paymentStatusLabel,
  shipmentStatusLabel
} from '@storology/ui';
import { api } from '../../../shared/api';

const DAY_NAMES_AR = ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];

export function DashboardPage() {
  const [filter, setFilter] = useState<string>('ALL');
  const [hoveredDay, setHoveredDay] = useState<number | null>(null);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => api.getDashboard()
  });

  const { data: products } = useQuery({
    queryKey: ['dashboard-products-stats'],
    queryFn: () => api.listProducts({ page: 1, pageSize: 5 })
  });

  const analytics = useMemo(() => {
    const orders = data?.recentOrders ?? [];
    const total = Math.max(data?.totalOrdersCount ?? 0, orders.length);
    const paidOrders = orders.filter((o) => o.paymentStatus === 'Paid');
    const aovPiasters = paidOrders.length > 0
      ? Math.round(paidOrders.reduce((s, o) => s + o.totalPiasters, 0) / paidOrders.length)
      : 0;
    const completionRate = total > 0
      ? Math.round(((data?.completedOrdersCount ?? 0) / total) * 100)
      : 0;
    const paymentSuccessRate = orders.length > 0
      ? Math.round((paidOrders.length / orders.length) * 100)
      : 0;

    const today = new Date();
    const days = Array.from({ length: 7 }, (_, idx) => {
      const d = new Date(today);
      d.setDate(today.getDate() - (6 - idx));
      const key = d.toISOString().slice(0, 10);
      const dayOrders = orders.filter((o) => o.createdAtUtc.slice(0, 10) === key);
      const salesPiasters = dayOrders
        .filter((o) => o.paymentStatus === 'Paid')
        .reduce((s, o) => s + o.totalPiasters, 0);
      return {
        key,
        label: DAY_NAMES_AR[d.getDay()],
        dateShort: `${d.getDate()}/${d.getMonth() + 1}`,
        salesPiasters,
        orderCount: dayOrders.length
      };
    });

    const maxSales = Math.max(...days.map((d) => d.salesPiasters), 10_000);

    const completed = orders.filter((o) => o.orderStatus === 'Completed').length;
    const inProgress = orders.filter((o) => o.orderStatus === 'Confirmed' || o.orderStatus === 'Processing' || o.orderStatus === 'Shipped').length;
    const pending = orders.filter((o) => o.orderStatus === 'PendingPayment').length;
    const cancelled = orders.filter((o) => o.orderStatus === 'Cancelled').length;
    const donutTotal = Math.max(completed + inProgress + pending + cancelled, 1);

    const segments = [
      { label: 'مكتمل', count: completed, color: '#57E3B5' },
      { label: 'قيد الشحن', count: inProgress, color: '#0B6B53' },
      { label: 'بانتظار الدفع', count: pending, color: '#F59E0B' },
      { label: 'ملغي', count: cancelled, color: '#DC2626' }
    ];

    return {
      aovPiasters,
      completionRate,
      paymentSuccessRate,
      days,
      maxSales,
      segments,
      donutTotal,
      paidCount: paidOrders.length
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

  const pendingCount = data.recentOrders.filter((o) => o.orderStatus === 'PendingPayment').length;
  const inProgressCount = data.recentOrders.filter(
    (o) => o.orderStatus === 'Confirmed' || o.orderStatus === 'Processing' || o.orderStatus === 'Shipped'
  ).length;

  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  const totalProducts = products?.totalProducts ?? 0;
  const publishedProducts = products?.publishedCount ?? 0;
  const outOfStockProducts = products?.outOfStockCount ?? 0;
  const totalStockUnits = products?.totalStockUnits ?? 0;
  const publishedPct = totalProducts > 0 ? Math.round((publishedProducts / totalProducts) * 100) : 0;
  const inStockPct = totalProducts > 0 ? Math.round(((totalProducts - outOfStockProducts) / totalProducts) * 100) : 0;

  return (
    <div className="st-cockpit">
      {/* Row 1: Compact Executive Header */}
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <h1 style={{ fontSize: 26, fontWeight: 600 }}>لوحة التحكم</h1>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              background: '#DCF7EC',
              color: '#0A5A43',
              padding: '3px 12px',
              borderRadius: 99,
              fontSize: 12,
              fontWeight: 600
            }}
          >
            <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#0B6B53' }} />
            مباشر · SignalR
          </span>
          {data.needsRefundCount > 0 && (
            <StatusBadge label={`تنبيه: ${data.needsRefundCount} يتطلب استرداد`} variant="danger" />
          )}
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <Link to="/products" className="st-btn st-btn-outline" style={{ minHeight: 40, padding: '0 18px', fontSize: 14 }}>
            المنتجات
          </Link>
          <Link to="/settings" className="st-btn st-btn-dark" style={{ minHeight: 40, padding: '0 18px', fontSize: 14 }}>
            الإعدادات
          </Link>
        </div>
      </header>

      {/* Row 2: 4 Sleek Compact KPI Cards */}
      <div className="st-cockpit-kpis">
        <div className="st-cockpit-card" style={{ gap: 4, padding: '14px 18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 13, color: '#5B6964' }}>إجمالي المبيعات</span>
            <span style={{ width: 28, height: 28, borderRadius: 9, background: '#DCF7EC', color: '#0A5A43', display: 'grid', placeItems: 'center', fontSize: 13, fontWeight: 700 }}>ج</span>
          </div>
          <strong style={{ font: "600 26px 'Readex Pro', sans-serif", color: '#0B6B53', lineHeight: 1.2 }}>
            {formatEgpValue(data.totalPaidSalesPiasters)} <span style={{ fontSize: 14, fontWeight: 500, color: '#5B6964' }}>ج.م</span>
          </strong>
          <span style={{ fontSize: 12, color: '#5B6964' }}>{analytics.paidCount} طلب مدفوع</span>
        </div>

        <div className="st-cockpit-card" style={{ gap: 4, padding: '14px 18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 13, color: '#5B6964' }}>متوسط الطلب (AOV)</span>
            <span style={{ width: 28, height: 28, borderRadius: 9, background: '#EDF0EF', color: '#3F4C48', display: 'grid', placeItems: 'center', fontSize: 12, fontWeight: 700 }}>%</span>
          </div>
          <strong style={{ font: "600 26px 'Readex Pro', sans-serif", lineHeight: 1.2 }}>
            {formatEgpValue(analytics.aovPiasters)} <span style={{ fontSize: 14, fontWeight: 500, color: '#5B6964' }}>ج.م</span>
          </strong>
          <span style={{ fontSize: 12, color: '#5B6964' }}>لكل عملية دفع ناجحة</span>
        </div>

        <div className="st-cockpit-card" style={{ gap: 4, padding: '14px 18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 13, color: '#5B6964' }}>نسبة إتمام الطلبات</span>
            <span style={{ width: 28, height: 28, borderRadius: 9, background: '#DCF7EC', color: '#0A5A43', display: 'grid', placeItems: 'center', fontSize: 13, fontWeight: 700 }}>✓</span>
          </div>
          <strong style={{ font: "600 26px 'Readex Pro', sans-serif", lineHeight: 1.2 }}>
            {analytics.completionRate}%
          </strong>
          <span style={{ fontSize: 12, color: '#5B6964' }}>{data.completedOrdersCount} مكتمل من {data.totalOrdersCount}</span>
        </div>

        <div className="st-cockpit-card" style={{ gap: 4, padding: '14px 18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 13, color: '#5B6964' }}>رصيد المحفظة</span>
            <span style={{ width: 28, height: 28, borderRadius: 9, background: '#FFF1D6', color: '#6B4600', display: 'grid', placeItems: 'center', fontSize: 12, fontWeight: 700 }}>1%</span>
          </div>
          <strong style={{ font: "600 26px 'Readex Pro', sans-serif", lineHeight: 1.2 }}>
            {formatEgpValue(data.walletBalancePiasters)} <span style={{ fontSize: 14, fontWeight: 500, color: '#5B6964' }}>ج.م</span>
          </strong>
          <span style={{ fontSize: 12, color: '#5B6964' }}>العمولات: {formatEgp(data.totalCommissionPiasters)}</span>
        </div>
      </div>

      {/* Row 3: 3-Column Analytics Row (Bar Chart + Donut + Store Health) */}
      <div className="st-cockpit-charts">
        {/* Col 1: Dark 7-Day Sales Bar Chart */}
        <section
          style={{
            background: 'linear-gradient(160deg, #0E1B18 0%, #0A100F 100%)',
            color: '#FFFFFF',
            borderRadius: 22,
            padding: '18px 22px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: 12,
            minHeight: 0,
            border: '1px solid #1C2B26'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
            <div>
              <p style={{ color: '#AEBDB8', fontSize: 12 }}>أداء المبيعات · آخر 7 أيام</p>
              <strong style={{ font: "600 24px 'Readex Pro', sans-serif" }}>{formatEgp(data.totalPaidSalesPiasters)}</strong>
            </div>
            <span style={{ fontSize: 12, color: '#57E3B5', background: 'rgba(87, 227, 181, 0.1)', padding: '4px 12px', borderRadius: 99 }}>
              {hoveredDay !== null
                ? `${analytics.days[hoveredDay].label} (${analytics.days[hoveredDay].dateShort}): ${formatEgp(analytics.days[hoveredDay].salesPiasters)}`
                : 'مباشر'}
            </span>
          </div>

          <div
            style={{
              flex: 1,
              minHeight: 110,
              display: 'flex',
              alignItems: 'flex-end',
              gap: 10,
              paddingTop: 8,
              backgroundImage: 'repeating-linear-gradient(to top, rgba(255,255,255,0.04) 0 1px, transparent 1px 36px)'
            }}
          >
            {analytics.days.map((day, idx) => {
              const pct = day.salesPiasters > 0
                ? Math.max(18, Math.round((day.salesPiasters / analytics.maxSales) * 100))
                : 12;
              const isToday = idx === 6;
              const isHovered = hoveredDay === idx;
              return (
                <div
                  key={day.key}
                  onMouseEnter={() => setHoveredDay(idx)}
                  onMouseLeave={() => setHoveredDay(null)}
                  style={{
                    flex: 1,
                    height: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'flex-end',
                    alignItems: 'center',
                    gap: 5,
                    cursor: 'pointer'
                  }}
                >
                  <span style={{ fontSize: 11, color: isHovered || isToday ? '#57E3B5' : '#73857F' }}>
                    {day.salesPiasters > 0 ? formatEgpValue(day.salesPiasters) : '0'}
                  </span>
                  <div
                    style={{
                      width: '100%',
                      height: `${pct}%`,
                      borderRadius: 8,
                      background:
                        isToday || isHovered
                          ? 'linear-gradient(180deg, #57E3B5 0%, #0B6B53 100%)'
                          : day.salesPiasters > 0
                            ? '#244A3E'
                            : '#172521',
                      transition: 'height 0.35s ease, transform 0.2s ease',
                      transform: isHovered ? 'translateY(-3px)' : 'none'
                    }}
                  />
                  <span style={{ fontSize: 11, color: isToday ? '#FFFFFF' : '#AEBDB8' }}>{day.label}</span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Col 2: Order Status Donut Chart */}
        <section className="st-cockpit-card" style={{ justifyContent: 'space-between' }}>
          <h2 style={{ fontSize: 16, fontWeight: 600 }}>توزيع الطلبات</h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, flex: 1 }}>
            <div style={{ position: 'relative', width: 108, height: 108, flex: 'none' }}>
              <svg width="108" height="108" viewBox="0 0 108 108" style={{ transform: 'rotate(-90deg)' }}>
                <circle cx="54" cy="54" r={radius} fill="none" stroke="#EDF0EF" strokeWidth="13" />
                {analytics.segments.map((seg) => {
                  if (seg.count === 0) return null;
                  const dash = (seg.count / analytics.donutTotal) * circumference;
                  const dashOffset = -offset;
                  offset += dash;
                  return (
                    <circle
                      key={seg.label}
                      cx="54"
                      cy="54"
                      r={radius}
                      fill="none"
                      stroke={seg.color}
                      strokeWidth="13"
                      strokeDasharray={`${dash} ${circumference - dash}`}
                      strokeDashoffset={dashOffset}
                      strokeLinecap="round"
                    />
                  );
                })}
              </svg>
              <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                <strong style={{ font: "600 22px 'Readex Pro', sans-serif", lineHeight: 1 }}>{data.totalOrdersCount}</strong>
                <span style={{ fontSize: 11, color: '#5B6964' }}>طلب</span>
              </div>
            </div>

            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 7, fontSize: 13 }}>
              {analytics.segments.map((seg) => (
                <div key={seg.label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#3F4C48' }}>
                    <span style={{ width: 8, height: 8, borderRadius: '50%', background: seg.color }} />
                    {seg.label}
                  </span>
                  <strong>{seg.count}</strong>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Col 3: Store & Inventory Health */}
        <section className="st-cockpit-card" style={{ justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 style={{ fontSize: 16, fontWeight: 600 }}>مؤشرات المخزون</h2>
            <span style={{ fontSize: 12, color: '#0B6B53', fontWeight: 600 }}>{totalStockUnits} قطعة</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, flex: 1, justifyContent: 'center' }}>
            <div>
              <div className="st-kv" style={{ fontSize: 13, marginBottom: 5 }}>
                <span className="st-kv-label">المنتجات المنشورة</span>
                <strong>{publishedProducts}/{totalProducts} ({publishedPct}%)</strong>
              </div>
              <div style={{ height: 7, borderRadius: 99, background: '#EDF0EF', overflow: 'hidden' }}>
                <div style={{ width: `${publishedPct}%`, height: '100%', background: '#0B6B53', borderRadius: 99 }} />
              </div>
            </div>

            <div>
              <div className="st-kv" style={{ fontSize: 13, marginBottom: 5 }}>
                <span className="st-kv-label">توفّر المخزون</span>
                <strong>{totalProducts - outOfStockProducts} متاح · {outOfStockProducts} نفد</strong>
              </div>
              <div style={{ height: 7, borderRadius: 99, background: '#EDF0EF', overflow: 'hidden' }}>
                <div style={{ width: `${inStockPct}%`, height: '100%', background: '#57E3B5', borderRadius: 99 }} />
              </div>
            </div>

            <div>
              <div className="st-kv" style={{ fontSize: 13, marginBottom: 5 }}>
                <span className="st-kv-label">نجاح الدفع</span>
                <strong>{analytics.paymentSuccessRate}%</strong>
              </div>
              <div style={{ height: 7, borderRadius: 99, background: '#EDF0EF', overflow: 'hidden' }}>
                <div style={{ width: `${analytics.paymentSuccessRate}%`, height: '100%', background: '#0A100F', borderRadius: 99 }} />
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Row 4: Compact Recent Orders Table (internal scroll only, never scrolls page) */}
      <section className="st-cockpit-card" style={{ gap: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <h2 style={{ fontSize: 16, fontWeight: 600 }}>أحدث الطلبات</h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {[
              ['ALL', `الكل ${data.recentOrders.length}`],
              ['PendingPayment', `بانتظار الدفع ${pendingCount}`],
              ['IN_PROGRESS', `قيد الشحن ${inProgressCount}`],
              ['Completed', `مكتمل ${data.completedOrdersCount}`],
              ...(data.needsRefundCount > 0 ? [['NEEDS_REFUND', `استرداد ${data.needsRefundCount}`]] : [])
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`st-badge ${filter === key ? 'st-badge-success' : 'st-badge-neutral'}`}
                style={{ border: 'none', cursor: 'pointer', padding: '4px 12px', fontSize: 12 }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
          {filtered.length === 0 ? (
            <div style={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: '#5B6964', gap: 4, padding: 16 }}>
              <strong style={{ color: '#0B1210', fontSize: 15 }}>لا توجد طلبات مطابقة بعد</strong>
              <span style={{ fontSize: 13 }}>أي طلب جديد من متجرك هيظهر هنا فورًا مع تحديث الإحصائيات والرسوم البيانية.</span>
            </div>
          ) : (
            <table className="st-table st-cockpit-table" style={{ minWidth: 600 }}>
              <thead>
                <tr>
                  <th scope="col">الطلب</th>
                  <th scope="col">العميل</th>
                  <th scope="col">الإجمالي</th>
                  <th scope="col">الدفع</th>
                  <th scope="col">الشحنة</th>
                  <th scope="col">الحالة</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((o) => {
                  const os = orderStatusLabel(o.orderStatus);
                  const ps = paymentStatusLabel(o.paymentStatus);
                  const ss = o.shipmentStatus ? shipmentStatusLabel(o.shipmentStatus) : null;
                  return (
                    <tr key={o.orderId}>
                      <th scope="row">
                        <Link to={`/orders/${o.orderId}`} className="ltr" style={{ fontWeight: 600 }}>
                          {o.orderNumber}
                        </Link>
                      </th>
                      <td>{o.customerName}</td>
                      <td><strong>{formatEgp(o.totalPiasters)}</strong></td>
                      <td><StatusBadge label={ps.label} variant={ps.variant} /></td>
                      <td>{ss ? <StatusBadge label={ss.label} variant={ss.variant} /> : <span style={{ color: '#5B6964' }}>—</span>}</td>
                      <td><StatusBadge label={os.label} variant={os.variant} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}
