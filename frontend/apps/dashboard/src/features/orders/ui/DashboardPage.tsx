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
    queryFn: () => api.listProducts({ page: 1, pageSize: 1 })
  });

  const analytics = useMemo(() => {
    const orders = data?.recentOrders ?? [];
    const paidCount = orders.filter((o) => o.paymentStatus === 'Paid').length;
    const pendingCount = orders.filter((o) => o.orderStatus === 'PendingPayment').length;
    const inProgressCount = orders.filter(
      (o) => o.orderStatus === 'Confirmed' || o.orderStatus === 'Processing' || o.orderStatus === 'Shipped'
    ).length;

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
    return { paidCount, pendingCount, inProgressCount, days, maxSales };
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

  return (
    <div className="st-cockpit">
      {/* Row 1: Minimal Header */}
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 14, flexWrap: 'wrap' }}>
          <h1 style={{ fontSize: 28, fontWeight: 600 }}>لوحة التحكم</h1>
          {products && (
            <span style={{ fontSize: 14, color: '#5B6964' }}>
              {products.publishedCount} منتجات منشورة · {products.totalStockUnits} قطعة بالمخزون
              {products.outOfStockCount > 0 ? ` · ${products.outOfStockCount} نفد` : ''}
            </span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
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
        </div>
      </header>

      {/* Row 2: 3 Essential KPIs — Clear Visual Hierarchy */}
      <div className="st-cockpit-kpis">
        <div className="st-cockpit-card" style={{ gap: 4, padding: '18px 24px' }}>
          <span style={{ fontSize: 13, color: '#5B6964' }}>إجمالي المبيعات</span>
          <strong style={{ font: "600 32px 'Readex Pro', sans-serif", color: '#0B6B53', lineHeight: 1.2 }}>
            {formatEgpValue(data.totalPaidSalesPiasters)}{' '}
            <span style={{ fontSize: 15, fontWeight: 400, color: '#5B6964' }}>ج.م</span>
          </strong>
          <span style={{ fontSize: 13, color: '#5B6964' }}>{analytics.paidCount} طلب مدفوع</span>
        </div>

        <div className="st-cockpit-card" style={{ gap: 4, padding: '18px 24px' }}>
          <span style={{ fontSize: 13, color: '#5B6964' }}>الطلبات</span>
          <strong style={{ font: "600 32px 'Readex Pro', sans-serif", lineHeight: 1.2 }}>
            {data.totalOrdersCount}
          </strong>
          <span style={{ fontSize: 13, color: '#5B6964' }}>
            {data.completedOrdersCount} مكتمل · {analytics.inProgressCount} قيد الشحن
          </span>
        </div>

        <div className="st-cockpit-card" style={{ gap: 4, padding: '18px 24px' }}>
          <span style={{ fontSize: 13, color: '#5B6964' }}>رصيد المحفظة</span>
          <strong style={{ font: "600 32px 'Readex Pro', sans-serif", lineHeight: 1.2 }}>
            {formatEgpValue(data.walletBalancePiasters)}{' '}
            <span style={{ fontSize: 15, fontWeight: 400, color: '#5B6964' }}>ج.م</span>
          </strong>
          <span style={{ fontSize: 13, color: '#5B6964' }}>
            عمولة 1%: {formatEgp(data.totalCommissionPiasters)}
          </span>
        </div>
      </div>

      {/* Row 3: Single Clean 7-Day Sales Visualization */}
      <section
        style={{
          background: '#0A100F',
          color: '#FFFFFF',
          borderRadius: 24,
          padding: '22px 26px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          gap: 14,
          minHeight: 0
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <div>
            <h2 style={{ fontSize: 16, fontWeight: 500, color: '#FFFFFF' }}>المبيعات — آخر 7 أيام</h2>
          </div>
          <span style={{ fontSize: 13, color: activeDay ? '#57E3B5' : '#AEBDB8' }}>
            {activeDay
              ? `${activeDay.label} (${activeDay.dateShort}) · ${formatEgp(activeDay.salesPiasters)} · ${activeDay.orderCount} طلب`
              : `إجمالي الأسبوع: ${formatEgp(data.totalPaidSalesPiasters)}`}
          </span>
        </div>

        <div style={{ flex: 1, minHeight: 100, display: 'flex', alignItems: 'flex-end', gap: 14 }}>
          {analytics.days.map((day, idx) => {
            const pct = day.salesPiasters > 0
              ? Math.max(18, Math.round((day.salesPiasters / analytics.maxSales) * 100))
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
                  gap: 6,
                  cursor: 'pointer'
                }}
              >
                <div
                  style={{
                    width: '100%',
                    height: `${pct}%`,
                    borderRadius: 10,
                    background: isToday || isHovered ? '#57E3B5' : day.salesPiasters > 0 ? '#1E3A32' : '#18221F',
                    transition: 'height 0.3s ease, background-color 0.2s ease'
                  }}
                />
                <span style={{ fontSize: 12, color: isToday || isHovered ? '#FFFFFF' : '#7B8E88' }}>
                  {day.label}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Row 4: Clean Recent Orders Table (internal scroll only) */}
      <section className="st-cockpit-card" style={{ gap: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <h2 style={{ fontSize: 17, fontWeight: 600 }}>الطلبات الأخيرة</h2>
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
                style={{ border: 'none', cursor: 'pointer', padding: '5px 14px', fontSize: 12 }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
          {filtered.length === 0 ? (
            <div style={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: '#5B6964', gap: 4 }}>
              <strong style={{ color: '#0B1210', fontSize: 15 }}>لا توجد طلبات بعد</strong>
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
