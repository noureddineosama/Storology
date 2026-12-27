import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Card, PageHeader, StatTile, StatusBadge, Timeline, formatEgp, orderStatusLabel, paymentStatusLabel, shipmentStatusLabel } from '@storology/ui';
import { api } from '../../../shared/api';
import { ProfileAvatarButton } from '../../../shared/ProfileAvatarButton';

export function OrderDetailPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const queryClient = useQueryClient();

  const { data: order, isLoading, isError } = useQuery({
    queryKey: ['order', orderId],
    queryFn: () => api.getOrderDetail(orderId!),
    enabled: Boolean(orderId)
  });

  const prepareMutation = useMutation({
    mutationFn: () => api.prepareOrder(orderId!),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['order', orderId] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    }
  });

  if (isLoading) return <div>جاري تحميل تفاصيل الطلب...</div>;
  if (isError || !order) return <div className="st-alert st-alert-danger">تعذر تحميل تفاصيل الطلب.</div>;

  const os = orderStatusLabel(order.orderStatus);
  const ps = paymentStatusLabel(order.paymentStatus);
  const ss = order.shipmentStatus ? shipmentStatusLabel(order.shipmentStatus) : null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <PageHeader
        icon={
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
            <path d="M5 4h14v16H5zM9 9h6M9 13h6" />
          </svg>
        }
        title={
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span>الطلب <span className="ltr">{order.orderNumber}</span></span>
            <StatusBadge label={os.label} variant={os.variant} />
            {order.needsRefund && <StatusBadge label="يتطلب استرداد" variant="danger" />}
          </span>
        }
        subtitle="تفاصيل المنتجات، حالة الدفع والشحن، وسجل تحديثات الطلب."
        actions={
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            {order.orderStatus === 'Confirmed' && (
              <Button variant="mint" onClick={() => prepareMutation.mutate()} disabled={prepareMutation.isPending}>
                بدء التجهيز
              </Button>
            )}
            {order.shipmentId && (
              <Link to="/shipping" className="st-btn st-btn-dark">فتح محاكي الشحن</Link>
            )}
            <Link to="/dashboard" className="st-btn st-btn-outline">العودة للطلبات</Link>
            <ProfileAvatarButton />
          </div>
        }
      />

      {order.needsRefund && (
        <div className="st-alert st-alert-danger" role="alert">
          <strong>تنبيه استرداد:</strong> {order.needsRefundReason ?? 'هذا الطلب يتطلب مراجعة واسترداد مبلغ الدفع.'}
        </div>
      )}

      <div className="st-stat-grid">
        <StatTile label="حالة الطلب" value={os.label} />
        <StatTile label="حالة الدفع" value={ps.label} sub={order.paymentProvider ? `${order.paymentProvider} · HMAC: ${order.hmacVerified ? 'تم التحقق' : '—'}` : undefined} />
        <StatTile label="الشحنة" value={ss?.label ?? 'لم تُنشأ'} sub={order.trackingNumber ?? undefined} />
        <StatTile label="الإجمالي" value={formatEgp(order.totalPiasters)} accent />
      </div>

      <div className="st-two-col">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <Card>
            <h2 style={{ marginBottom: 14 }}>محتويات الطلب والمخزون</h2>
            <div className="st-table-wrap">
              <table className="st-table">
                <thead>
                  <tr>
                    <th>المنتج</th>
                    <th>SKU</th>
                    <th>الكمية</th>
                    <th>الإجمالي</th>
                    <th>المخزون الحالي</th>
                  </tr>
                </thead>
                <tbody>
                  {order.items.map((item) => (
                    <tr key={item.orderItemId}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{item.productName}</div>
                        <div style={{ fontSize: 12, color: 'var(--st-muted)' }}>{item.variantLabel}</div>
                      </td>
                      <td className="ltr">{item.sku}</td>
                      <td>{item.quantity}</td>
                      <td>{formatEgp(item.lineTotalPiasters)}</td>
                      <td><StatusBadge label={`${item.currentStockOnHand} قطعة`} variant="neutral" /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 6, borderTop: '1px solid var(--st-border)', paddingTop: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>المنتجات</span><span>{formatEgp(order.subtotalPiasters)}</span></div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>الشحن</span><span>{formatEgp(order.shippingFeePiasters)}</span></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: 18 }}><span>الإجمالي</span><span>{formatEgp(order.totalPiasters)}</span></div>
            </div>
          </Card>

          <Card>
            <h2 style={{ marginBottom: 12 }}>سجل أحداث الطلب</h2>
            <Timeline items={order.timeline} />
          </Card>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Card>
            <h3 style={{ marginBottom: 10 }}>بيانات العميل والعنوان</h3>
            <div><strong>{order.customerName}</strong></div>
            <div className="ltr" style={{ color: 'var(--st-muted)' }}>{order.customerPhone}</div>
            {order.customerEmail && <div className="ltr" style={{ color: 'var(--st-muted)' }}>{order.customerEmail}</div>}
            <div style={{ marginTop: 10, fontSize: 14 }}>
              {order.governorate}{order.area ? `، ${order.area}` : ''} — {order.street}
              {order.building ? `، عمارة ${order.building}` : ''}
              {order.floor ? `، الدور ${order.floor}` : ''}
              {order.apartment ? `، شقة ${order.apartment}` : ''}
            </div>
          </Card>

          <Card>
            <h3 style={{ marginBottom: 10 }}>تفاصيل الدفع</h3>
            <div style={{ fontSize: 14, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div>المزود: <strong>{order.paymentProvider ?? '—'}</strong></div>
              <div>رقم المعاملة: <span className="ltr">{order.externalTransactionId ?? '—'}</span></div>
              <div>التحقق الأمني (HMAC): <StatusBadge label={order.hmacVerified ? 'تم التحقق' : 'غير متحقق'} variant={order.hmacVerified ? 'success' : 'neutral'} /></div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
