import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  StatusBadge,
  Timeline,
  formatEgp,
  orderStatusLabel,
  paymentStatusLabel,
  shipmentStatusLabel
} from '@storology/ui';
import { api } from '../../../shared/api';

interface OrderDetailModalProps {
  orderId: string;
  onClose: () => void;
}

export function OrderDetailModal({ orderId, onClose }: OrderDetailModalProps) {
  const queryClient = useQueryClient();
  const [closing, setClosing] = useState(false);

  const requestClose = () => {
    if (closing) return;
    setClosing(true);
    window.setTimeout(() => onClose(), 240);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') requestClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [closing]);

  const { data: order, isLoading, isError } = useQuery({
    queryKey: ['order', orderId],
    queryFn: () => api.getOrderDetail(orderId),
    enabled: Boolean(orderId)
  });

  const prepareMutation = useMutation({
    mutationFn: () => api.prepareOrder(orderId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['order', orderId] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    }
  });

  const os = order ? orderStatusLabel(order.orderStatus) : null;
  const ps = order ? paymentStatusLabel(order.paymentStatus) : null;
  const ss = order?.shipmentStatus ? shipmentStatusLabel(order.shipmentStatus) : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={order ? `تفاصيل الطلب ${order.orderNumber}` : 'تفاصيل الطلب'}
      className={`st-modal-backdrop ${closing ? 'is-closing' : ''}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) requestClose();
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 120,
        background: 'rgba(12, 15, 14, 0.52)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20
      }}
    >
      <div
        dir="rtl"
        className={`st-modal-panel ${closing ? 'is-closing' : ''}`}
        style={{
          width: 'min(960px, 100%)',
          maxHeight: '90dvh',
          background: '#F5F7F6',
          border: '1px solid #E3E9E6',
          borderRadius: 28,
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 24px 64px rgba(10, 16, 15, 0.28)',
          color: '#0C100F'
        }}
      >
        {/* Header */}
        <header
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 12,
            padding: '18px 24px',
            background: '#FFFFFF',
            borderBottom: '1px solid #E3E9E6',
            flex: 'none'
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <h2 style={{ margin: 0, fontSize: 20, fontWeight: 600 }}>
                {order ? (
                  <>
                    الطلب{' '}
                    <span dir="ltr" style={{ color: '#0B6B4F', display: 'inline-block' }}>
                      {order.orderNumber}
                    </span>
                  </>
                ) : (
                  'تفاصيل الطلب'
                )}
              </h2>
              {os && <StatusBadge label={os.label} variant={os.variant} />}
              {order?.needsRefund && <StatusBadge label="يتطلب استرداد" variant="danger" />}
            </div>
            <span style={{ fontSize: 13, color: '#55645E' }}>
              تفاصيل المنتجات، حالة الدفع والشحن، وسجل تحديثات الطلب.
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {order?.orderStatus === 'Confirmed' && (
              <button
                type="button"
                disabled={prepareMutation.isPending}
                onClick={() => prepareMutation.mutate()}
                style={{
                  minHeight: 40,
                  padding: '0 18px',
                  borderRadius: 99,
                  border: 0,
                  background: '#66E3B4',
                  color: '#0C100F',
                  fontFamily: 'inherit',
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                {prepareMutation.isPending ? 'جاري التحديث...' : 'بدء التجهيز'}
              </button>
            )}
            {order?.shipmentId && (
              <Link
                to="/shipping"
                onClick={requestClose}
                style={{
                  minHeight: 40,
                  padding: '0 18px',
                  borderRadius: 99,
                  background: '#DEF5EA',
                  border: '1px solid #B7E4D1',
                  color: '#0B6B4F',
                  fontSize: 13,
                  fontWeight: 600,
                  display: 'inline-flex',
                  alignItems: 'center',
                  textDecoration: 'none'
                }}
              >
                فتح الشحن ←
              </Link>
            )}
            <button
              type="button"
              aria-label="إغلاق"
              onClick={requestClose}
              style={{
                width: 40,
                height: 40,
                borderRadius: 14,
                border: '1px solid #E3E9E6',
                background: '#F5F7F6',
                color: '#0C100F',
                fontSize: 22,
                lineHeight: 1,
                cursor: 'pointer'
              }}
            >
              ×
            </button>
          </div>
        </header>

        {/* Scrollable Body */}
        <div style={{ padding: 22, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
          {isLoading ? (
            <div style={{ padding: 48, textAlign: 'center', color: '#55645E', fontSize: 14 }}>
              جاري تحميل تفاصيل الطلب...
            </div>
          ) : isError || !order ? (
            <div className="st-alert st-alert-danger">تعذر تحميل تفاصيل الطلب.</div>
          ) : (
            <>
              {order.needsRefund && (
                <div className="st-alert st-alert-danger" role="alert">
                  <strong>تنبيه استرداد:</strong>{' '}
                  {order.needsRefundReason ?? 'هذا الطلب يتطلب مراجعة واسترداد مبلغ الدفع.'}
                </div>
              )}

              {/* 4 Compact KPI Tiles */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12 }}>
                <div className="st-settings-field-tile" style={{ cursor: 'default' }}>
                  <div style={{ fontSize: 13, color: '#0B6B4F' }}>حالة الطلب</div>
                  <strong style={{ display: 'block', marginTop: 4, fontSize: 16 }}>{os?.label}</strong>
                </div>
                <div className="st-settings-field-tile" style={{ cursor: 'default' }}>
                  <div style={{ fontSize: 13, color: '#0B6B4F' }}>حالة الدفع</div>
                  <strong style={{ display: 'block', marginTop: 4, fontSize: 16 }}>{ps?.label}</strong>
                  {order.paymentProvider && (
                    <span style={{ fontSize: 12, color: '#55645E' }}>
                      {order.paymentProvider} · HMAC: {order.hmacVerified ? 'تم التحقق' : '—'}
                    </span>
                  )}
                </div>
                <div className="st-settings-field-tile" style={{ cursor: 'default' }}>
                  <div style={{ fontSize: 13, color: '#0B6B4F' }}>الشحنة</div>
                  <strong style={{ display: 'block', marginTop: 4, fontSize: 16 }}>{ss?.label ?? 'قيد التجهيز'}</strong>
                  {order.trackingNumber && (
                    <span dir="ltr" style={{ fontSize: 12, color: '#55645E', display: 'inline-block' }}>
                      {order.trackingNumber}
                    </span>
                  )}
                </div>
                <div className="st-settings-field-tile" style={{ cursor: 'default' }}>
                  <div style={{ fontSize: 13, color: '#0B6B4F' }}>الإجمالي</div>
                  <strong style={{ display: 'block', marginTop: 4, fontSize: 18, color: '#0B6B4F' }}>
                    {formatEgp(order.totalPiasters)}
                  </strong>
                </div>
              </div>

              {/* 2-Column Content */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'flex-start' }}>
                {/* Items + Timeline */}
                <div style={{ flex: '999 1 500px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 16 }}>
                  <section style={{ background: '#FFFFFF', borderRadius: 20, border: '1px solid #E3E9E6', padding: 18 }}>
                    <h3 style={{ margin: '0 0 12px', fontSize: 16, fontWeight: 600 }}>محتويات الطلب والمخزون</h3>
                    <div style={{ overflowX: 'auto' }}>
                      <table className="st-table" style={{ width: '100%' }}>
                        <thead>
                          <tr>
                            <th>المنتج</th>
                            <th>SKU</th>
                            <th>الكمية</th>
                            <th>الإجمالي</th>
                            <th>المخزون</th>
                          </tr>
                        </thead>
                        <tbody>
                          {order.items.map((item) => (
                            <tr key={item.orderItemId}>
                              <td>
                                <div style={{ fontWeight: 600 }}>{item.productName}</div>
                                <div style={{ fontSize: 12, color: '#55645E' }}>{item.variantLabel}</div>
                              </td>
                              <td dir="ltr" style={{ textAlign: 'right' }}>{item.sku}</td>
                              <td>{item.quantity}</td>
                              <td style={{ fontWeight: 600 }}>{formatEgp(item.lineTotalPiasters)}</td>
                              <td>
                                <StatusBadge label={`${item.currentStockOnHand} قطعة`} variant="neutral" />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid #E8EEEC', display: 'flex', flexDirection: 'column', gap: 6, fontSize: 14 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', color: '#55645E' }}>
                        <span>المنتجات</span>
                        <span>{formatEgp(order.subtotalPiasters)}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', color: '#55645E' }}>
                        <span>الشحن</span>
                        <span>{formatEgp(order.shippingFeePiasters)}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600, fontSize: 16, paddingTop: 6, borderTop: '1px solid #EEF2F0' }}>
                        <span>الإجمالي</span>
                        <span style={{ color: '#0B6B4F' }}>{formatEgp(order.totalPiasters)}</span>
                      </div>
                    </div>
                  </section>

                  <section style={{ background: '#FFFFFF', borderRadius: 20, border: '1px solid #E3E9E6', padding: 18 }}>
                    <h3 style={{ margin: '0 0 12px', fontSize: 16, fontWeight: 600 }}>سجل أحداث الطلب</h3>
                    <Timeline items={order.timeline} />
                  </section>
                </div>

                {/* Customer + Payment Details */}
                <aside style={{ flex: '1 1 280px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 16 }}>
                  <section style={{ background: '#FFFFFF', borderRadius: 20, border: '1px solid #E3E9E6', padding: 18, display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <h3 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>بيانات العميل والعنوان</h3>
                    <strong style={{ fontSize: 15 }}>{order.customerName}</strong>
                    <div dir="ltr" style={{ fontSize: 13, color: '#55645E', textAlign: 'right' }}>{order.customerPhone}</div>
                    {order.customerEmail && (
                      <div dir="ltr" style={{ fontSize: 13, color: '#55645E', textAlign: 'right', wordBreak: 'break-all' }}>
                        {order.customerEmail}
                      </div>
                    )}
                    <div style={{ marginTop: 4, padding: '10px 12px', borderRadius: 12, background: '#F5F7F6', fontSize: 13, lineHeight: 1.6, color: '#0C100F' }}>
                      {order.governorate}
                      {order.area ? `، ${order.area}` : ''} — {order.street}
                      {order.building ? `، عمارة ${order.building}` : ''}
                      {order.floor ? `، الدور ${order.floor}` : ''}
                      {order.apartment ? `، شقة ${order.apartment}` : ''}
                    </div>
                  </section>

                  <section style={{ background: '#FFFFFF', borderRadius: 20, border: '1px solid #E3E9E6', padding: 18, display: 'flex', flexDirection: 'column', gap: 10, fontSize: 13.5 }}>
                    <h3 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>تفاصيل الدفع</h3>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                      <span style={{ color: '#55645E' }}>المزود</span>
                      <strong>{order.paymentProvider ?? '—'}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                      <span style={{ color: '#55645E' }}>رقم المعاملة</span>
                      <span dir="ltr" style={{ fontSize: 13, wordBreak: 'break-all' }}>{order.externalTransactionId ?? '—'}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <span style={{ color: '#55645E' }}>التحقق الأمني</span>
                      <StatusBadge label={order.hmacVerified ? 'تم التحقق' : 'غير متحقق'} variant={order.hmacVerified ? 'success' : 'neutral'} />
                    </div>
                  </section>
                </aside>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
