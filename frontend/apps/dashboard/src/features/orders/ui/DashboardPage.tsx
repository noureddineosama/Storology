import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  PageHeader,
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
    const paymentSuccessRate = orders.length > 0 ? Math.round((paidCount / orders.length) * 100) : 0;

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
    const donutTotal = Math.max(completedCount + inProgressCount + pendingCount + cancelledCount, 1);
    const segments = [
      { label: 'مكتمل', count: completedCount, color: '#57E3B5' },
      { label: 'قيد الشحن', count: inProgressCount, color: '#0B6B53' },
      { label: 'بانتظار الدفع', count: pendingCount, color: '#F59E0B' },
      { label: 'ملغي', count: cancelledCount, color: '#DC2626' }
    ];

    return { paidCount, pendingCount, inProgressCount, paymentSuccessRate, days, maxSales, donutTotal, segments };
  }, [data]);

  if (isLoading) return <div style={{ color: '#5B6964', padding: 24 }}>جاري تحميل لوحة التحكم...</div>;
  if (isError || !data) return <div className="st-alert st-alert-danger">تعذر تحميل بيانات لوحة التحكم.</div>;

  const filtered = data.recentOrders.filter((o) => {
    if (filter === 'ALL') return true;
    if (filter === 'NEEDS_REFUND') return o.needsRefund;
    if (filter === 'IN_PROGRESS') return o.orderStatus === 'Confirmed' || o.orderStatus === 'Processing' || o.orderStatus === 'Shipped';
    return o.orderStatus === filter;
  });

  const activeDay = hoveredDay !== null ? analytics.days[hoveredDay] : null;
  const radius = 38;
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
      {/* Row 1: Unified Header with Icon */}
      <PageHeader
        icon={
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
            <path d="M3 3v18h18M7 15v3M12 11v7M17 7v11" />
          </svg>
        }
        title="لوحة التحكم"
        subtitle="تابع مبيعات متجرك والطلبات والمخزون لحظة بلحظة."
        actions={
          <>
            {data.needsRefundCount > 0 && (
              <StatusBadge label={`${data.needsRefundCount} يتطلب استرداد`} variant="danger" />
            )}
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
                fontSize: 13,
                color: '#0A5A43',
                fontWeight: 500
              }}
            >
              <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#0B6B53' }} />
              تحديث مباشر
            </span>
          </>
        }
      />

      {/* Row 2: 3 Essential KPIs */}
      <div className="st-cockpit-kpis">
        <div className="st-cockpit-card" style={{ gap: 4, padding: '16px 22px' }}>
          <span style={{ fontSize: 13, color: '#5B6964' }}>إجمالي المبيعات</span>
          <strong style={{ font: "600 30px 'Readex Pro', sans-serif", color: '#0B6B53', lineHeight: 1.2 }}>
            {formatEgpValue(data.totalPaidSalesPiasters)}{' '}
            <span style={{ fontSize: 15, fontWeight: 400, color: '#5B6964' }}>ج.م</span>
          </strong>
          <span style={{ fontSize: 13, color: '#5B6964' }}>{analytics.paidCount} طلب مدفوع</span>
        </div>

        <div className="st-cockpit-card" style={{ gap: 4, padding: '16px 22px' }}>
          <span style={{ fontSize: 13, color: '#5B6964' }}>إجمالي الطلبات</span>
          <strong style={{ font: "600 30px 'Readex Pro', sans-serif", lineHeight: 1.2 }}>
            {data.totalOrdersCount}
          </strong>
          <span style={{ fontSize: 13, color: '#5B6964' }}>
            {data.completedOrdersCount} مكتمل · {analytics.inProgressCount} قيد الشحن
          </span>
        </div>

        <div className="st-cockpit-card" style={{ gap: 4, padding: '16px 22px' }}>
          <span style={{ fontSize: 13, color: '#5B6964' }}>رصيد المحفظة</span>
          <strong style={{ font: "600 30px 'Readex Pro', sans-serif", lineHeight: 1.2 }}>
            {formatEgpValue(data.walletBalancePiasters)}{' '}
            <span style={{ fontSize: 15, fontWeight: 400, color: '#5B6964' }}>ج.م</span>
          </strong>
          <span style={{ fontSize: 13, color: '#5B6964' }}>
            عمولة 1%: {formatEgp(data.totalCommissionPiasters)}
          </span>
        </div>
      </div>

      {/* Row 3: Exact 50% + 25% + 25% Horizontal Analytics Split */}
      <div className="st-cockpit-split">
        {/* 50% — Sales Performance */}
        <section
          style={{
            background: '#0A100F',
            color: '#FFFFFF',
            borderRadius: 24,
            padding: '20px 24px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: 14,
            minHeight: 0
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
            <h2 style={{ fontSize: 16, fontWeight: 500, color: '#FFFFFF' }}>أداء المبيعات · آخر 7 أيام</h2>
            <span style={{ fontSize: 12, color: activeDay ? '#57E3B5' : '#AEBDB8' }}>
              {activeDay
                ? `${activeDay.label} (${activeDay.dateShort}): ${formatEgp(activeDay.salesPiasters)}`
                : formatEgp(data.totalPaidSalesPiasters)}
            </span>
          </div>

          <div style={{ flex: 1, minHeight: 100, display: 'flex', alignItems: 'flex-end', gap: 12 }}>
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
                    gap: 6,
                    cursor: 'pointer'
                  }}
                >
                  <div
                    style={{
                      width: '100%',
                      height: `${pct}%`,
                      borderRadius: 9,
                      background: isToday || isHovered ? '#57E3B5' : day.salesPiasters > 0 ? '#1E3A32' : '#18221F',
                      transition: 'height 0.3s ease, background-color 0.2s ease'
                    }}
                  />
                  <span style={{ fontSize: 11, color: isToday || isHovered ? '#FFFFFF' : '#7B8E88' }}>
                    {day.label}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* 25% — Order Distribution */}
        <section className="st-cockpit-card" style={{ justifyContent: 'space-between' }}>
          <h2 style={{ fontSize: 16, fontWeight: 600 }}>توزيع الطلبات</h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flex: 1 }}>
            <div style={{ position: 'relative', width: 96, height: 96, flex: 'none' }}>
              <svg width="96" height="96" viewBox="0 0 96 96" style={{ transform: 'rotate(-90deg)' }}>
                <circle cx="48" cy="48" r={radius} fill="none" stroke="#EDF0EF" strokeWidth="11" />
                {analytics.segments.map((seg) => {
                  if (seg.count === 0) return null;
                  const dash = (seg.count / analytics.donutTotal) * circumference;
                  const dashOffset = -offset;
                  offset += dash;
                  return (
                    <circle
                      key={seg.label}
                      cx="48"
                      cy="48"
                      r={radius}
                      fill="none"
                      stroke={seg.color}
                      strokeWidth="11"
                      strokeDasharray={`${dash} ${circumference - dash}`}
                      strokeDashoffset={dashOffset}
                      strokeLinecap="round"
                    />
                  );
                })}
              </svg>
              <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                <strong style={{ font: "600 20px 'Readex Pro', sans-serif", lineHeight: 1 }}>{data.totalOrdersCount}</strong>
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

        {/* 25% — Inventory Statistics */}
        <section className="st-cockpit-card" style={{ justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 style={{ fontSize: 16, fontWeight: 600 }}>إحصائيات المخزون</h2>
            <span style={{ fontSize: 12, color: '#0B6B53', fontWeight: 600 }}>{totalStockUnits} قطعة</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, flex: 1, justifyContent: 'center' }}>
            <div>
              <div className="st-kv" style={{ fontSize: 13, marginBottom: 5 }}>
                <span className="st-kv-label">المنتجات المنشورة</span>
                <strong>{publishedProducts}/{totalProducts}</strong>
              </div>
              <div style={{ height: 7, borderRadius: 99, background: '#EDF0EF', overflow: 'hidden' }}>
                <div style={{ width: `${publishedPct}%`, height: '100%', background: '#0B6B53', borderRadius: 99 }} />
              </div>
            </div>

            <div>
              <div className="st-kv" style={{ fontSize: 13, marginBottom: 5 }}>
                <span className="st-kv-label">متاح بالمخزون</span>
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

      {/* Row 4: Compact Recent Orders Table (internal scroll only) */}
      <section className="st-cockpit-card" style={{ gap: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <h2 style={{ fontSize: 16, fontWeight: 600 }}>الطلبات الأخيرة</h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {[
              ['ALL', `الكل (${data.recentOrders.length})`],
              ['PendingPayment', `بانتظار الدفع (${analytics.pendingCount})`],
              ['IN_PROGRESS', `قيد الشحن (${analytics.inProgressCount})`],
              ['Completed', `مكتمل (${data.completedOrdersCount})`],
              ...(data.needsRefundCount > 0 ? [['NEEDS_REFUND', `استرداد (${data.needsRefundCount})`]] : [])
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
            <div style={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: '#5B6964', gap: 4 }}>
              <strong style={{ color: '#0B1210', fontSize: 14 }}>لا توجد طلبات بعد</strong>
              <span style={{ fontSize: 13 }}>ستظهر الطلبات الجديدة هنا تلقائيًا فور إتمامها من المتجر.</span>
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
