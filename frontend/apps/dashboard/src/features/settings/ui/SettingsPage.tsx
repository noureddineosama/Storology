import { useEffect, useState } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError, type CurrentMerchantDto } from '@storology/api-client';
import { Button, Card, Field, PageHeader, ProductArtwork, StatusBadge, formatEgp } from '@storology/ui';
import { api, API_BASE_URL, STOREFRONT_BASE_URL } from '../../../shared/api';
import { ProfileAvatarButton } from '../../../shared/ProfileAvatarButton';

const GOVERNORATES = ['القاهرة', 'الجيزة', 'الإسكندرية', 'القليوبية', 'الدقهلية', 'الشرقية', 'المنوفية', 'الغربية', 'بورسعيد', 'الإسماعيلية', 'السويس', 'المنيا', 'أسيوط', 'الأقصر', 'أسوان'];
const CATEGORIES = ['ملابس وأزياء', 'إكسسوارات', 'إلكترونيات', 'منزل ومطبخ', 'جمال وعناية', 'صيدلية', 'سوبر ماركت', 'أخرى'];

type SettingsTab = 'store' | 'account' | 'system';

export function SettingsPage() {
  const me = useOutletContext<CurrentMerchantDto>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState<SettingsTab>('store');

  const { data: store, isLoading: storeLoading } = useQuery({ queryKey: ['store'], queryFn: () => api.getStore() });
  const { data: paymentSettings } = useQuery({
    queryKey: ['payment-settings'],
    queryFn: () => api.getPaymentSettings(),
    enabled: Boolean(me.store)
  });

  // Store Setup form state (moved from StoreSetupPage)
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
  const [storeMsg, setStoreMsg] = useState<string | null>(null);
  const [storeErr, setStoreErr] = useState<string | null>(null);

  // Change password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwdError, setPwdError] = useState<string | null>(null);
  const [pwdSuccess, setPwdSuccess] = useState<string | null>(null);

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

  const storeMutation = useMutation({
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
      setStoreMsg('تم حفظ بيانات المتجر بنجاح.');
      setStoreErr(null);
      if (goNext) navigate('/products');
    },
    onError: (err) => {
      setStoreErr(err instanceof ApiError ? err.message : 'تعذر حفظ بيانات المتجر.');
      setStoreMsg(null);
    }
  });

  const changePwdMutation = useMutation({
    mutationFn: () => api.changePassword({ currentPassword, newPassword }),
    onSuccess: () => {
      setPwdSuccess('تم تغيير كلمة المرور بنجاح.');
      setPwdError(null);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    },
    onError: (err) => {
      setPwdError(err instanceof ApiError ? err.message : 'تعذر تغيير كلمة المرور. تأكد من كلمة المرور الحالية.');
      setPwdSuccess(null);
    }
  });

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError(null);
    setPwdSuccess(null);
    if (newPassword.length < 8) {
      setPwdError('كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwdError('تأكيد كلمة المرور غير مطابق.');
      return;
    }
    changePwdMutation.mutate();
  };

  const handleLogout = async () => {
    await api.logout();
    queryClient.clear();
    navigate('/login', { replace: true });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24, width: '100%' }}>
      <PageHeader
        icon={
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 01-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" />
          </svg>
        }
        title="الإعدادات"
        subtitle="بيانات المتجر، الحساب والأمان، وربط الدفع والنظام في مكان واحد."
        actions={
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {store && (
              <a href={`${STOREFRONT_BASE_URL}/s/${store.slug}`} target="_blank" rel="noreferrer" className="st-btn st-btn-mint">
                فتح متجرك الحي ↗
              </a>
            )}
            <ProfileAvatarButton />
          </div>
        }
      />

      {/* Section Tabs */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
        {[
          ['store', 'بيانات المتجر والشحن'],
          ['account', 'الحساب والأمان'],
          ['system', 'الدفع والنظام والحسابات']
        ].map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key as SettingsTab)}
            className={`st-btn ${tab === key ? 'st-btn-dark' : 'st-btn-outline'}`}
            style={{ minHeight: 46, padding: '0 24px', fontSize: 15 }}
          >
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: Full Editable Store Setup */}
      {tab === 'store' && (
        storeLoading ? (
          <div style={{ color: '#5B6964' }}>جاري تحميل بيانات المتجر...</div>
        ) : (
          <div className="st-two-col">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                storeMutation.mutate(false);
              }}
              className="st-two-col-main"
            >
              {storeErr && <div className="st-alert st-alert-danger" role="alert">{storeErr}</div>}
              {storeMsg && <div className="st-alert st-alert-success">{storeMsg}</div>}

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
                <Button type="submit" variant="dark" disabled={storeMutation.isPending}>
                  {storeMutation.isPending ? 'جاري الحفظ...' : 'حفظ بيانات المتجر'}
                </Button>
                <Button type="button" variant="mint" disabled={storeMutation.isPending} onClick={() => storeMutation.mutate(true)}>
                  حفظ والتالي: المنتجات ←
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
                  <li style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span>بيانات المتجر</span>
                    <StatusBadge label={store ? 'مكتمل' : 'التالي'} variant={store ? 'success' : 'warning'} />
                  </li>
                  <li style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Link to="/products" style={{ color: '#0B1210' }}>منتج واحد على الأقل</Link>
                    <StatusBadge label="المنتجات" variant="warning" />
                  </li>
                  <li style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Link to="/payments" style={{ color: '#0B1210' }}>وسيلة دفع مفعّلة</Link>
                    <StatusBadge label="الدفع" variant="neutral" />
                  </li>
                </ul>
              </Card>
            </aside>
          </div>
        )
      )}

      {/* TAB 2: Account & Security */}
      {tab === 'account' && (
        <div className="st-two-col">
          <div className="st-two-col-main">
            <Card>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                <div>
                  <h2 style={{ fontSize: 20 }}>بيانات حساب التاجر</h2>
                  <p style={{ color: '#5B6964', fontSize: 14 }}>معلومات الجلسة الحالية وحالة توثيق البريد.</p>
                </div>
                <StatusBadge label={me.emailVerified ? 'بريد موثّق ✓' : 'غير موثّق'} variant={me.emailVerified ? 'success' : 'warning'} />
              </div>
              <div className="st-kv"><span className="st-kv-label">الاسم بالكامل</span><strong>{me.fullName}</strong></div>
              <div className="st-kv"><span className="st-kv-label">البريد الإلكتروني</span><span dir="ltr">{me.email}</span></div>
              <div className="st-kv"><span className="st-kv-label">معرّف التاجر (ID)</span><span dir="ltr" style={{ fontSize: 13, color: '#5B6964' }}>{me.merchantId}</span></div>
              <div className="st-kv"><span className="st-kv-label">الصلاحية</span><StatusBadge label="Merchant / Store Owner" variant="neutral" /></div>
            </Card>

            <Card>
              <div>
                <h2 style={{ fontSize: 20 }}>تغيير كلمة المرور</h2>
                <p style={{ color: '#5B6964', fontSize: 14 }}>الحساب محمي بقفل تلقائي بعد 5 محاولات دخول خاطئة لمدة 15 دقيقة.</p>
              </div>
              {pwdError && <div className="st-alert st-alert-danger" role="alert">{pwdError}</div>}
              {pwdSuccess && <div className="st-alert st-alert-success">{pwdSuccess}</div>}
              <form onSubmit={handlePasswordSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <Field label="كلمة المرور الحالية" type="password" ltr value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required />
                <div className="st-row">
                  <Field label="كلمة المرور الجديدة (8 أحرف على الأقل)" type="password" ltr value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required minLength={8} />
                  <Field label="تأكيد كلمة المرور الجديدة" type="password" ltr value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required minLength={8} />
                </div>
                <div>
                  <Button type="submit" variant="dark" disabled={changePwdMutation.isPending}>
                    {changePwdMutation.isPending ? 'جاري التحديث...' : 'تحديث كلمة المرور'}
                  </Button>
                </div>
              </form>
            </Card>
          </div>

          <aside className="st-two-col-aside">
            <Card dark>
              <div>
                <span style={{ color: '#57E3B5', fontSize: 13 }}>الجلسة النشطة</span>
                <h2 style={{ fontSize: 22, marginTop: 4 }}>{me.fullName}</h2>
              </div>
              <p style={{ color: '#AEBDB8', fontSize: 14 }}>جلسة محمية بكوكي HttpOnly مشفّر مع حماية CSRF ومحدد معدل الطلبات.</p>
              <Button variant="danger-soft" fullWidth onClick={handleLogout}>
                تسجيل الخروج من الحساب
              </Button>
            </Card>
          </aside>
        </div>
      )}

      {/* TAB 3: Payments, System & Demo Accounts */}
      {tab === 'system' && (
        <div className="st-two-col">
          <div className="st-two-col-main">
            <Card>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                <div>
                  <h2 style={{ fontSize: 20 }}>بوابة الدفع والربط (Paymob)</h2>
                  <p style={{ color: '#5B6964', fontSize: 14 }}>حالة تفعيل الدفع الإلكتروني ورابط الـ Webhook.</p>
                </div>
                <Link to="/payments" className="st-btn st-btn-outline" style={{ minHeight: 42, padding: '0 20px', fontSize: 14 }}>
                  إدارة وسائل الدفع
                </Link>
              </div>
              {paymentSettings ? (
                <>
                  <div className="st-kv">
                    <span className="st-kv-label">بطاقة بنكية (Paymob)</span>
                    <StatusBadge label={paymentSettings.paymobCardEnabled ? 'مفعّلة' : 'غير مفعّلة'} variant={paymentSettings.paymobCardEnabled ? 'success' : 'neutral'} />
                  </div>
                  <div className="st-kv">
                    <span className="st-kv-label">وضع التشغيل</span>
                    <StatusBadge label={paymentSettings.useFakeGateway ? 'محاكي التطوير (Fake Gateway)' : 'Paymob Test Mode'} variant="warning" />
                  </div>
                  <div className="st-kv">
                    <span className="st-kv-label">المفاتيح السرية</span>
                    <StatusBadge
                      label={paymentSettings.hasSecretKey && paymentSettings.hasHmacSecret ? 'محفوظة ومشفّرة ✓' : 'غير مكتملة'}
                      variant={paymentSettings.hasSecretKey && paymentSettings.hasHmacSecret ? 'success' : 'neutral'}
                    />
                  </div>
                  <div className="st-kv">
                    <span className="st-kv-label">Webhook URL</span>
                    <span dir="ltr" style={{ fontSize: 13, color: '#0B6B53', wordBreak: 'break-all' }}>{paymentSettings.webhookUrl}</span>
                  </div>
                </>
              ) : (
                <p style={{ color: '#5B6964' }}>أنشئ متجرك أولًا لعرض إعدادات الدفع.</p>
              )}
            </Card>

            <Card>
              <div>
                <h2 style={{ fontSize: 20 }}>الحسابات التجريبية المتاحة</h2>
                <p style={{ color: '#5B6964', fontSize: 14 }}>للتبديل بين المتاجر المعزولة واختبار عزل البيانات:</p>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 14 }}>
                <div style={{ padding: 14, borderRadius: 16, background: '#F6F7F7', border: '1px solid #E4E9E7' }}>
                  <strong>متجر بيت القطن (/s/bayt-elqotn)</strong>
                  <div dir="ltr" style={{ color: '#5B6964', marginTop: 4 }}>mina@baytelqotn.test / Storology123!</div>
                </div>
                <div style={{ padding: 14, borderRadius: 16, background: '#F6F7F7', border: '1px solid #E4E9E7' }}>
                  <strong>متجر ديمو (/s/demo-store)</strong>
                  <div dir="ltr" style={{ color: '#5B6964', marginTop: 4 }}>demo@storology.test / Storology123!</div>
                </div>
                <div style={{ padding: 14, borderRadius: 16, background: '#F6F7F7', border: '1px solid #E4E9E7' }}>
                  <strong>حساب الإدارة (Admin)</strong>
                  <div dir="ltr" style={{ color: '#5B6964', marginTop: 4 }}>admin@storology.test / Storology123!</div>
                </div>
              </div>
            </Card>
          </div>

          <aside className="st-two-col-aside">
            <Card dark>
              <div>
                <span style={{ color: '#57E3B5', fontSize: 13 }}>معلومات النظام</span>
                <h2 style={{ fontSize: 22, marginTop: 4 }}>Storology Platform</h2>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 14 }}>
                <div className="st-kv"><span style={{ color: '#AEBDB8' }}>الواجهة الخلفية</span><span dir="ltr" style={{ color: '#57E3B5' }}>{API_BASE_URL}</span></div>
                <div className="st-kv"><span style={{ color: '#AEBDB8' }}>واجهة المتاجر</span><span dir="ltr" style={{ color: '#57E3B5' }}>{STOREFRONT_BASE_URL}</span></div>
                <div className="st-kv"><span style={{ color: '#AEBDB8' }}>عمولة المنصة</span><span>1% لكل طلب مؤكد</span></div>
              </div>
            </Card>
          </aside>
        </div>
      )}
    </div>
  );
}
