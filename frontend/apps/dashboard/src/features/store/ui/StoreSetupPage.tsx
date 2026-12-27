import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@storology/api-client';
import { Button, Card, Field, StatusBadge, formatEgp } from '@storology/ui';
import { api, STOREFRONT_BASE_URL } from '../../../shared/api';

export function StoreSetupPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: store, isLoading } = useQuery({ queryKey: ['store'], queryFn: () => api.getStore() });

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [category, setCategory] = useState('ملابس وأزياء');
  const [tagline, setTagline] = useState('');
  const [description, setDescription] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [whatsApp, setWhatsApp] = useState('');
  const [governorate, setGovernorate] = useState('القاهرة');
  const [pickupAddress, setPickupAddress] = useState('');
  const [shippingEgp, setShippingEgp] = useState('60');
  const [deliveryEta, setDeliveryEta] = useState('2 إلى 4 أيام عمل');
  const [returnPolicy, setReturnPolicy] = useState('استبدال واسترجاع خلال 14 يومًا.');
  const [privacyPolicy, setPrivacyPolicy] = useState('بياناتك محمية ومشفرة.');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!store) return;
    setName(store.name);
    setSlug(store.slug);
    setCategory(store.category);
    setTagline(store.tagline ?? '');
    setDescription(store.description ?? '');
    setOwnerName(store.ownerName);
    setContactEmail(store.contactEmail);
    setContactPhone(store.contactPhone);
    setWhatsApp(store.whatsApp ?? '');
    setGovernorate(store.governorate);
    setPickupAddress(store.pickupAddress ?? '');
    setShippingEgp(String(store.flatShippingFeePiasters / 100));
    setDeliveryEta(store.deliveryEta);
    setReturnPolicy(store.returnPolicy ?? '');
    setPrivacyPolicy(store.privacyPolicy ?? '');
  }, [store]);

  const mutation = useMutation({
    mutationFn: () =>
      api.upsertStore({
        name,
        slug,
        category,
        tagline,
        description,
        logoUrl: store?.logoUrl ?? null,
        coverUrl: store?.coverUrl ?? null,
        ownerName,
        contactEmail,
        contactPhone,
        whatsApp,
        governorate,
        pickupAddress,
        flatShippingFeePiasters: Math.round(Number(shippingEgp || 0) * 100),
        deliveryEta,
        returnPolicy,
        privacyPolicy
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['store'] });
      await queryClient.invalidateQueries({ queryKey: ['me'] });
      setMessage('تم حفظ بيانات المتجر بنجاح.');
      setError(null);
    },
    onError: (err) => {
      setError(err instanceof ApiError ? err.message : 'تعذر حفظ بيانات المتجر.');
      setMessage(null);
    }
  });

  if (isLoading) return <div>جاري تحميل إعدادات المتجر...</div>;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1>إعداد المتجر</h1>
          <p style={{ color: 'var(--st-muted)', margin: 0 }}>اضبط هوية متجرك ورابط المتجر وتكلفة الشحن الثابتة.</p>
        </div>
        <Button variant="mint" onClick={() => navigate('/products')}>التالي: المنتجات ←</Button>
      </div>

      {error && <div className="st-alert st-alert-danger" role="alert">{error}</div>}
      {message && <div className="st-alert st-alert-success">{message}</div>}

      <div className="st-two-col">
        <Card>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              mutation.mutate();
            }}
            style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
          >
            <h2>هوية المتجر</h2>
            <Field label="اسم المتجر" value={name} onChange={(e) => setName(e.target.value)} required />
            <Field label="رابط المتجر (Slug باللاتينية)" ltr value={slug} onChange={(e) => setSlug(e.target.value)} required placeholder="bayt-elqotn" />
            <Field label="التصنيف" value={category} onChange={(e) => setCategory(e.target.value)} />
            <Field label="شعار مختصر" value={tagline} onChange={(e) => setTagline(e.target.value)} />
            <div className="st-field">
              <label className="st-label">وصف المتجر</label>
              <textarea className="st-textarea" value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>

            <h2 style={{ marginTop: 8 }}>التواصل والشحن</h2>
            <Field label="اسم صاحب المتجر" value={ownerName} onChange={(e) => setOwnerName(e.target.value)} required />
            <Field label="البريد الإلكتروني للتواصل" type="email" ltr value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} required />
            <Field label="رقم الهاتف" ltr value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} required />
            <Field label="واتساب" ltr value={whatsApp} onChange={(e) => setWhatsApp(e.target.value)} />
            <Field label="المحافظة" value={governorate} onChange={(e) => setGovernorate(e.target.value)} />
            <Field label="عنوان الاستلام" value={pickupAddress} onChange={(e) => setPickupAddress(e.target.value)} />
            <Field label="رسوم الشحن الثابتة (ج.م)" type="number" min="0" step="1" ltr value={shippingEgp} onChange={(e) => setShippingEgp(e.target.value)} required />
            <Field label="مدة التوصيل المتوقعة" value={deliveryEta} onChange={(e) => setDeliveryEta(e.target.value)} />

            <Button type="submit" variant="dark" disabled={mutation.isPending}>
              {mutation.isPending ? 'جاري الحفظ...' : 'حفظ بيانات المتجر'}
            </Button>
          </form>
        </Card>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Card dark>
            <h3 style={{ marginBottom: 8 }}>معاينة رابط المتجر</h3>
            <div style={{ fontSize: 22, fontWeight: 600 }}>{name || 'اسم متجرك'}</div>
            <div className="ltr" style={{ color: 'var(--st-mint)', marginTop: 8, wordBreak: 'break-all' }}>
              {STOREFRONT_BASE_URL}/s/{slug || 'your-store'}
            </div>
            <div style={{ color: 'var(--st-dark-muted)', marginTop: 12, fontSize: 14 }}>
              الشحن الثابت: {formatEgp(Math.round(Number(shippingEgp || 0) * 100))} · {deliveryEta}
            </div>
          </Card>

          <Card>
            <h3 style={{ marginBottom: 12 }}>قائمة الإطلاق</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>بيانات المتجر</span>
                <StatusBadge label={store ? 'مكتمل' : 'التالي'} variant={store ? 'success' : 'warning'} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>منتج واحد على الأقل</span>
                <StatusBadge label="المنتجات" variant="neutral" />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>وسيلة دفع مفعّلة</span>
                <StatusBadge label="الدفع" variant="neutral" />
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
