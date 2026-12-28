import { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@storology/api-client';
import { CustomSelect } from '@storology/ui';
import { api, API_BASE_URL, merchantPath, STOREFRONT_BASE_URL } from '../../../shared/api';

const GOVERNORATES = [
  'القاهرة', 'الجيزة', 'الإسكندرية', 'القليوبية', 'الدقهلية',
  'الشرقية', 'المنوفية', 'الغربية', 'بورسعيد', 'الإسماعيلية',
  'السويس', 'المنيا', 'أسيوط', 'الأقصر', 'أسوان'
];

interface ThemeOption {
  category: string;
  title: string;
  subtitle: string;
  layoutNote: string;
  coverPreview: string;
  swatches: [string, string, string];
  accent: string;
  softBg: string;
  border: string;
  defaultTagline: string;
  defaultDescription: string;
}

const FEATURED_THEMES: ReadonlyArray<ThemeOption> = [
  {
    category: 'ملابس وأزياء',
    title: 'ملابس وأزياء',
    subtitle: 'ثيم زمردي عصري للموضة',
    layoutNote: 'واجهة مقسّمة · 4 بطاقات ثقة · عرض منتجات واسع',
    coverPreview: '/store-cover-default.jpg',
    swatches: ['#0B6B4F', '#DEF5EA', '#EEF2F0'],
    accent: '#0B6B4F',
    softBg: '#F1FAF5',
    border: '#B7E4D1',
    defaultTagline: 'أناقة يومية بخامات مختارة',
    defaultDescription: 'تشكيلة ملابس وأزياء عصرية بجودة عالية وتوصيل سريع لكل محافظات مصر.'
  },
  {
    category: 'صيدلية',
    title: 'صيدلية وعناية صحية',
    subtitle: 'ثيم طبي أزرق سماوي واضح',
    layoutNote: 'هيرو طبي معكوس · شريط ثقة ثلاثي · شبكة 4 أعمدة سريعة',
    coverPreview: '/store-cover-pharmacy.svg',
    swatches: ['#0369A1', '#0D9488', '#EDF5FA'],
    accent: '#0369A1',
    softBg: '#EFF8FF',
    border: '#BAE6FD',
    defaultTagline: 'رعايتك الصحية تصلك حتى باب بيتك',
    defaultDescription: 'منتجات عناية طبية وفيتامينات أصلية 100% بتخزين آمن وتوصيل سريع.'
  },
  {
    category: 'إكسسوارات',
    title: 'إكسسوارات وبوتيك هدايا',
    subtitle: 'ثيم ذهبي دافئ فاخر',
    layoutNote: 'واجهة بوتيك متمركزة بإطار ذهبي · بطاقات عرض فاخرة',
    coverPreview: '/store-cover-accessories.svg',
    swatches: ['#8C5628', '#F6E9D9', '#231814'],
    accent: '#8C5628',
    softBg: '#FAF2E8',
    border: '#E4C9AA',
    defaultTagline: 'تفاصيل فاخرة تكمل إطلالتك',
    defaultDescription: 'إكسسوارات وساعات وهدايا منتقاة بعناية مع تغليف فاخر جاهز للإهداء.'
  }
];

const EXTRA_CATEGORIES = ['إلكترونيات', 'منزل ومطبخ', 'جمال وعناية', 'سوبر ماركت', 'أخرى'];

const STEPS = [
  { id: 1, label: 'نوع المتجر' },
  { id: 2, label: 'هوية المتجر' },
  { id: 3, label: 'بيانات النشاط' },
  { id: 4, label: 'الشحن والدفع' },
  { id: 5, label: 'جاهز للانطلاق' }
] as const;

const fieldStyle: React.CSSProperties = {
  width: '100%',
  boxSizing: 'border-box',
  height: 48,
  padding: '0 14px',
  border: '1px solid #D5DEDB',
  borderRadius: 14,
  background: '#F9FBFA',
  fontFamily: 'inherit',
  fontSize: 14,
  color: '#0C100F'
};

const labelStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 6,
  fontSize: 13.5,
  fontWeight: 500,
  color: '#34413D'
};

function slugifySuggestion(input: string): string {
  const ascii = input
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
  return ascii || '';
}

