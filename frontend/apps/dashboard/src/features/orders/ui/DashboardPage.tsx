import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Card,
  EmptyState,
  StatTile,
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

    // Build last 7 days sales buckets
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

    // Order status breakdown for donut chart
    const completed = orders.filter((o) => o.orderStatus === 'Completed').length;
    const inProgress = orders.filter((o) => o.orderStatus === 'Confirmed' || o.orderStatus === 'Processing' || o.orderStatus === 'Shipped').length;
    const pending = orders.filter((o) => o.orderStatus === 'PendingPayment').length;
    const cancelled = orders.filter((o) => o.orderStatus === 'Cancelled').length;
    const donutTotal = Math.max(completed + inProgress + pending + cancelled, 1);

    const segments = [
      { label: 'مكتمل', count: completed, color: '#57E3B5' },
      { label: 'مؤكد وقيد الشحن', count: inProgress, color: '#0B6B53' },
      { label: 'في انتظار الدفع', count: pending, color: '#F59E0B' },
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

  if (isLoading) return <div style={{ color: '#5B6964' }}>جاري تحميل الإحصائيات ولوحة التحكم...</div>;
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

  // SVG Donut math (radius 54, circumference 2 * PI * 54 ≈ 339.29)
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  const totalProducts = products?.totalProducts ?? 0;
  const publishedProducts = products?.publishedCount ?? 0;
  const outOfStockProducts = products?.outOfStockCount ?? 0;
  const publishedPct = totalProducts > 0 ? Math.round((publishedProducts / totalProducts) * 100) : 0;
  const inStockPct = totalProducts > 0 ? Math.round(((totalProducts - outOfStockProducts) / totalProducts) * 100) : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24, width: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
        <div>
          <h1 style={{ fontSize: 36, fontWeight: 500 }}>لوحة التحكم والإحصائيات</h1>
          <p style={{ color: '#5B6964', fontSize: 17 }}>
            نظرة فورية على المبيعات، الطلبات، المخزون، وعمولات المتجر — تحديث مباشر عبر SignalR.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Link to="/products" className="st-btn st-btn-outline">إدارة المنتجات</Link>
          <Link to="/settings" className="st-btn st-btn-dark">إعدادات المتجر</Link>
        </div>
      </div>

      {data.needsRefundCount > 0 && (
        <div className="st-alert st-alert-danger" role="alert">
          تنبيه مهم: يوجد {data.needsRefundCount} طلب بحاجة إلى استرداد مالي (دفع متأخر بعد نفاد المخزون أو دفع مزدوج). راجع تفاصيل الطلب فورًا.
        </div>
      )}

      {/* Top 4 KPI Stat Tiles */}
      <div className="st-stat-grid">
        <StatTile
          label="إجمالي المبيعات المدفوعة"
          value={formatEgpValue(data.totalPaidSalesPiasters)}
          sub={`ج.م · ${analytics.paidCount} طلب مدفوع`}
          accent
        />
        <StatTile
          label="متوسط قيمة الطلب (AOV)"
          value={formatEgpValue(analytics.aovPiasters)}
          sub="ج.م لكل طلب مدفوع"
        />
        <StatTile
          label="نسبة إتمام الطلبات"
          value={`${analytics.completionRate}%`}
          sub={`${data.completedOrdersCount} مكتمل من ${data.totalOrdersCount}`}
        />
        <StatTile
          label="رصيد المحفظة"
          value={formatEgpValue(data.walletBalancePiasters)}
          sub={`العمولات: ${formatEgp(data.totalCommissionPiasters)} (1%)`}
        />
      </div>

      {/* Charts Row: 7-Day Sales Bar Chart + Order Status Donut Chart */}
      <div className="st-two-col">
        {/* 7-Day Sales Dark Chart Card */}
        <section
          style={{
            background: '#0A100F',
            color: '#FFFFFF',
            borderRadius: 28,
            padding: 32,
            display: 'flex',
            flexDirection: 'column',
            gap: 24,
            border: '1px solid #1C2B26'
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <p style={{ color: '#AEBDB8', fontSize: 14 }}>أداء المبيعات · آخر 7 أيام</p>
              <strong style={{ font: "500 36px 'Readex Pro', sans-serif" }}>
                {formatEgp(data.totalPaidSalesPiasters)}
              </strong>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#57E3B5' }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#57E3B5', display: 'inline-block' }} />
              {hoveredDay !== null
                ? `${analytics.days[hoveredDay].label} (${analytics.days[hoveredDay].dateShort}): ${formatEgp(analytics.days[hoveredDay].salesPiasters)} · ${analytics.days[hoveredDay].orderCount} طلب`
                : 'حرّك الماوس فوق أي عمود للتفاصيل'}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 12, height: 190, paddingTop: 16 }}>
            {analytics.days.map((day, idx) => {
              const pct = day.salesPiasters > 0
                ? Math.max(16, Math.round((day.salesPiasters / analytics.maxSales) * 100))
                : 10;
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
                    gap: 8,
                    cursor: 'pointer'
                  }}
                >
                  <span style={{ fontSize: 11, color: isHovered || isToday ? '#57E3B5' : '#73857F', fontWeight: 500 }}>
                    {day.salesPiasters > 0 ? formatEgpValue(day.salesPiasters) : '0'}
                  </span>
                  <div
                    style={{
                      width: '100%',
                      height: `${pct}%`,
                      borderRadius: 10,
                      background:
                        isToday || isHovered
                          ? 'linear-gradient(180deg, #57E3B5 0%, #0B6B53 100%)'
                          : day.salesPiasters > 0
                            ? '#244A3E'
                            : '#17231F',
                      transition: 'height 0.4s ease, background 0.2s ease, transform 0.2s ease',
                      transform: isHovered ? 'translateY(-4px)' : 'none'
                    }}
                  />
                  <span style={{ fontSize: 12, color: isToday ? '#FFFFFF' : '#AEBDB8' }}>{day.label}</span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Order Status Donut Chart + Store Health */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          <Card>
            <div>
              <h2 style={{ fontSize: 20 }}>توزيع حالات الطلبات</h2>
              <p style={{ color: '#5B6964', fontSize: 14 }}>النسب الفعلية لحالة كل طلب في متجرك.</p>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 24, flexWrap: 'wrap', justifyContent: 'center' }}>
              <div style={{ position: 'relative', width: 144, height: 144, flex: 'none' }}>
                <svg width="144" height="144" viewBox="0 0 144 144" style={{ transform: 'rotate(-90deg)' }}>
                  <circle cx="72" cy="72" r={radius} fill="none" stroke="#EDF0EF" strokeWidth="16" />
                  {analytics.segments.map((seg) => {
                    if (seg.count === 0) return null;
                    const dash = (seg.count / analytics.donutTotal) * circumference;
                    const dashOffset = -offset;
                    offset += dash;
                    return (
                      <circle
                        key={seg.label}
                        cx="72"
                        cy="72"
                        r={radius}
                        fill="none"
                        stroke={seg.color}
                        strokeWidth="16"
                        strokeDasharray={`${dash} ${circumference - dash}`}
                        strokeDashoffset={dashOffset}
                        strokeLinecap="round"
                      />
                    );
                  })}
                </svg>
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  <strong style={{ font: "600 28px 'Readex Pro', sans-serif", lineHeight: 1.1 }}>{data.totalOrdersCount}</strong>
                  <span style={{ fontSize: 12, color: '#5B6964' }}>إجمالي الطلبات</span>
                </div>
              </div>

              <div style={{ flex: 1, minWidth: 160, display: 'flex', flexDirection: 'column', gap: 10 }}>
                {analytics.segments.map((seg) => (
                  <div key={seg.label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 14 }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ width: 10, height: 10, borderRadius: '50%', background: seg.color, display: 'inline-block' }} />
                      {seg.label}
                    </span>
                    <strong>{seg.count}</strong>
                  </div>
                ))}
              </div>
            </div>
          </Card>

          {/* Store & Inventory Health Bars */}
          <Card>
            <div><h2 style={{ fontSize: 20 }}>مؤشرات المتجر والمخزون</h2></div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <div className="st-kv" style={{ fontSize: 14, marginBottom: 6 }}>
                  <span className="st-kv-label">المنتجات المنشورة</span>
                  <strong>{publishedProducts} / {totalProducts} ({publishedPct}%)</strong>
                </div>
                <div style={{ height: 8, borderRadius: 99, background: '#EDF0EF', overflow: 'hidden' }}>
                  <div style={{ width: `${publishedPct}%`, height: '100%', background: '#0B6B53', borderRadius: 99 }} />
                </div>
              </div>

              <div>
                <div className="st-kv" style={{ fontSize: 14, marginBottom: 6 }}>
                  <span className="st-kv-label">توفّر المخزون</span>
                  <strong>{totalProducts - outOfStockProducts} متاح · {outOfStockProducts} نفد</strong>
                </div>
                <div style={{ height: 8, borderRadius: 99, background: '#EDF0EF', overflow: 'hidden' }}>
                  <div style={{ width: `${inStockPct}%`, height: '100%', background: '#57E3B5', borderRadius: 99 }} />
                </div>
              </div>

              <div>
                <div className="st-kv" style={{ fontSize: 14, marginBottom: 6 }}>
                  <span className="st-kv-label">نسبة نجاح الدفع</span>
                  <strong>{analytics.paymentSuccessRate}%</strong>
                </div>
                <div style={{ height: 8, borderRadius: 99, background: '#EDF0EF', overflow: 'hidden' }}>
                  <div style={{ width: `${analytics.paymentSuccessRate}%`, height: '100%', background: '#0A100F', borderRadius: 99 }} />
                </div>
              </div>
            </div>
          </Card>
        </div>
      </div>

      {/* Recent Orders Table */}
      <Card>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <h2 style={{ fontSize: 20 }}>أحدث الطلبات</h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {[
              ['ALL', `الكل ${data.recentOrders.length}`],
              ['PendingPayment', `في انتظار الدفع ${pendingCount}`],
              ['IN_PROGRESS', `قيد الشحن ${inProgressCount}`],
              ['Completed', `مكتمل ${data.completedOrdersCount}`],
              ...(data.needsRefundCount > 0 ? [['NEEDS_REFUND', `يتطلب استرداد ${data.needsRefundCount}`]] : [])
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`st-badge ${filter === key ? 'st-badge-success' : 'st-badge-neutral'}`}
                style={{ border: 'none', cursor: 'pointer', padding: '6px 16px' }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState title="لا توجد طلبات مطابقة" description="عندما يُتم عميل طلبًا من متجرك سيظهر هنا لحظيًا مع تحديث الرسوم البيانية." />
        ) : (
          <div className="st-table-wrap">
            <table className="st-table" style={{ minWidth: 640 }}>
              <thead>
                <tr>
                  <th scope="col" style={{ width: '14%' }}>الطلب</th>
                  <th scope="col" style={{ width: '20%' }}>العميل</th>
                  <th scope="col" style={{ width: '16%' }}>الإجمالي</th>
                  <th scope="col" style={{ width: '16%' }}>الدفع</th>
                  <th scope="col" style={{ width: '18%' }}>الشحنة</th>
                  <th scope="col" style={{ width: '16%' }}>الحالة</th>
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
                        {o.needsRefund && <div style={{ marginTop: 4 }}><StatusBadge label="يتطلب استرداد" variant="danger" /></div>}
                      </th>
                      <td>{o.customerName}</td>
                      <td>{formatEgp(o.totalPiasters)}</td>
                      <td><StatusBadge label={ps.label} variant={ps.variant} /></td>
                      <td>{ss ? <StatusBadge label={ss.label} variant={ss.variant} /> : <span style={{ color: '#5B6964' }}>—</span>}</td>
                      <td><StatusBadge label={os.label} variant={os.variant} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
