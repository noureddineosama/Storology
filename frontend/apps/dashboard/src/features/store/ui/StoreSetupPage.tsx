import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@storology/api-client';
import { Button, Card, Field, ProductArtwork, StatusBadge, formatEgp } from '@storology/ui';
import { api, STOREFRONT_BASE_URL } from '../../../shared/api';

const GOVERNORATES = ['القاهرة', 'الجيزة', 'الإسكندرية', 'القليوبية', 'الدقهلية', 'الشرقية', 'المنوفية', 'الغربية', 'بورسعيد', 'الإسماعيلية', 'السويس', 'المنيا', 'أسيوط', 'الأقصر', 'أسوان'];
const CATEGORIES = ['ملابس وأزياء', 'إكسسوارات', 'إلكترونيات', 'منزل ومطبخ', 'جمال وعناية', 'صيدلية', 'سوبر ماركت', 'أخرى'];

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
    mutationFn: (goNext: boolean) =>
      api
        .upsertStore({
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
        })
        .then(() => goNext),
    onSuccess: async (goNext) => {
      await queryClient.invalidateQueries({ queryKey: ['store'] });
      await queryClient.invalidateQueries({ queryKey: ['me'] });
      setMessage('تم حفظ بيانات المتجر بنجاح.');
      setError(null);
      if (goNext) {
        navigate('/products');
      }
    },
    onError: (err) => {
      setError(err instanceof ApiError ? err.message : 'تعذر حفظ بيانات المتجر.');
      setMessage(null);
    }
  });

  if (isLoading) return <div style={{ color: '#5B6964' }}>جاري تحميل إعدادات المتجر...</div>;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24, maxWidth: 1280, width: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
        <div>
          <h1 style={{ fontSize: 36, fontWeight: 500 }}>بيانات المتجر</h1>
          <p style={{ color: '#5B6964', fontSize: 17 }}>كل ما البيانات أكمل، ثقة عميلك أكبر.</p>
        </div>
        <Button variant="mint" onClick={() => navigate('/products')}>التالي: المنتجات ←</Button>
      </div>

      {error && <div className="st-alert st-alert-danger" role="alert">{error}</div>}
      {message && <div className="st-alert st-alert-success">{message}</div>}

      <div className="st-two-col">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            mutation.mutate(false);
          }}
          className="st-two-col-main"
        >
          <Card>
            <div>
              <h2 style={{ fontSize: 20 }}>هوية المتجر</h2>
              <p style={{ color: '#5B6964', fontSize: 14 }}>بتظهر في أعلى متجرك وفي الفواتير.</p>
            </div>
            <div className="st-row">
              <Field label="اسم المتجر" value={name} onChange={(e) => setName(e.target.value)} required placeholder="بيت القطن" />
              <Field label="رابط المتجر (Slug)" ltr value={slug} onChange={(e) => setSlug(e.target.value)} required placeholder="bayt-elqotn" />
            </div>
            <div className="st-row">
              <div className="st-field">
                <label className="st-label" htmlFor="st-cat">نوع النشاط</label>
                <select id="st-cat" className="st-select" value={category} onChange={(e) => setCategory(e.target.value)}>
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <Field label="الشعار النصي" value={tagline} onChange={(e) => setTagline(e.target.value)} placeholder="قطن مصري لكل يوم" />
            </div>
            <div className="st-field">
              <label className="st-label" htmlFor="st-desc">وصف المتجر</label>
              <textarea id="st-desc" className="st-textarea" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
          </Card>

          <Card>
            <div><h2 style={{ fontSize: 20 }}>التواصل والعنوان</h2></div>
            <div className="st-row">
              <Field label="اسم صاحب المتجر" value={ownerName} onChange={(e) => setOwnerName(e.target.value)} required />
              <Field label="البريد الإلكتروني" type="email" ltr value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} required />
            </div>
            <div className="st-row">
              <Field label="رقم التواصل" ltr value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} required />
              <Field label="واتساب" ltr value={whatsApp} onChange={(e) => setWhatsApp(e.target.value)} />
            </div>
            <div className="st-row">
              <div className="st-field">
                <label className="st-label" htmlFor="st-gov">المحافظة</label>
                <select id="st-gov" className="st-select" value={governorate} onChange={(e) => setGovernorate(e.target.value)}>
                  {GOVERNORATES.map((g) => <option key={g} value={g}>{g}</option>)}
                </select>
              </div>
              <Field label="عنوان الاستلام" value={pickupAddress} onChange={(e) => setPickupAddress(e.target.value)} placeholder="المعادي، القاهرة" />
            </div>
          </Card>

          <Card>
            <div><h2 style={{ fontSize: 20 }}>الشحن والسياسات</h2></div>
            <div className="st-row">
              <div className="st-field">
                <label className="st-label" htmlFor="st-cur">العملة</label>
                <select id="st-cur" className="st-select" value="EGP" disabled>
                  <option value="EGP">الجنيه المصري (EGP)</option>
                </select>
              </div>
              <Field label="سعر الشحن الثابت (ج.م)" type="number" min="0" step="1" ltr value={shippingEgp} onChange={(e) => setShippingEgp(e.target.value)} required />
              <Field label="مدة التوصيل" value={deliveryEta} onChange={(e) => setDeliveryEta(e.target.value)} />
            </div>
            <div className="st-field">
              <label className="st-label" htmlFor="st-ret">سياسة الاستبدال والاسترجاع</label>
              <textarea id="st-ret" className="st-textarea" rows={2} value={returnPolicy} onChange={(e) => setReturnPolicy(e.target.value)} />
            </div>
            <div className="st-field">
              <label className="st-label" htmlFor="st-priv">سياسة الخصوصية</label>
              <textarea id="st-priv" className="st-textarea" rows={2} value={privacyPolicy} onChange={(e) => setPrivacyPolicy(e.target.value)} />
            </div>
          </Card>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
            <Button type="button" variant="dark" disabled={mutation.isPending} onClick={() => mutation.mutate(true)}>
              {mutation.isPending ? 'جاري الحفظ...' : 'حفظ والتالي: المنتجات'}
            </Button>
            <Button type="submit" variant="outline" disabled={mutation.isPending}>
              حفظ التغييرات فقط
            </Button>
          </div>
        </form>

        <aside className="st-two-col-aside">
          <Card>
            <div><h2 style={{ fontSize: 20 }}>معاينة المتجر</h2></div>
            <div style={{ background: '#0A100F', color: '#FFFFFF', borderRadius: 20, padding: 24, textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 6 }}>
              <h3 style={{ fontSize: 24 }}>{name || 'اسم متجرك'}</h3>
              <p style={{ color: '#AEBDB8', fontSize: 14 }}>{tagline || 'شعار متجرك المختصر'}</p>
            </div>
            <ProductArtwork alt={name || 'متجرك'} hint={slug || name} height={180} />
            <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 6 }}>
              <a
                href={`${STOREFRONT_BASE_URL}/s/${slug || 'your-store'}`}
                target="_blank"
                rel="noreferrer"
                dir="ltr"
                style={{ color: '#0B6B53', fontWeight: 600, fontSize: 14, wordBreak: 'break-all' }}
              >
                {STOREFRONT_BASE_URL}/s/{slug || 'your-store'} ↗
              </a>
              <span style={{ color: '#5B6964', fontSize: 13 }}>
                الشحن الثابت: {formatEgp(Math.round(Number(shippingEgp || 0) * 100))} · {deliveryEta}
              </span>
            </div>
          </Card>

          <Card>
            <div><h2 style={{ fontSize: 20 }}>خطوات الإطلاق</h2></div>
            <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 14 }}>
              <li style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                <span>بيانات المتجر</span>
                <StatusBadge label={store ? 'مكتمل' : 'التالي'} variant={store ? 'success' : 'warning'} />
              </li>
              <li style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                <Link to="/products" style={{ color: '#0B1210' }}>منتج واحد على الأقل</Link>
                <StatusBadge label="المنتجات" variant="warning" />
              </li>
              <li style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                <Link to="/payments" style={{ color: '#0B1210' }}>وسيلة دفع مفعّلة</Link>
                <StatusBadge label="الدفع" variant="neutral" />
              </li>
            </ul>
          </Card>
        </aside>
      </div>
    </div>
  );
}
