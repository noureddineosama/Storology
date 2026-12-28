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

function formatProviderName(provider: string | null | undefined): string {
  if (!provider) return '—';
  if (provider === 'FakePaymentGateway') return 'محاكي التطوير (Fake)';
  return provider;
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
  const customerInitial = (order?.customerName?.trim().charAt(0) || 'ع').toUpperCase();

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
          width: 'min(980px, 100%)',
          maxHeight: '90dvh',
          background: '#F5F7F6',
          border: '1px solid #E3E9E6',
          borderRadius: 28,
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 28px 72px rgba(10, 16, 15, 0.3)',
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
            padding: '18px 26px',
            background: '#FFFFFF',
            borderBottom: '1px solid #E3E9E6',
            flex: 'none'
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <h2 style={{ margin: 0, fontSize: 20, fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <span>تفاصيل الطلب</span>
                {order && (
                  <span
                    dir="ltr"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      padding: '2px 10px',
                      borderRadius: 10,
                      background: '#F2FAF6',
                      border: '1px solid #D5EAE0',
                      color: '#0B6B4F',
                      fontSize: 15,
                      fontWeight: 600
                    }}
                  >
                    {order.orderNumber}
                  </span>
                )}
              </h2>
              {os && <StatusBadge label={os.label} variant={os.variant} />}
              {order?.needsRefund && <StatusBadge label="يتطلب استرداد" variant="danger" />}
            </div>
            <span style={{ fontSize: 13, color: '#55645E' }}>
              محتويات الطلب، بيانات العميل، حالة الدفع والشحن، وسجل التحديثات.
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
                to="../shipping"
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
                تتبع الشحنة ←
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
                border: '1px solid #DDE5E1',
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
        <div style={{ padding: '20px 24px 24px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
          {isLoading ? (
            <div style={{ padding: 56, textAlign: 'center', color: '#55645E', fontSize: 14 }}>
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

              {/* 4 Uniform KPI Cards */}
              <div className="st-resp-4col">
                <div className="st-settings-field-tile" style={{ cursor: 'default', padding: '14px 16px' }}>
                  <div style={{ fontSize: 13, color: '#0B6B4F', fontWeight: 500 }}>حالة الطلب</div>
                  <strong style={{ display: 'block', marginTop: 6, fontSize: 16, fontWeight: 600, color: '#0C100F' }}>
                    {os?.label}
                  </strong>
                </div>

                <div className="st-settings-field-tile" style={{ cursor: 'default', padding: '14px 16px' }}>
                  <div style={{ fontSize: 13, color: '#0B6B4F', fontWeight: 500 }}>حالة الدفع</div>
                  <strong style={{ display: 'block', marginTop: 6, fontSize: 16, fontWeight: 600, color: '#0C100F' }}>
                    {ps?.label}
                  </strong>
                </div>

                <div className="st-settings-field-tile" style={{ cursor: 'default', padding: '14px 16px' }}>
                  <div style={{ fontSize: 13, color: '#0B6B4F', fontWeight: 500 }}>الشحنة</div>
                  <strong style={{ display: 'block', marginTop: 6, fontSize: 16, fontWeight: 600, color: '#0C100F' }}>
                    {ss?.label ?? 'قيد التجهيز'}
                  </strong>
                  {order.trackingNumber && (
                    <span dir="ltr" style={{ fontSize: 12, color: '#55645E', display: 'inline-block', marginTop: 2 }}>
                      {order.trackingNumber}
                    </span>
                  )}
                </div>

                <div
                  className="st-settings-field-tile"
                  style={{ cursor: 'default', padding: '14px 16px', background: '#F2FAF6', borderColor: '#B7E4D1' }}
                >
                  <div style={{ fontSize: 13, color: '#0B6B4F', fontWeight: 500 }}>الإجمالي</div>
                  <strong style={{ display: 'block', marginTop: 6, fontSize: 20, fontWeight: 600, color: '#0B6B4F' }}>
                    {formatEgp(order.totalPiasters)}
                  </strong>
                </div>
              </div>

              {/* 2-Column Content */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'stretch' }}>
                {/* Main Column: Items + Timeline */}
                <div style={{ flex: '999 1 520px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 16 }}>
                  <section style={{ background: '#FFFFFF', borderRadius: 22, border: '1px solid #E3E9E6', padding: 20 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                      <h3 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>محتويات الطلب والمخزون</h3>
                      <span style={{ fontSize: 13, color: '#55645E', background: '#F4F7F5', padding: '3px 10px', borderRadius: 99 }}>
                        {order.items.length} منتج
                      </span>
                    </div>

                    <div className="st-table-scroll" style={{ border: '1px solid #E8EEEC', borderRadius: 16 }}>
                      <div style={{ minWidth: 540 }}>
                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: 'minmax(0, 1.8fr) minmax(0, 1.1fr) 56px minmax(0, 0.9fr) minmax(0, 0.9fr)',
                          gap: 8,
                          padding: '10px 14px',
                          background: '#F4F7F5',
                          borderBottom: '1px solid #E8EEEC',
                          fontSize: 13,
                          fontWeight: 500,
                          color: '#55645E'
                        }}
                      >
                        <span>المنتج</span>
                        <span>SKU</span>
                        <span style={{ textAlign: 'center' }}>الكمية</span>
                        <span>الإجمالي</span>
                        <span style={{ textAlign: 'left' }}>المخزون</span>
                      </div>

                      {order.items.map((item, idx) => (
                        <div
                          key={item.orderItemId}
                          style={{
                            display: 'grid',
                            gridTemplateColumns: 'minmax(0, 1.8fr) minmax(0, 1.1fr) 56px minmax(0, 0.9fr) minmax(0, 0.9fr)',
                            gap: 8,
                            alignItems: 'center',
                            padding: '12px 14px',
                            borderBottom: idx < order.items.length - 1 ? '1px solid #EFF3F1' : 'none',
                            fontSize: 14
                          }}
                        >
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontWeight: 600, color: '#0C100F' }}>{item.productName}</div>
                            <div style={{ fontSize: 12.5, color: '#55645E', marginTop: 2 }}>{item.variantLabel}</div>
                          </div>
                          <span dir="ltr" style={{ textAlign: 'right', fontSize: 13, color: '#55645E' }}>{item.sku}</span>
                          <span style={{ textAlign: 'center', fontWeight: 600 }}>{item.quantity}</span>
                          <strong style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{formatEgp(item.lineTotalPiasters)}</strong>
                          <span style={{ justifySelf: 'end' }}>
                            <StatusBadge label={`${item.currentStockOnHand} قطعة`} variant="neutral" />
                          </span>
                        </div>
                      ))}
                      </div>
                    </div>

                    {/* Totals Summary Box */}
                    <div
                      style={{
                        marginTop: 14,
                        padding: '12px 16px',
                        borderRadius: 16,
                        background: '#F8FAF9',
                        border: '1px solid #E8EEEC',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 8,
                        fontSize: 14
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', color: '#55645E' }}>
                        <span>المنتجات</span>
                        <span style={{ fontWeight: 500, color: '#0C100F' }}>{formatEgp(order.subtotalPiasters)}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', color: '#55645E' }}>
                        <span>الشحن</span>
                        <span style={{ fontWeight: 500, color: '#0C100F' }}>{formatEgp(order.shippingFeePiasters)}</span>
                      </div>
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          fontWeight: 600,
                          fontSize: 16,
                          paddingTop: 8,
                          borderTop: '1px solid #E3E9E6'
                        }}
                      >
                        <span>الإجمالي الكلي</span>
                        <strong style={{ color: '#0B6B4F', fontSize: 18 }}>{formatEgp(order.totalPiasters)}</strong>
                      </div>
                    </div>
                  </section>

                  <section style={{ background: '#FFFFFF', borderRadius: 22, border: '1px solid #E3E9E6', padding: 20, flex: 1 }}>
                    <h3 style={{ margin: '0 0 14px', fontSize: 16, fontWeight: 600 }}>سجل أحداث الطلب</h3>
                    <Timeline items={order.timeline} />
                  </section>
                </div>

                {/* Side Column: Customer + Payment */}
                <aside style={{ flex: '1 1 290px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 16 }}>
                  <section style={{ background: '#FFFFFF', borderRadius: 22, border: '1px solid #E3E9E6', padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <h3 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>بيانات العميل والعنوان</h3>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <span
                        aria-hidden="true"
                        style={{
                          width: 42,
                          height: 42,
                          borderRadius: '50%',
                          background: '#E8F7F0',
                          border: '1px solid #C6E8D8',
                          color: '#0B6B4F',
                          fontSize: 16,
                          fontWeight: 600,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flex: 'none'
                        }}
                      >
                        {customerInitial}
                      </span>
                      <div style={{ minWidth: 0 }}>
                        <strong style={{ fontSize: 15, fontWeight: 600, display: 'block' }}>{order.customerName}</strong>
                        <div dir="ltr" style={{ fontSize: 13, color: '#55645E', textAlign: 'right', marginTop: 2 }}>
                          {order.customerPhone}
                        </div>
                      </div>
                    </div>

                    {order.customerEmail && (
                      <div dir="ltr" style={{ fontSize: 13, color: '#55645E', textAlign: 'right', wordBreak: 'break-all' }}>
                        {order.customerEmail}
                      </div>
                    )}

                    <div
                      style={{
                        padding: '12px 14px',
                        borderRadius: 14,
                        background: '#FAFDFB',
                        border: '1px solid #D8EDE3',
                        fontSize: 13.5,
                        lineHeight: 1.65,
                        color: '#0C100F'
                      }}
                    >
                      <div style={{ fontSize: 12.5, color: '#0B6B4F', fontWeight: 500, marginBottom: 4 }}>عنوان التوصيل</div>
                      {order.governorate}
                      {order.area ? `، ${order.area}` : ''} — {order.street}
                      {order.building ? `، عمارة ${order.building}` : ''}
                      {order.floor ? `، الدور ${order.floor}` : ''}
                      {order.apartment ? `، شقة ${order.apartment}` : ''}
                    </div>
                  </section>

                  <section style={{ background: '#FFFFFF', borderRadius: 22, border: '1px solid #E3E9E6', padding: 20, display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <h3 style={{ margin: '0 0 2px', fontSize: 16, fontWeight: 600 }}>تفاصيل الدفع</h3>

                    <div className="st-settings-kv-row" style={{ padding: '10px 14px' }}>
                      <span style={{ fontSize: 13, color: '#0B6B4F' }}>المزود</span>
                      <strong style={{ fontSize: 13.5, fontWeight: 600 }}>{formatProviderName(order.paymentProvider)}</strong>
                    </div>

                    <div className="st-settings-kv-row" style={{ padding: '10px 14px' }}>
                      <span style={{ fontSize: 13, color: '#0B6B4F' }}>رقم المعاملة</span>
                      <span dir="ltr" style={{ fontSize: 13, color: '#55645E', wordBreak: 'break-all' }}>
                        {order.externalTransactionId ?? '—'}
                      </span>
                    </div>

                    <div className="st-settings-kv-row" style={{ padding: '10px 14px' }}>
                      <span style={{ fontSize: 13, color: '#0B6B4F' }}>التحقق الأمني</span>
                      <StatusBadge label={order.hmacVerified ? 'تم التحقق ✓' : 'غير متحقق'} variant={order.hmacVerified ? 'success' : 'neutral'} />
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
