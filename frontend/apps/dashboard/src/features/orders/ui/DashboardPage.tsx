import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Button, Card, EmptyState, StatTile, StatusBadge, formatDateAr, formatEgp, orderStatusLabel, paymentStatusLabel, shipmentStatusLabel } from '@storology/ui';
import { api } from '../../../shared/api';

export function DashboardPage() {
  const [filter, setFilter] = useState<string>('ALL');
  const { data, isLoading, isError } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => api.getDashboard()
  });

  if (isLoading) return <div>جاري تحميل لوحة التحكم...</div>;
  if (isError || !data) return <div className="st-alert st-alert-danger">تعذر تحميل بيانات لوحة التحكم.</div>;

  const filtered = data.recentOrders.filter((o) => {
    if (filter === 'ALL') return true;
    if (filter === 'NEEDS_REFUND') return o.needsRefund;
    return o.orderStatus === filter;
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div>
        <h1>لوحة التاجر — الطلبات</h1>
        <p style={{ color: 'var(--st-muted)', margin: 0 }}>تحديث لحظي عبر SignalR عند وصول طلب جديد أو تأكيد الدفع أو تغيّر حالة الشحنة.</p>
      </div>

      {data.needsRefundCount > 0 && (
        <div className="st-alert st-alert-danger" role="alert">
          تنبيه مهم: يوجد {data.needsRefundCount} طلب بحاجة إلى استرداد مالي (دفع متأخر بعد نفاد المخزون أو دفع مزدوج). راجع تفاصيل الطلب فورًا.
        </div>
      )}

      <div className="st-stat-grid">
        <StatTile label="إجمالي المبيعات المدفوعة" value={formatEgp(data.totalPaidSalesPiasters)} accent />
        <StatTile label="طلبات مكتملة" value={`${data.completedOrdersCount} من ${data.totalOrdersCount}`} />
        <StatTile label="عمولة المنصة (1%)" value={formatEgp(data.totalCommissionPiasters)} />
        <StatTile label="رصيد المحفظة" value={formatEgp(data.walletBalancePiasters)} />
      </div>

      <Card>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
          {[
            ['ALL', `الكل (${data.recentOrders.length})`],
            ['PendingPayment', 'في انتظار الدفع'],
            ['Confirmed', 'مؤكد'],
            ['Processing', 'قيد التجهيز'],
            ['Shipped', 'تم الشحن'],
            ['Completed', 'مكتمل'],
            ...(data.needsRefundCount > 0 ? [['NEEDS_REFUND', `يتطلب استرداد (${data.needsRefundCount})`]] : [])
          ].map(([key, label]) => (
            <Button key={key} variant={filter === key ? 'dark' : 'outline'} onClick={() => setFilter(key)}>
              {label}
            </Button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <EmptyState title="لا توجد طلبات مطابقة" description="عندما يُتم عميل طلبًا من متجرك سيظهر هنا لحظيًا." />
        ) : (
          <div className="st-table-wrap">
            <table className="st-table">
              <thead>
                <tr>
                  <th>رقم الطلب</th>
                  <th>العميل</th>
                  <th>الإجمالي</th>
                  <th>الدفع</th>
                  <th>الشحنة</th>
                  <th>حالة الطلب</th>
                  <th>التاريخ</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((o) => {
                  const os = orderStatusLabel(o.orderStatus);
                  const ps = paymentStatusLabel(o.paymentStatus);
                  const ss = o.shipmentStatus ? shipmentStatusLabel(o.shipmentStatus) : null;
                  return (
                    <tr key={o.orderId}>
                      <td>
                        <div style={{ fontWeight: 600 }} className="ltr">{o.orderNumber}</div>
                        {o.needsRefund && <StatusBadge label="يتطلب استرداد" variant="danger" />}
                      </td>
                      <td>
                        <div>{o.customerName}</div>
                        <div style={{ fontSize: 12, color: 'var(--st-muted)' }}>{o.governorate}</div>
                      </td>
                      <td style={{ fontWeight: 600 }}>{formatEgp(o.totalPiasters)}</td>
                      <td><StatusBadge label={ps.label} variant={ps.variant} /></td>
                      <td>{ss ? <StatusBadge label={ss.label} variant={ss.variant} /> : <span style={{ color: 'var(--st-muted)' }}>—</span>}</td>
                      <td><StatusBadge label={os.label} variant={os.variant} /></td>
                      <td style={{ fontSize: 13, color: 'var(--st-muted)' }}>{formatDateAr(o.createdAtUtc)}</td>
                      <td><Link to={`/orders/${o.orderId}`} style={{ fontWeight: 600 }}>التفاصيل</Link></td>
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
