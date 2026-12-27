import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Card, EmptyState, StatTile, StatusBadge, formatEgp, formatEgpValue, orderStatusLabel, paymentStatusLabel, shipmentStatusLabel } from '@storology/ui';
import { api } from '../../../shared/api';

export function DashboardPage() {
  const [filter, setFilter] = useState<string>('ALL');
  const { data, isLoading, isError } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => api.getDashboard()
  });

  if (isLoading) return <div style={{ color: '#5B6964' }}>جاري تحميل لوحة التحكم...</div>;
  if (isError || !data) return <div className="st-alert st-alert-danger">تعذر تحميل بيانات لوحة التحكم.</div>;

  const filtered = data.recentOrders.filter((o) => {
    if (filter === 'ALL') return true;
    if (filter === 'NEEDS_REFUND') return o.needsRefund;
    return o.orderStatus === filter;
  });

  const pendingCount = data.recentOrders.filter((o) => o.orderStatus === 'PendingPayment').length;
  const shippedCount = data.recentOrders.filter((o) => o.orderStatus === 'Shipped' || o.orderStatus === 'Processing').length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div style={{ paddingBottom: 6 }}>
        <h1 style={{ fontSize: 36, fontWeight: 500 }}>الطلبات</h1>
        <p style={{ color: '#5B6964', fontSize: 17 }}>تحديث مباشر عبر SignalR عند وصول طلب جديد أو تأكيد الدفع أو تغيّر الشحنة.</p>
      </div>

      {data.needsRefundCount > 0 && (
        <div className="st-alert st-alert-danger" role="alert">
          تنبيه مهم: يوجد {data.needsRefundCount} طلب بحاجة إلى استرداد مالي (دفع متأخر بعد نفاد المخزون أو دفع مزدوج). راجع تفاصيل الطلب فورًا.
        </div>
      )}

      <div className="st-stat-grid">
        <StatTile label="إجمالي المبيعات" value={formatEgpValue(data.totalPaidSalesPiasters)} sub="ج.م" />
        <StatTile label="طلبات مكتملة" value={String(data.completedOrdersCount)} sub={`من ${data.totalOrdersCount}`} />
        <StatTile label="عمولة المنصة" value={formatEgpValue(data.totalCommissionPiasters)} sub="1% · ج.م" />
        <StatTile label="رصيد المحفظة" value={formatEgpValue(data.walletBalancePiasters)} sub="ج.م" />
      </div>

      <Card>
        <div><h2 style={{ fontSize: 20 }}>كل الطلبات</h2></div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {[
            ['ALL', `الكل ${data.recentOrders.length}`],
            ['PendingPayment', `في انتظار الدفع ${pendingCount}`],
            ['Shipped', `قيد الشحن ${shippedCount}`],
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

        {filtered.length === 0 ? (
          <EmptyState title="لا توجد طلبات مطابقة" description="عندما يُتم عميل طلبًا من متجرك سيظهر هنا لحظيًا." />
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
