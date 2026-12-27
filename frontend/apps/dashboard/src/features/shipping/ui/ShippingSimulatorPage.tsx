import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Card, EmptyState, PageHeader, StatusBadge, Stepper, shipmentStatusLabel } from '@storology/ui';
import { api } from '../../../shared/api';

const STEPS = ['Created', 'PickedUp', 'InTransit', 'OutForDelivery', 'Delivered'];
const STEP_LABELS = ['تم إنشاء الشحنة', 'استلمتها شركة الشحن', 'في الطريق', 'خرجت للتسليم', 'تم التسليم'];

export function ShippingSimulatorPage() {
  const queryClient = useQueryClient();
  const { data: shipments, isLoading, isError } = useQuery({
    queryKey: ['dev-shipments'],
    queryFn: () => api.listDevShipments()
  });

  const advanceMutation = useMutation({
    mutationFn: (shipmentId: string) => api.advanceDevShipment(shipmentId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['dev-shipments'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      await queryClient.invalidateQueries({ queryKey: ['order'] });
    }
  });

  if (isLoading) return <div>جاري تحميل شحنات متجرك...</div>;
  if (isError) return <div className="st-alert st-alert-danger">محاكي الشحن متاح فقط في بيئة التطوير وللتاجر المسجّل.</div>;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <PageHeader
        icon={
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
            <path d="M3 7h11v9H3zM14 10h4l3 3v3h-7M7 19a1.5 1.5 0 100-3 1.5 1.5 0 000 3zM17 19a1.5 1.5 0 100-3 1.5 1.5 0 000 3z" />
          </svg>
        }
        title="الشحن"
        subtitle="حرّك شحنات متجرك خطوة بخطوة. عند الوصول إلى «تم التسليم» يكتمل الطلب تلقائيًا."
        actions={<StatusBadge label="Development Only" variant="warning" />}
      />

      {!shipments || shipments.length === 0 ? (
        <EmptyState title="لا توجد شحنات بعد" description="تُنشأ الشحنة تلقائيًا فور تأكيد دفع أي طلب في متجرك." />
      ) : (
        shipments.map((s) => {
          const stepIdx = Math.max(0, STEPS.indexOf(s.status));
          const badge = shipmentStatusLabel(s.status);
          const isDelivered = s.status === 'Delivered';

          return (
            <Card key={s.shipmentId}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 16 }}>
                <div>
                  <h2 className="ltr">{s.trackingNumber}</h2>
                  <div style={{ color: 'var(--st-muted)', fontSize: 14 }}>
                    الطلب <strong className="ltr">{s.orderNumber}</strong> · {s.customerName} · {s.governorate} · {s.carrier}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <StatusBadge label={badge.label} variant={badge.variant} />
                  {!isDelivered ? (
                    <Button variant="mint" onClick={() => advanceMutation.mutate(s.shipmentId)} disabled={advanceMutation.isPending}>
                      التحديث التالي ←
                    </Button>
                  ) : (
                    <Link to={`/orders/${s.orderId}`} className="st-btn st-btn-dark">شوف الطلب المكتمل</Link>
                  )}
                </div>
              </div>

              <Stepper steps={STEP_LABELS} activeIndex={stepIdx} />
            </Card>
          );
        })
      )}
    </div>
  );
}