export function OnboardingPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: me, isLoading, isError } = useQuery({
    queryKey: ['me'],
    queryFn: () => api.me(),
    retry: false
  });

  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);

  // Step 1: Store Type & Theme
  const [category, setCategory] = useState<string>('ملابس وأزياء');

  // Step 2: Identity & Cover
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [slugStatus, setSlugStatus] = useState<'idle' | 'checking' | 'available' | 'taken'>('idle');
  const [tagline, setTagline] = useState(FEATURED_THEMES[0].defaultTagline);
  const [description, setDescription] = useState(FEATURED_THEMES[0].defaultDescription);
  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [coverUploading, setCoverUploading] = useState(false);

  // Step 3: Business & Contact
  const [ownerName, setOwnerName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [whatsApp, setWhatsApp] = useState('');
  const [governorate, setGovernorate] = useState('القاهرة');
  const [pickupAddress, setPickupAddress] = useState('');

  // Step 4: Shipping & Payment
  const [shippingEgp, setShippingEgp] = useState('60');
  const [deliveryEta, setDeliveryEta] = useState('2 إلى 4 أيام عمل');
  const [returnPolicy, setReturnPolicy] = useState('استبدال واسترجاع خلال 14 يومًا.');
  const [useFakeGateway, setUseFakeGateway] = useState(true);

  const [error, setError] = useState<string | null>(null);
  const [createdSlug, setCreatedSlug] = useState<string | null>(null);

  useEffect(() => {
    if (!me) return;
    setOwnerName((prev) => prev || me.fullName || '');
    setContactEmail((prev) => prev || me.email || '');
  }, [me]);

  // Live slug check
  useEffect(() => {
    const trimmed = slug.trim();
    if (!trimmed || trimmed.length < 3) {
      setSlugStatus('idle');
      return;
    }
    setSlugStatus('checking');
    const timer = window.setTimeout(async () => {
      try {
        const res = await api.checkSlug(trimmed, name.trim() || undefined);
        setSlugStatus(res.available ? 'available' : 'taken');
      } catch {
        setSlugStatus('idle');
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [slug, name]);

  const activeTheme = FEATURED_THEMES.find((t) => t.category === category) ?? FEATURED_THEMES[0];

  const handleSelectCategory = (nextCat: string) => {
    const prevTheme = FEATURED_THEMES.find((t) => t.category === category);
    const nextTheme = FEATURED_THEMES.find((t) => t.category === nextCat);
    setCategory(nextCat);
    if (nextTheme) {
      if (!tagline.trim() || (prevTheme && tagline === prevTheme.defaultTagline)) {
        setTagline(nextTheme.defaultTagline);
      }
      if (!description.trim() || (prevTheme && description === prevTheme.defaultDescription)) {
        setDescription(nextTheme.defaultDescription);
      }
    }
  };

  const handleCoverUpload = async (file: File | undefined) => {
    if (!file) return;
    setCoverUploading(true);
    setError(null);
    try {
      const uploaded = await api.uploadImage(file);
      setCoverUrl(uploaded.url);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر رفع صورة المتجر.');
    } finally {
      setCoverUploading(false);
    }
  };

  const finishMutation = useMutation({
    mutationFn: async () => {
      const store = await api.upsertStore({
        name: name.trim(),
        slug: slug.trim().toLowerCase(),
        category,
        tagline: tagline.trim() || null,
        description: description.trim() || null,
        logoUrl: null,
        coverUrl,
        ownerName: ownerName.trim(),
        contactEmail: contactEmail.trim(),
        contactPhone: contactPhone.trim(),
        whatsApp: whatsApp.trim() || contactPhone.trim(),
        governorate,
        pickupAddress: pickupAddress.trim() || null,
        flatShippingFeePiasters: Math.round(Number(shippingEgp || 0) * 100),
        deliveryEta: deliveryEta.trim() || '2 إلى 4 أيام عمل',
        returnPolicy: returnPolicy.trim() || null,
        privacyPolicy: 'نحافظ على خصوصية بيانات عملائنا.'
      });

      await api.updatePaymentSettings({
        paymobCardEnabled: true,
        useFakeGateway,
        publicKey: null,
        secretKey: null,
        hmacSecret: null,
        cardIntegrationId: null
      });

      return store;
    },
    onSuccess: async (store) => {
      setCreatedSlug(store.slug);
      await queryClient.invalidateQueries({ queryKey: ['me'] });
      await queryClient.invalidateQueries({ queryKey: ['store'] });
      setError(null);
      setStep(5);
    },
    onError: (err) => {
      setError(err instanceof ApiError ? err.message : 'تعذر إنشاء المتجر. راجع البيانات وحاول مرة أخرى.');
    }
  });

  if (isLoading) {
    return <div style={{ padding: 64, textAlign: 'center', color: '#55645E' }}>جاري تجهيز معالج إنشاء المتجر...</div>;
  }

  if (isError || !me) {
    return <Navigate to="/login" replace />;
  }

  if ((me.roles ?? []).includes('Admin') && !me.store) {
    return <Navigate to="/admin" replace />;
  }

  if (me.store && step !== 5) {
    return <Navigate to={merchantPath(me.store.slug, 'dashboard')} replace />;
  }

  const goNext = () => {
    setError(null);
    if (step === 2) {
      if (!name.trim()) {
        setError('اكتب اسم المتجر أولًا.');
        return;
      }
      if (!slug.trim() || slug.trim().length < 3) {
        setError('اكتب رابط متجر (Slug) باللغة الإنجليزية من 3 أحرف على الأقل.');
        return;
      }
      if (slugStatus === 'taken') {
        setError('رابط المتجر مستخدم بالفعل، اختار رابط تاني.');
        return;
      }
    }
    if (step === 3) {
      if (!ownerName.trim() || !contactEmail.trim() || !contactPhone.trim()) {
        setError('أكمل اسم صاحب المتجر والبريد الإلكتروني ورقم التواصل.');
        return;
      }
    }
    if (step < 4) {
      setStep((prev) => (prev + 1) as 1 | 2 | 3 | 4 | 5);
    } else if (step === 4) {
      finishMutation.mutate();
    }
  };

  return (
    <div
      dir="rtl"
      style={{
        minHeight: '100dvh',
        background: '#EEF2F0',
        color: '#0C100F',
        padding: '20px clamp(14px, 3vw, 32px) 48px',
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 22
      }}
    >
      {/* Top Progress Header */}
      <header
        className="st-onb-header"
        style={{
          width: '100%',
          maxWidth: 1040,
          background: '#FFFFFF',
          border: '1px solid #DDE7E2',
          borderRadius: 24,
          padding: '14px 22px',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
          boxShadow: '0 14px 32px -26px rgba(11, 107, 79, 0.2)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span dir="ltr" style={{ fontSize: 23, fontWeight: 700, letterSpacing: '-0.02em' }}>
            Storology<span style={{ color: '#0B6B4F' }}>.</span>
          </span>
          <span
            style={{
              fontSize: 12.5,
              fontWeight: 600,
              color: '#0B6B4F',
              background: '#E2F6ED',
              padding: '4px 12px',
              borderRadius: 99
            }}
          >
            إعداد المتجر الجديد
          </span>
        </div>

        {/* Stepper Pills */}
        <ol
          className="st-onb-stepper"
          style={{
            listStyle: 'none',
            margin: 0,
            padding: 0,
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 8
          }}
        >
          {STEPS.map((s) => {
            const done = step > s.id;
            const current = step === s.id;
            return (
              <li
                key={s.id}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '6px 12px',
                  borderRadius: 99,
                  fontSize: 12.5,
                  fontWeight: current || done ? 600 : 500,
                  background: current ? '#0B6B4F' : done ? '#E2F6ED' : '#F4F7F5',
                  color: current ? '#FFFFFF' : done ? '#0B6B4F' : '#65746E',
                  transition: 'background-color 240ms ease, color 240ms ease'
                }}
              >
                <span>{done ? '✓' : s.id}</span>
                <span>{s.label}</span>
              </li>
            );
          })}
        </ol>
      </header>

      {/* Main Wizard Card */}
      <main
        key={step}
        className="st-page-transition st-onb-card"
        style={{
          width: '100%',
          maxWidth: 1040,
          background: '#FFFFFF',
          border: '1px solid #E3E9E6',
          borderRadius: 30,
          padding: 'clamp(22px, 3vw, 38px)',
          boxShadow: '0 22px 48px -34px rgba(11, 107, 79, 0.22)',
          display: 'flex',
          flexDirection: 'column',
          gap: 24
        }}
      >
        {error && (
          <div className="st-alert st-alert-danger" role="alert">
            {error}
          </div>
        )}

        {/* STEP 1: Store Type & Theme */}
        {step === 1 && (
          <>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: '#0B6B4F' }}>الخطوة 1 من 4</span>
              <h1 style={{ margin: 0, fontSize: 28, fontWeight: 700 }}>أهلًا بك يا {me.fullName} — اختار نوع متجرك</h1>
              <p style={{ margin: 0, fontSize: 15, color: '#55645E' }}>
                كل نوع متجر بيجهّز لك ثيم وألوان وتخطيط صفحة مخصص لطبيعة نشاطك — وتقدر تغيّره لاحقًا من الإعدادات.
              </p>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(270px, 100%), 1fr))', gap: 16 }}>
              {FEATURED_THEMES.map((theme) => {
                const selected = category === theme.category;
                return (
                  <button
                    key={theme.category}
                    type="button"
                    onClick={() => handleSelectCategory(theme.category)}
                    style={{
                      textAlign: 'right',
                      padding: 16,
                      borderRadius: 24,
                      border: `2px solid ${selected ? theme.accent : '#E3E9E6'}`,
                      background: selected ? theme.softBg : '#FFFFFF',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 14,
                      fontFamily: 'inherit',
                      transition: 'transform 220ms ease, border-color 220ms ease, background-color 220ms ease, box-shadow 220ms ease',
                      boxShadow: selected ? `0 16px 34px -22px ${theme.accent}` : 'none'
                    }}
                  >
                    <div
                      style={{
                        position: 'relative',
                        height: 150,
                        borderRadius: 16,
                        overflow: 'hidden',
                        border: `1px solid ${theme.border}`,
                        background: theme.softBg
                      }}
                    >
                      <img
                        src={theme.coverPreview}
                        alt={theme.title}
                        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                      />
                      {selected && (
                        <span
                          style={{
                            position: 'absolute',
                            top: 10,
                            left: 10,
                            padding: '4px 12px',
                            borderRadius: 99,
                            background: theme.accent,
                            color: '#FFFFFF',
                            fontSize: 12,
                            fontWeight: 600
                          }}
                        >
                          مختار ✓
                        </span>
                      )}
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <strong style={{ fontSize: 17, color: '#0C100F' }}>{theme.title}</strong>
                      <div style={{ display: 'flex', gap: 5 }}>
                        {theme.swatches.map((hex) => (
                          <span
                            key={hex}
                            style={{
                              width: 16,
                              height: 16,
                              borderRadius: 99,
                              background: hex,
                              border: '1px solid rgba(0,0,0,0.12)'
                            }}
                          />
                        ))}
                      </div>
                    </div>

                    <div style={{ fontSize: 13.5, color: theme.accent, fontWeight: 600 }}>{theme.subtitle}</div>
                    <div style={{ fontSize: 12.5, color: '#55645E', lineHeight: 1.6 }}>{theme.layoutNote}</div>
                  </button>
                );
              })}
            </div>

            {/* Additional general categories */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, paddingTop: 4 }}>
              <span style={{ fontSize: 13, color: '#55645E', fontWeight: 500 }}>أو اختار نشاط عام آخر:</span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {EXTRA_CATEGORIES.map((cat) => {
                  const active = category === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => handleSelectCategory(cat)}
                      style={{
                        minHeight: 38,
                        padding: '0 16px',
                        borderRadius: 99,
                        border: `1.5px solid ${active ? '#0B6B4F' : '#D8E2DE'}`,
                        background: active ? '#E2F6ED' : '#FFFFFF',
                        color: active ? '#0B6B4F' : '#34413D',
                        fontFamily: 'inherit',
                        fontSize: 13,
                        fontWeight: active ? 600 : 500,
                        cursor: 'pointer'
                      }}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {/* STEP 2: Store Identity & Cover */}
        {step === 2 && (
          <>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: '#0B6B4F' }}>الخطوة 2 من 4</span>
              <h1 style={{ margin: 0, fontSize: 28, fontWeight: 700 }}>هوية متجرك وصورة الواجهة</h1>
              <p style={{ margin: 0, fontSize: 15, color: '#55645E' }}>
                حدد اسم المتجر والرابط اللي هيشاركوه عملائك، وارفع صورة واجهة خاصة أو استخدم تصميم الثيم الجاهز.
              </p>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(280px, 100%), 1fr))', gap: 22 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <label style={labelStyle}>
                  اسم المتجر
                  <input
                    style={fieldStyle}
                    value={name}
                    onChange={(e) => {
                      const nextName = e.target.value;
                      setName(nextName);
                      if (!slugTouched) {
                        const suggested = slugifySuggestion(nextName);
                        if (suggested) setSlug(suggested);
                      }
                    }}
                    placeholder={
                      category === 'صيدلية'
                        ? 'مثال: صيدلية الشفاء'
                        : category === 'إكسسوارات'
                          ? 'مثال: بوتيك لؤلؤة'
                          : 'مثال: بيت القطن'
                    }
                  />
                </label>

                <label style={labelStyle}>
                  <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span>رابط المتجر (Slug بالإنجليزية)</span>
                    {slugStatus === 'available' && <span style={{ color: '#0B6B4F', fontSize: 12.5 }}>متاح ✓</span>}
                    {slugStatus === 'taken' && <span style={{ color: '#B42318', fontSize: 12.5 }}>مستخدم بالفعل</span>}
                    {slugStatus === 'checking' && <span style={{ color: '#55645E', fontSize: 12 }}>جاري الفحص...</span>}
                  </span>
                  <input
                    dir="ltr"
                    style={fieldStyle}
                    value={slug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''));
                    }}
                    placeholder={category === 'صيدلية' ? 'alshifa-pharmacy' : category === 'إكسسوارات' ? 'loloa-boutique' : 'my-store'}
                  />
                  <span dir="ltr" style={{ fontSize: 12, color: '#55645E', textAlign: 'right', wordBreak: 'break-all' }}>
                    {STOREFRONT_BASE_URL}/store/{slug || 'your-store'}
                  </span>
                </label>

                <label style={labelStyle}>
                  الشعار النصي
                  <input style={fieldStyle} value={tagline} onChange={(e) => setTagline(e.target.value)} />
                </label>

                <label style={labelStyle}>
                  وصف مختصر للمتجر
                  <textarea
                    rows={3}
                    style={{ ...fieldStyle, height: 'auto', padding: '12px 14px', resize: 'none' }}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </label>
              </div>

              {/* Cover Uploader + Live Theme Preview */}
              <div
                style={{
                  background: '#F6FAF8',
                  border: '1px solid #DDE7E2',
                  borderRadius: 22,
                  padding: 18,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 14
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong style={{ fontSize: 15 }}>صورة واجهة المتجر (اختياري)</strong>
                  <span style={{ fontSize: 12.5, color: activeTheme.accent, fontWeight: 600 }}>{activeTheme.title}</span>
                </div>

                <div
                  style={{
                    height: 195,
                    borderRadius: 16,
                    overflow: 'hidden',
                    border: `1.5px solid ${activeTheme.border}`,
                    background: activeTheme.softBg
                  }}
                >
                  <img
                    src={coverUrl ? `${API_BASE_URL}${coverUrl}` : activeTheme.coverPreview}
                    alt="معاينة واجهة المتجر"
                    style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                  />
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  <label
                    style={{
                      minHeight: 40,
                      padding: '0 18px',
                      borderRadius: 99,
                      background: '#E2F6ED',
                      color: '#0B6B4F',
                      fontSize: 13.5,
                      fontWeight: 600,
                      display: 'inline-flex',
                      alignItems: 'center',
                      cursor: coverUploading ? 'wait' : 'pointer'
                    }}
                  >
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      disabled={coverUploading}
                      style={{ display: 'none' }}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        void handleCoverUpload(f);
                      }}
                    />
                    {coverUploading ? 'جاري الرفع...' : coverUrl ? 'تغيير الصورة' : 'رفع صورة خاصة'}
                  </label>
                  {coverUrl && (
                    <button
                      type="button"
                      onClick={() => setCoverUrl(null)}
                      style={{
                        minHeight: 40,
                        padding: '0 14px',
                        borderRadius: 99,
                        border: '1px solid #D5DEDB',
                        background: '#FFFFFF',
                        color: '#55645E',
                        fontFamily: 'inherit',
                        fontSize: 13,
                        cursor: 'pointer'
                      }}
                    >
                      استخدام تصميم الثيم
                    </button>
                  )}
                </div>
                <p style={{ margin: 0, fontSize: 12.5, color: '#55645E', lineHeight: 1.6 }}>
                  لو مرفعتش صورة دلوقتي، متجرك هيظهر بتصميم ثيم «{activeTheme.title}» تلقائيًا وتقدر تغيّرها في أي وقت.
                </p>
              </div>
            </div>
          </>
        )}

        {/* STEP 3: Business & Contact */}
        {step === 3 && (
          <>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: '#0B6B4F' }}>الخطوة 3 من 4</span>
              <h1 style={{ margin: 0, fontSize: 28, fontWeight: 700 }}>بيانات النشاط والتواصل</h1>
              <p style={{ margin: 0, fontSize: 15, color: '#55645E' }}>
                بتظهر للعملاء في تذييل المتجر وتُستخدم في تنسيق استلام الشحنات.
              </p>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(240px, 100%), 1fr))', gap: 16 }}>
              <label style={labelStyle}>
                اسم صاحب المتجر
                <input style={fieldStyle} value={ownerName} onChange={(e) => setOwnerName(e.target.value)} required />
              </label>
              <label style={labelStyle}>
                البريد الإلكتروني للتواصل
                <input dir="ltr" type="email" style={fieldStyle} value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} required />
              </label>
              <label style={labelStyle}>
                رقم الهاتف
                <input dir="ltr" style={fieldStyle} value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} required placeholder="01000000000" />
              </label>
              <label style={labelStyle}>
                رقم واتساب (اختياري)
                <input dir="ltr" style={fieldStyle} value={whatsApp} onChange={(e) => setWhatsApp(e.target.value)} placeholder="01000000000" />
              </label>
              <div style={labelStyle}>
                <span>المحافظة</span>
                <CustomSelect value={governorate} onChange={setGovernorate} options={GOVERNORATES} triggerStyle={{ minHeight: 48 }} />
              </div>
              <label style={labelStyle}>
                عنوان الاستلام (المخزن / الفرع)
                <input style={fieldStyle} value={pickupAddress} onChange={(e) => setPickupAddress(e.target.value)} placeholder="المعادي، القاهرة" />
              </label>
            </div>
          </>
        )}

        {/* STEP 4: Shipping & Payment */}
        {step === 4 && (
          <>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: '#0B6B4F' }}>الخطوة 4 من 4</span>
              <h1 style={{ margin: 0, fontSize: 28, fontWeight: 700 }}>إعداد الشحن ووسائل الدفع</h1>
              <p style={{ margin: 0, fontSize: 15, color: '#55645E' }}>
                حدد تكلفة الشحن الثابتة وطريقة الدفع المبدئية — وتقدر تعدّل كل التفاصيل لاحقًا من الإعدادات.
              </p>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(220px, 100%), 1fr))', gap: 16 }}>
              <label style={labelStyle}>
                سعر الشحن الثابت (ج.م)
                <input dir="ltr" type="number" min="0" style={fieldStyle} value={shippingEgp} onChange={(e) => setShippingEgp(e.target.value)} />
              </label>
              <label style={labelStyle}>
                مدة التوصيل المتوقعة
                <input style={fieldStyle} value={deliveryEta} onChange={(e) => setDeliveryEta(e.target.value)} />
              </label>
              <label style={{ ...labelStyle, gridColumn: '1 / -1' }}>
                سياسة الاستبدال والاسترجاع
                <input style={fieldStyle} value={returnPolicy} onChange={(e) => setReturnPolicy(e.target.value)} />
              </label>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(260px, 100%), 1fr))', gap: 14 }}>
              <button
                type="button"
                onClick={() => setUseFakeGateway(true)}
                style={{
                  textAlign: 'right',
                  padding: 18,
                  borderRadius: 20,
                  border: `2px solid ${useFakeGateway ? '#0B6B4F' : '#E3E9E6'}`,
                  background: useFakeGateway ? '#F1FAF5' : '#FFFFFF',
                  fontFamily: 'inherit',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6
                }}
              >
                <strong style={{ fontSize: 15.5, color: '#0C100F' }}>بوابة دفع تجريبية (جاهزة فورًا)</strong>
                <span style={{ fontSize: 13, color: '#55645E', lineHeight: 1.6 }}>
                  تتيح لك تجربة دورة الطلب والدفع والشحن بالكامل فور إنشاء المتجر بدون مفاتيح خارجية.
                </span>
              </button>

              <button
                type="button"
                onClick={() => setUseFakeGateway(false)}
                style={{
                  textAlign: 'right',
                  padding: 18,
                  borderRadius: 20,
                  border: `2px solid ${!useFakeGateway ? '#0B6B4F' : '#E3E9E6'}`,
                  background: !useFakeGateway ? '#F1FAF5' : '#FFFFFF',
                  fontFamily: 'inherit',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6
                }}
              >
                <strong style={{ fontSize: 15.5, color: '#0C100F' }}>ربط Paymob للبطاقات البنكية</strong>
                <span style={{ fontSize: 13, color: '#55645E', lineHeight: 1.6 }}>
                  جهّز متجرك لربط مفاتيح Paymob المباشرة من تبويب «الدفع والشحن» داخل الإعدادات.
                </span>
              </button>
            </div>
          </>
        )}

        {/* STEP 5: Launch Ready */}
        {step === 5 && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 18, padding: '12px 0' }}>
            <span
              style={{
                width: 68,
                height: 68,
                borderRadius: 22,
                background: '#E2F6ED',
                color: '#0B6B4F',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 32,
                fontWeight: 700
              }}
            >
              ✓
            </span>
            <h1 style={{ margin: 0, fontSize: 30, fontWeight: 700 }}>مبروك! متجرك «{name}» جاهز للانطلاق</h1>
            <p style={{ margin: 0, fontSize: 15.5, color: '#55645E', maxWidth: 520, lineHeight: 1.7 }}>
              تم إعداد لوحة التحكم وتطبيق ثيم <strong>{activeTheme.title}</strong> على موقعك الحي.
            </p>

            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'center',
                gap: 12,
                marginTop: 8
              }}
            >
              <button
                type="button"
                onClick={() => navigate(merchantPath(createdSlug, 'dashboard'), { replace: true })}
                style={{
                  minHeight: 50,
                  padding: '0 28px',
                  borderRadius: 99,
                  border: 0,
                  background: '#0B6B4F',
                  color: '#FFFFFF',
                  fontFamily: 'inherit',
                  fontSize: 15,
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                الدخول للوحة التحكم ←
              </button>
              <button
                type="button"
                onClick={() => navigate(merchantPath(createdSlug, 'products'), { replace: true })}
                style={{
                  minHeight: 50,
                  padding: '0 24px',
                  borderRadius: 99,
                  border: '1px solid #C8DDD3',
                  background: '#FFFFFF',
                  color: '#0C100F',
                  fontFamily: 'inherit',
                  fontSize: 15,
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                إضافة أول منتج
              </button>
              {createdSlug && (
                <a
                  href={`${STOREFRONT_BASE_URL}/store/${createdSlug}`}
                  target="_blank"
                  rel="noreferrer"
                  style={{
                    minHeight: 50,
                    padding: '0 24px',
                    borderRadius: 99,
                    background: '#E2F6ED',
                    color: '#0B6B4F',
                    fontSize: 15,
                    fontWeight: 600,
                    display: 'inline-flex',
                    alignItems: 'center',
                    textDecoration: 'none'
                  }}
                >
                  مشاهدة متجرك الحي ↗
                </a>
              )}
            </div>
          </div>
        )}

        {/* Footer Navigation Buttons (Steps 1–4) */}
        {step < 5 && (
          <footer
            className="st-onb-footer"
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 12,
              paddingTop: 18,
              borderTop: '1px solid #E8EEEC'
            }}
          >
            {step > 1 ? (
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setStep((prev) => (prev - 1) as 1 | 2 | 3 | 4 | 5);
                }}
                style={{
                  minHeight: 46,
                  padding: '0 22px',
                  borderRadius: 99,
                  border: '1px solid #D5DEDB',
                  background: '#FFFFFF',
                  color: '#0C100F',
                  fontFamily: 'inherit',
                  fontSize: 14,
                  fontWeight: 500,
                  cursor: 'pointer'
                }}
              >
                → السابق
              </button>
            ) : (
              <span />
            )}

            <button
              type="button"
              disabled={finishMutation.isPending}
              onClick={goNext}
              style={{
                minHeight: 48,
                padding: '0 28px',
                borderRadius: 99,
                border: 0,
                background: '#0B6B4F',
                color: '#FFFFFF',
                fontFamily: 'inherit',
                fontSize: 14.5,
                fontWeight: 600,
                cursor: finishMutation.isPending ? 'wait' : 'pointer',
                boxShadow: '0 12px 24px -14px rgba(11, 107, 79, 0.55)'
              }}
            >
              {step === 4
                ? finishMutation.isPending
                  ? 'جاري إنشاء متجرك...'
                  : 'إنشاء المتجر والانطلاق ←'
                : 'التالي ←'}
            </button>
          </footer>
        )}
      </main>
    </div>
  );
}
