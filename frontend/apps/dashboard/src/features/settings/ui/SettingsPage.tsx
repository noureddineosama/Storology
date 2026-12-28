import { useEffect, useState, type ReactNode } from 'react';
import { Link, useOutletContext, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError, type CurrentMerchantDto } from '@storology/api-client';
import { CustomSelect, formatEgp } from '@storology/ui';
import { api, API_BASE_URL, DASHBOARD_BASE_URL, merchantPath, STOREFRONT_BASE_URL } from '../../../shared/api';

const GOVERNORATES = [
  'القاهرة', 'الجيزة', 'الإسكندرية', 'القليوبية', 'الدقهلية',
  'الشرقية', 'المنوفية', 'الغربية', 'بورسعيد', 'الإسماعيلية',
  'السويس', 'المنيا', 'أسيوط', 'الأقصر', 'أسوان'
];

const CATEGORIES = [
  'ملابس وأزياء', 'إكسسوارات', 'إلكترونيات', 'منزل ومطبخ',
  'جمال وعناية', 'صيدلية', 'سوبر ماركت', 'أخرى'
];

type SettingsTab = 'store' | 'account' | 'system';
type ActiveModal = null | 'identity' | 'contact' | 'shipping' | 'password' | 'paymob';

const cardStyle: React.CSSProperties = {
  background: '#FFFFFF',
  borderRadius: 24,
  padding: '16px 22px',
  border: '1px solid #E3E9E6'
};

const inputStyle: React.CSSProperties = {
  fontFamily: 'inherit',
  fontSize: 14,
  fontWeight: 400,
  border: '1px solid #D5DEDB',
  borderRadius: 14,
  background: '#FAFCFB',
  padding: '11px 14px',
  minWidth: 0,
  width: '100%',
  boxSizing: 'border-box',
  color: '#0C0F0E'
};

const labelStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 6,
  fontSize: 13,
  fontWeight: 600,
  color: '#0C0F0E'
};

const rowStyle: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  gap: 12
};

const kvRowStyle: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  gap: 12,
  padding: '13px 0',
  borderTop: '1px solid #EEF2F1',
  fontSize: 14
};

function SettingsModal({
  title,
  closing,
  onClose,
  children
}: {
  title: string;
  closing?: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className={`st-modal-backdrop ${closing ? 'is-closing' : ''}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 120,
        background: 'rgba(12, 15, 14, 0.52)',
        backdropFilter: 'blur(3px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`st-modal-panel ${closing ? 'is-closing' : ''}`}
        style={{
          width: 'min(640px, 100%)',
          maxHeight: '90dvh',
          overflowY: 'auto',
          background: '#FFFFFF',
          borderRadius: 28,
          padding: 28,
          boxShadow: '0 24px 60px rgba(12, 15, 14, 0.22)'
        }}
      >
        <div style={rowStyle}>
          <h2 style={{ margin: 0, fontSize: 22, fontWeight: 600, color: '#0C0F0E' }}>{title}</h2>
          <button
            type="button"
            aria-label="إغلاق"
            onClick={onClose}
            style={{
              width: 44,
              height: 44,
              borderRadius: 14,
              border: 0,
              background: '#EEF2F1',
              color: '#0C0F0E',
              fontSize: 22,
              lineHeight: 1,
              cursor: 'pointer'
            }}
          >
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function ToggleSwitch({
  checked,
  label,
  disabled,
  onChange
}: {
  checked: boolean;
  label: string;
  disabled?: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      style={{
        width: 52,
        height: 30,
        flex: 'none',
        borderRadius: 99,
        border: 0,
        background: checked ? '#1E6B55' : '#C8D3CF',
        padding: '0 4px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: checked ? 'flex-end' : 'flex-start',
        cursor: disabled ? 'wait' : 'pointer',
        transition: 'background-color 140ms ease'
      }}
    >
      <span
        style={{
          width: 22,
          height: 22,
          borderRadius: 99,
          background: '#FFFFFF',
          boxShadow: '0 1px 3px rgba(0,0,0,0.18)'
        }}
      />
    </button>
  );
}

export function SettingsPage() {
  const me = useOutletContext<CurrentMerchantDto>();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab = searchParams.get('tab');
  const [tab, setTab] = useState<SettingsTab>(
    initialTab === 'account' ? 'account' : initialTab === 'payments' || initialTab === 'system' ? 'system' : 'store'
  );
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [renderedModal, setRenderedModal] = useState<ActiveModal>(null);

  useEffect(() => {
    if (activeModal) {
      setRenderedModal(activeModal);
      return;
    }
    const timer = window.setTimeout(() => setRenderedModal(null), 240);
    return () => window.clearTimeout(timer);
  }, [activeModal]);

  const modalClosing = !activeModal && Boolean(renderedModal);

  useEffect(() => {
    const t = searchParams.get('tab');
    if (t === 'account') setTab('account');
    else if (t === 'payments' || t === 'system') setTab('system');
    else if (t === 'store') setTab('store');
  }, [searchParams]);

  const selectTab = (next: SettingsTab) => {
    setTab(next);
    setActiveModal(null);
    setSearchParams(next === 'store' ? {} : { tab: next === 'system' ? 'payments' : next }, { replace: true });
  };

  // Queries
  const { data: store, isLoading: storeLoading } = useQuery({
    queryKey: ['store'],
    queryFn: () => api.getStore()
  });
  const { data: paymentSettings, isLoading: paymentLoading } = useQuery({
    queryKey: ['payment-settings'],
    queryFn: () => api.getPaymentSettings(),
    enabled: Boolean(me.store)
  });

  // Store state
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
  const [privacyPolicy, setPrivacyPolicy] = useState('نحافظ على خصوصية بياناتك.');
  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [coverUploading, setCoverUploading] = useState(false);
  const [storeMsg, setStoreMsg] = useState<string | null>(null);
  const [storeErr, setStoreErr] = useState<string | null>(null);

  // Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwdError, setPwdError] = useState<string | null>(null);
  const [pwdSuccess, setPwdSuccess] = useState<string | null>(null);

  // Payments state
  const [paymobCardEnabled, setPaymobCardEnabled] = useState(true);
  const [useFakeGateway, setUseFakeGateway] = useState(true);
  const [publicKey, setPublicKey] = useState('');
  const [secretKey, setSecretKey] = useState('');
  const [hmacSecret, setHmacSecret] = useState('');
  const [cardIntegrationId, setCardIntegrationId] = useState('');
  const [showSecretKey, setShowSecretKey] = useState(false);
  const [showHmacSecret, setShowHmacSecret] = useState(false);
  const [goodsEgp, setGoodsEgp] = useState('700');
  const [shipEgp, setShipEgp] = useState('60');
  const [copiedMsg, setCopiedMsg] = useState('');
  const [payMsg, setPayMsg] = useState<string | null>(null);
  const [payErr, setPayErr] = useState<string | null>(null);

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
    setCoverUrl(store.coverUrl ?? null);
  }, [store]);

  useEffect(() => {
    if (!paymentSettings) return;
    setPaymobCardEnabled(paymentSettings.paymobCardEnabled);
    setUseFakeGateway(paymentSettings.useFakeGateway);
    setPublicKey(paymentSettings.publicKey ?? '');
    setCardIntegrationId(paymentSettings.cardIntegrationId ?? '');
  }, [paymentSettings]);

  const storeMutation = useMutation({
    mutationFn: (override?: { coverUrl?: string | null }) =>
      api.upsertStore({
        name,
        slug,
        category,
        tagline,
        description,
        logoUrl: store?.logoUrl ?? null,
        coverUrl: override && 'coverUrl' in override ? (override.coverUrl ?? null) : coverUrl,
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
      setStoreMsg('تم حفظ التغييرات بنجاح.');
      setStoreErr(null);
      setActiveModal(null);
    },
    onError: (err) => {
      setStoreErr(err instanceof ApiError ? err.message : 'تعذر حفظ بيانات المتجر.');
      setStoreMsg(null);
    }
  });

  const handleCoverUpload = async (file: File | undefined, saveImmediately: boolean) => {
    if (!file) return;
    setCoverUploading(true);
    setStoreErr(null);
    setStoreMsg(null);
    try {
      const uploaded = await api.uploadImage(file);
      setCoverUrl(uploaded.url);
      if (saveImmediately && store) {
        storeMutation.mutate({ coverUrl: uploaded.url });
      }
    } catch (err) {
      setStoreErr(err instanceof ApiError ? err.message : 'تعذر رفع صورة المتجر.');
    } finally {
      setCoverUploading(false);
    }
  };

  const handleRemoveCover = (saveImmediately: boolean) => {
    setCoverUrl(null);
    setStoreErr(null);
    setStoreMsg(null);
    if (saveImmediately && store) {
      storeMutation.mutate({ coverUrl: null });
    }
  };

  const changePwdMutation = useMutation({
    mutationFn: () => api.changePassword({ currentPassword, newPassword }),
    onSuccess: () => {
      setPwdSuccess('تم تحديث كلمة المرور بنجاح.');
      setPwdError(null);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setActiveModal(null);
    },
    onError: (err) => {
      setPwdError(err instanceof ApiError ? err.message : 'تعذر تغيير كلمة المرور. تأكد من كلمة المرور الحالية.');
      setPwdSuccess(null);
    }
  });

  const paymentMutation = useMutation({
    mutationFn: (override?: { paymobCardEnabled?: boolean; useFakeGateway?: boolean }) =>
      api.updatePaymentSettings({
        paymobCardEnabled: override?.paymobCardEnabled ?? paymobCardEnabled,
        useFakeGateway: override?.useFakeGateway ?? useFakeGateway,
        publicKey: publicKey || null,
        secretKey: secretKey || null,
        hmacSecret: hmacSecret || null,
        cardIntegrationId: cardIntegrationId || null
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['payment-settings'] });
      setSecretKey('');
      setHmacSecret('');
      setPayMsg('تم حفظ إعدادات الدفع بنجاح.');
      setPayErr(null);
      setActiveModal((cur) => (cur === 'paymob' ? null : cur));
    },
    onError: (err) => {
      setPayErr(err instanceof ApiError ? err.message : 'تعذر حفظ إعدادات الدفع.');
      setPayMsg(null);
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

  const handleCopyWebhook = () => {
    if (!paymentSettings) return;
    if (!navigator.clipboard) {
      setCopiedMsg('حدد الرابط وانسخه يدويًا');
      return;
    }
    navigator.clipboard.writeText(paymentSettings.webhookUrl).then(
      () => {
        setCopiedMsg('تم نسخ الرابط');
        window.setTimeout(() => setCopiedMsg(''), 2500);
      },
      () => setCopiedMsg('حدد الرابط وانسخه يدويًا')
    );
  };

  const filledKeys = paymentSettings
    ? [
        publicKey.trim().length > 0,
        secretKey.trim().length > 0 || paymentSettings.hasSecretKey,
        hmacSecret.trim().length > 0 || paymentSettings.hasHmacSecret,
        cardIntegrationId.trim().length > 0
      ].filter(Boolean).length
    : 0;

  const orderTotal = (Number(goodsEgp) || 0) + (Number(shipEgp) || 0);
  const commissionFee = (orderTotal / 100).toFixed(2);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, width: '100%', minWidth: 0 }}>
      {/* Header */}
      <header style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <h1 style={{ margin: 0, fontSize: 30, fontWeight: 600 }}>الإعدادات</h1>
          <p style={{ margin: 0, fontSize: 14, color: '#56605D' }}>
            بيانات المتجر، الحساب والأمان، وربط الدفع والنظام في مكان واحد.
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {store && (
            <a
              href={`${STOREFRONT_BASE_URL}/store/${store.slug}`}
              target="_blank"
              rel="noreferrer"
              style={{
                minHeight: 44,
                padding: '0 22px',
                borderRadius: 99,
                background: '#7DE3B9',
                color: '#0C0F0E',
                fontSize: 14,
                fontWeight: 600,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                textDecoration: 'none'
              }}
            >
              فتح متجرك الحي ↗
            </a>
          )}
        </div>
      </header>

      {/* Section Tabs */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
        {[
          ['store', 'بيانات المتجر'],
          ['account', 'الحساب والأمان'],
          ['system', 'الدفع والشحن']
        ].map(([key, label]) => {
          const active = tab === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => selectTab(key as SettingsTab)}
              style={{
                minHeight: 44,
                padding: '0 22px',
                borderRadius: 99,
                border: `1px solid ${active ? '#0C0F0E' : '#C9D3D0'}`,
                background: active ? '#0C0F0E' : '#FFFFFF',
                color: active ? '#FFFFFF' : '#0C0F0E',
                fontFamily: 'inherit',
                fontSize: 14,
                fontWeight: 500,
                cursor: 'pointer',
                transition: 'background-color 380ms ease, color 380ms ease, border-color 380ms ease'
              }}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: Store & Shipping (Summary Cards + Edit Modals) */}
      {tab === 'store' && (
        <div key="store" className="st-tab-transition">
          {storeLoading ? (
            <div style={{ color: '#56605D', padding: 16 }}>جاري تحميل بيانات المتجر...</div>
          ) : (
            <>
            {storeMsg && <div className="st-alert st-alert-success">{storeMsg}</div>}
            {storeErr && !activeModal && <div className="st-alert st-alert-danger" role="alert">{storeErr}</div>}

            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'stretch', gap: 20 }}>
              {/* Main Summary Cards */}
              <div style={{ flex: '999 1 560px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 16 }}>
                {/* Card 1: Store Identity */}
                <section style={{ ...cardStyle, flex: 1, padding: '24px 28px', display: 'flex', flexDirection: 'column', gap: 18 }}>
                  <div style={rowStyle}>
                    <h2 style={{ margin: 0, fontSize: 19, fontWeight: 600 }}>هوية المتجر</h2>
                    <button
                      type="button"
                      onClick={() => {
                        setStoreErr(null);
                        setStoreMsg(null);
                        setActiveModal('identity');
                      }}
                      style={{
                        minHeight: 44,
                        padding: '0 24px',
                        borderRadius: 99,
                        border: 0,
                        background: '#E2F6ED',
                        color: '#0C0F0E',
                        fontFamily: 'inherit',
                        fontSize: 14,
                        fontWeight: 600,
                        cursor: 'pointer'
                      }}
                    >
                      تعديل
                    </button>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 12 }}>
                    <div className="st-settings-field-tile" onClick={() => { setStoreErr(null); setStoreMsg(null); setActiveModal('identity'); }}>
                      <div style={{ fontSize: 13.5, color: '#0B6B4F' }}>اسم المتجر</div>
                      <div style={{ marginTop: 6, fontSize: 15.5, fontWeight: 500 }}>{name || '—'}</div>
                    </div>
                    <div className="st-settings-field-tile" onClick={() => { setStoreErr(null); setStoreMsg(null); setActiveModal('identity'); }}>
                      <div style={{ fontSize: 13.5, color: '#0B6B4F' }}>رابط المتجر</div>
                      <div dir="ltr" style={{ marginTop: 6, fontSize: 15.5, fontWeight: 500, textAlign: 'right' }}>{slug || '—'}</div>
                    </div>
                    <div className="st-settings-field-tile" onClick={() => { setStoreErr(null); setStoreMsg(null); setActiveModal('identity'); }}>
                      <div style={{ fontSize: 13.5, color: '#0B6B4F' }}>نوع النشاط</div>
                      <div style={{ marginTop: 6, fontSize: 15.5, fontWeight: 500 }}>{category || '—'}</div>
                    </div>
                    <div className="st-settings-field-tile" onClick={() => { setStoreErr(null); setStoreMsg(null); setActiveModal('identity'); }}>
                      <div style={{ fontSize: 13.5, color: '#0B6B4F' }}>الشعار النصي</div>
                      <div style={{ marginTop: 6, fontSize: 15.5, fontWeight: 500 }}>{tagline || '—'}</div>
                    </div>
                    <div className="st-settings-field-tile" style={{ gridColumn: '1 / -1' }} onClick={() => { setStoreErr(null); setStoreMsg(null); setActiveModal('identity'); }}>
                      <div style={{ fontSize: 13.5, color: '#0B6B4F' }}>وصف المتجر</div>
                      <div style={{ marginTop: 6, fontSize: 15, lineHeight: 1.65 }}>{description || '—'}</div>
                    </div>
                  </div>
                </section>

                {/* Card 2: Contact & Address */}
                <section style={{ ...cardStyle, flex: 1, padding: '24px 28px', display: 'flex', flexDirection: 'column', gap: 18 }}>
                  <div style={rowStyle}>
                    <h2 style={{ margin: 0, fontSize: 19, fontWeight: 600 }}>التواصل والعنوان</h2>
                    <button
                      type="button"
                      onClick={() => {
                        setStoreErr(null);
                        setStoreMsg(null);
                        setActiveModal('contact');
                      }}
                      style={{
                        minHeight: 44,
                        padding: '0 24px',
                        borderRadius: 99,
                        border: 0,
                        background: '#E2F6ED',
                        color: '#0C0F0E',
                        fontFamily: 'inherit',
                        fontSize: 14,
                        fontWeight: 600,
                        cursor: 'pointer'
                      }}
                    >
                      تعديل
                    </button>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 12 }}>
                    <div className="st-settings-field-tile" onClick={() => { setStoreErr(null); setStoreMsg(null); setActiveModal('contact'); }}>
                      <div style={{ fontSize: 13.5, color: '#0B6B4F' }}>صاحب المتجر</div>
                      <div style={{ marginTop: 6, fontSize: 15.5, fontWeight: 500 }}>{ownerName || '—'}</div>
                    </div>
                    <div className="st-settings-field-tile" onClick={() => { setStoreErr(null); setStoreMsg(null); setActiveModal('contact'); }}>
                      <div style={{ fontSize: 13.5, color: '#0B6B4F' }}>البريد الإلكتروني</div>
                      <div dir="ltr" style={{ marginTop: 6, fontSize: 15, fontWeight: 500, textAlign: 'right', wordBreak: 'break-all' }}>{contactEmail || '—'}</div>
                    </div>
                    <div className="st-settings-field-tile" onClick={() => { setStoreErr(null); setStoreMsg(null); setActiveModal('contact'); }}>
                      <div style={{ fontSize: 13.5, color: '#0B6B4F' }}>رقم التواصل</div>
                      <div dir="ltr" style={{ marginTop: 6, fontSize: 15.5, fontWeight: 500, textAlign: 'right' }}>{contactPhone || '—'}</div>
                    </div>
                    <div className="st-settings-field-tile" onClick={() => { setStoreErr(null); setStoreMsg(null); setActiveModal('contact'); }}>
                      <div style={{ fontSize: 13.5, color: '#0B6B4F' }}>واتساب</div>
                      <div dir="ltr" style={{ marginTop: 6, fontSize: 15.5, fontWeight: 500, textAlign: 'right' }}>{whatsApp || '—'}</div>
                    </div>
                    <div className="st-settings-field-tile" style={{ gridColumn: 'span 2' }} onClick={() => { setStoreErr(null); setStoreMsg(null); setActiveModal('contact'); }}>
                      <div style={{ fontSize: 13.5, color: '#0B6B4F' }}>المحافظة</div>
                      <div style={{ marginTop: 6, fontSize: 15.5, fontWeight: 500 }}>{governorate || '—'}</div>
                    </div>
                    <div className="st-settings-field-tile" style={{ gridColumn: 'span 2' }} onClick={() => { setStoreErr(null); setStoreMsg(null); setActiveModal('contact'); }}>
                      <div style={{ fontSize: 13.5, color: '#0B6B4F' }}>عنوان الاستلام</div>
                      <div style={{ marginTop: 6, fontSize: 15.5, fontWeight: 500 }}>{pickupAddress || '—'}</div>
                    </div>
                  </div>
                </section>
              </div>

              {/* Right/Left Aside: Store Preview + Launch Checklist */}
              <aside style={{ flex: '1 1 360px', maxWidth: 420, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 14 }}>
                <section style={{ ...cardStyle, padding: 22 }}>
                  <h2 style={{ margin: 0, fontSize: 17, fontWeight: 600 }}>معاينة المتجر</h2>
                  <div
                    style={{
                      background: '#F5F7F6',
                      border: '1px solid #E3E9E6',
                      color: '#0C0F0E',
                      borderRadius: 18,
                      padding: 18,
                      textAlign: 'center',
                      marginTop: 14
                    }}
                  >
                    <strong style={{ fontSize: 22, fontWeight: 600, display: 'block' }}>{name || 'اسم متجرك'}</strong>
                    <div style={{ fontSize: 13, color: '#56605D', marginTop: 4 }}>{tagline || 'شعار متجرك المختصر'}</div>
                  </div>
                  <div
                    style={{
                      marginTop: 14,
                      borderRadius: 18,
                      overflow: 'hidden',
                      border: coverUrl ? '1px solid #D8E6DF' : '1.5px dashed #B7E4D1',
                      background: coverUrl ? '#E2EEEA' : '#F6FBF8'
                    }}
                  >
                    {coverUrl ? (
                      <img
                        src={coverUrl.startsWith('http') ? coverUrl : `${API_BASE_URL}${coverUrl}`}
                        alt={name || 'صورة واجهة المتجر'}
                        style={{
                          width: '100%',
                          height: 175,
                          objectFit: 'cover',
                          display: 'block'
                        }}
                      />
                    ) : (
                      <label
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 8,
                          height: 175,
                          padding: 18,
                          textAlign: 'center',
                          cursor: coverUploading ? 'wait' : 'pointer',
                          color: '#0B6B4F'
                        }}
                      >
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          disabled={coverUploading}
                          style={{ display: 'none' }}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            void handleCoverUpload(f, true);
                          }}
                        />
                        <span
                          style={{
                            width: 48,
                            height: 48,
                            borderRadius: 14,
                            background: '#E2F6ED',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: '#0B6B4F'
                          }}
                        >
                          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <rect x="3" y="3" width="18" height="18" rx="3" />
                            <circle cx="8.5" cy="8.5" r="1.5" />
                            <path d="M21 15l-5-5L5 21" />
                          </svg>
                        </span>
                        <span style={{ fontSize: 14, fontWeight: 600, color: '#0C0F0E' }}>
                          {coverUploading ? 'جاري رفع الصورة...' : 'إضافة صورة واجهة المتجر'}
                        </span>
                        <span style={{ fontSize: 12.5, color: '#56605D' }}>
                          اضغط لاختيار صورة تظهر في واجهة متجرك
                        </span>
                      </label>
                    )}
                  </div>

                  {coverUrl && (
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 10 }}>
                      <label
                        style={{
                          minHeight: 36,
                          padding: '0 16px',
                          borderRadius: 99,
                          background: '#E2F6ED',
                          color: '#0B6B4F',
                          fontSize: 13,
                          fontWeight: 600,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          cursor: coverUploading ? 'wait' : 'pointer'
                        }}
                      >
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          disabled={coverUploading}
                          style={{ display: 'none' }}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            void handleCoverUpload(f, true);
                          }}
                        />
                        {coverUploading ? 'جاري الرفع...' : 'تغيير صورة المتجر'}
                      </label>
                      <button
                        type="button"
                        disabled={coverUploading || storeMutation.isPending}
                        onClick={() => handleRemoveCover(true)}
                        style={{
                          minHeight: 36,
                          padding: '0 14px',
                          borderRadius: 99,
                          border: '1px solid #E3E9E6',
                          background: '#FFFFFF',
                          color: '#B42318',
                          fontFamily: 'inherit',
                          fontSize: 13,
                          fontWeight: 500,
                          cursor: 'pointer'
                        }}
                      >
                        حذف
                      </button>
                    </div>
                  )}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 14 }}>
                    <div
                      style={{
                        background: '#F5FBF8',
                        border: '1px solid #D5EAE0',
                        borderRadius: 14,
                        padding: '10px 14px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 4
                      }}
                    >
                      <span style={{ fontSize: 12, color: '#0B6B4F', fontWeight: 600 }}>رابط متجرك للعملاء</span>
                      <a
                        dir="ltr"
                        href={`${STOREFRONT_BASE_URL}/store/${slug || 'your-store'}`}
                        target="_blank"
                        rel="noreferrer"
                        style={{ color: '#0C100F', fontSize: 12.5, fontWeight: 600, textDecoration: 'none', textAlign: 'right', wordBreak: 'break-all' }}
                      >
                        {STOREFRONT_BASE_URL}/store/{slug || 'your-store'} ↗
                      </a>
                    </div>
                    <div
                      style={{
                        background: '#F5F7F6',
                        border: '1px solid #E3E9E6',
                        borderRadius: 14,
                        padding: '10px 14px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 4
                      }}
                    >
                      <span style={{ fontSize: 12, color: '#56605D', fontWeight: 600 }}>رابط لوحة التحكم الخاصة بك</span>
                      <span dir="ltr" style={{ color: '#0C100F', fontSize: 12.5, fontWeight: 600, textAlign: 'right', wordBreak: 'break-all' }}>
                        {DASHBOARD_BASE_URL}/merchant/{slug || 'your-store'}/dashboard
                      </span>
                    </div>
                  </div>
                  <div style={{ fontSize: 13, color: '#56605D', textAlign: 'center', marginTop: 10 }}>
                    الشحن الثابت: {formatEgp(Math.round(Number(shippingEgp || 0) * 100))} · {deliveryEta}
                  </div>
                </section>

                <section style={{ ...cardStyle, padding: '18px 22px' }}>
                  <h2 style={{ margin: 0, fontSize: 17, fontWeight: 600 }}>خطوات الإطلاق</h2>
                  <div style={{ ...rowStyle, marginTop: 14, fontSize: 13 }}>
                    <span>بيانات المتجر</span>
                    <span style={{ borderRadius: 99, padding: '3px 12px', background: store ? '#DCF5E9' : '#FFF1D1', color: store ? '#0B6B4F' : '#6E4C00', fontWeight: 500 }}>
                      {store ? 'مكتمل' : 'التالي'}
                    </span>
                  </div>
                  <div style={{ ...rowStyle, marginTop: 12, fontSize: 13 }}>
                    <Link to={merchantPath(me.store?.slug, 'products')} style={{ color: '#0C0F0E', textDecoration: 'none' }}>منتج واحد على الأقل</Link>
                    <Link to={merchantPath(me.store?.slug, 'products')} style={{ borderRadius: 99, padding: '3px 12px', background: '#FFF1D1', color: '#6E4C00', fontWeight: 500, textDecoration: 'none' }}>
                      المنتجات
                    </Link>
                  </div>
                  <div style={{ ...rowStyle, marginTop: 12, fontSize: 13 }}>
                    <button
                      type="button"
                      onClick={() => selectTab('system')}
                      style={{ background: 'none', border: 0, padding: 0, color: '#0C0F0E', fontFamily: 'inherit', fontSize: 13, cursor: 'pointer' }}
                    >
                      وسيلة دفع مفعّلة
                    </button>
                    <button
                      type="button"
                      onClick={() => selectTab('system')}
                      style={{ borderRadius: 99, padding: '3px 12px', border: 0, background: '#EEF2F1', color: '#0C0F0E', fontFamily: 'inherit', fontSize: 13, fontWeight: 500, cursor: 'pointer' }}
                    >
                      الدفع
                    </button>
                  </div>
                </section>
              </aside>
            </div>
          </>
          )}
        </div>
      )}

      {/* TAB 2: Account & Security */}
      {tab === 'account' && (
        <div key="account" className="st-tab-transition">
          {pwdSuccess && <div className="st-alert st-alert-success">{pwdSuccess}</div>}
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: 20 }}>
            <section style={{ ...cardStyle, flex: '999 1 560px', minWidth: 0, padding: 24 }}>
              <div style={{ ...rowStyle, marginBottom: 16, flexWrap: 'wrap' }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: 17, fontWeight: 600 }}>بيانات حساب التاجر</h2>
                  <div style={{ fontSize: 13, color: '#56605D', marginTop: 4 }}>معلومات الجلسة الحالية وحالة توثيق البريد.</div>
                </div>
                <span style={{ background: me.emailVerified ? '#E2F6ED' : '#FFF1D1', color: me.emailVerified ? '#0B6B4F' : '#6E4C00', borderRadius: 99, padding: '4px 14px', fontSize: 13, fontWeight: 500 }}>
                  {me.emailVerified ? 'بريد موثّق ✓' : 'غير موثّق'}
                </span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div className="st-settings-kv-row">
                  <span style={{ fontSize: 13.5, color: '#0B6B4F' }}>الاسم بالكامل</span>
                  <span style={{ fontWeight: 500 }}>{me.fullName}</span>
                </div>
                <div className="st-settings-kv-row">
                  <span style={{ fontSize: 13.5, color: '#0B6B4F' }}>البريد الإلكتروني</span>
                  <span dir="ltr" style={{ fontWeight: 500 }}>{me.email}</span>
                </div>
                <div className="st-settings-kv-row">
                  <span style={{ fontSize: 13.5, color: '#0B6B4F' }}>معرّف التاجر (ID)</span>
                  <span dir="ltr" style={{ fontSize: 13, color: '#56605D', wordBreak: 'break-all' }}>{me.merchantId}</span>
                </div>
                <div className="st-settings-kv-row">
                  <span style={{ fontSize: 13.5, color: '#0B6B4F' }}>الصلاحية</span>
                  <span style={{ background: '#FFFFFF', border: '1px solid #D5DEDB', borderRadius: 99, padding: '4px 14px', fontSize: 13 }}>Merchant / Store Owner</span>
                </div>
              </div>
            </section>

            <aside style={{ flex: '1 1 340px', maxWidth: 420, minWidth: 0 }}>
              <section style={{ ...cardStyle, padding: 24 }}>
                <h2 style={{ margin: 0, fontSize: 17, fontWeight: 600 }}>الأمان</h2>
                <p style={{ fontSize: 13, color: '#56605D', lineHeight: 1.8, margin: '10px 0 14px' }}>
                  الحساب محمي بقفل تلقائي بعد 5 محاولات دخول خاطئة لمدة 15 دقيقة.
                </p>
                <div
                  className="st-settings-kv-row"
                  style={{ cursor: 'pointer' }}
                  onClick={() => {
                    setPwdError(null);
                    setPwdSuccess(null);
                    setActiveModal('password');
                  }}
                >
                  <span style={{ fontSize: 13.5, color: '#0B6B4F' }}>كلمة المرور</span>
                  <span dir="ltr">••••••••</span>
                </div>
                <div style={{ marginTop: 12 }}>
                  <button
                    type="button"
                    onClick={() => {
                      setPwdError(null);
                      setPwdSuccess(null);
                      setActiveModal('password');
                    }}
                    style={{
                      minHeight: 44,
                      padding: '0 22px',
                      borderRadius: 99,
                      border: 0,
                      background: '#0C0F0E',
                      color: '#FFFFFF',
                      fontFamily: 'inherit',
                      fontSize: 14,
                      fontWeight: 500,
                      cursor: 'pointer'
                    }}
                  >
                    تغيير كلمة المرور
                  </button>
                </div>
              </section>
            </aside>
          </div>
        </div>
      )}

      {/* TAB 3: Payments, System & Demo Accounts */}
      {tab === 'system' && (
        <div key="system" className="st-tab-transition">
          <div style={{ ...rowStyle, flexWrap: 'wrap' }}>
            <div>
              <h2 style={{ margin: 0, fontSize: 22, fontWeight: 600 }}>وسائل الدفع</h2>
              <div style={{ fontSize: 13, color: '#56605D', marginTop: 4 }}>
                فعّل الدفع بالبطاقات واضبط مفاتيح Paymob Test Mode (الأسرار تُشفَّر في الخادم).
              </div>
            </div>
            <span style={{ background: '#FFF1D1', color: '#6E4C00', borderRadius: 99, padding: '5px 14px', fontSize: 13, fontWeight: 600 }}>
              وضع الاختبار
            </span>
          </div>

          {payMsg && <div className="st-alert st-alert-success">{payMsg}</div>}
          {storeMsg && <div className="st-alert st-alert-success">{storeMsg}</div>}
          {payErr && !activeModal && <div className="st-alert st-alert-danger" role="alert">{payErr}</div>}

          {!me.store ? (
            <section style={cardStyle}>
              <p style={{ margin: 0, color: '#56605D', fontSize: 14 }}>أنشئ متجرك أولًا لعرض إعدادات وسائل الدفع.</p>
            </section>
          ) : paymentLoading || !paymentSettings ? (
            <div style={{ color: '#56605D', padding: 16 }}>جاري تحميل إعدادات الدفع...</div>
          ) : (
            <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: 20 }}>
              {/* Main Payments & Demo Accounts Column */}
              <div style={{ flex: '999 1 560px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 14 }}>
                {/* Card 1: Credit/Debit Cards Toggle */}
                <section
                  style={{
                    ...cardStyle,
                    border: `2px solid ${paymobCardEnabled ? '#7DE3B9' : '#E3E9E6'}`,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 12
                  }}
                >
                  <div>
                    <h2 style={{ margin: 0, fontSize: 17, fontWeight: 600 }}>بطاقات الائتمان والخصم</h2>
                    <div style={{ fontSize: 13, color: '#56605D', marginTop: 4 }}>فيزا وماستركارد عبر صفحة دفع آمنة</div>
                  </div>
                  <ToggleSwitch
                    checked={paymobCardEnabled}
                    label="بطاقات الائتمان والخصم"
                    disabled={paymentMutation.isPending}
                    onChange={(next) => {
                      setPaymobCardEnabled(next);
                      paymentMutation.mutate({ paymobCardEnabled: next });
                    }}
                  />
                </section>

                {/* Card 2: Dev FakePaymentGateway Toggle */}
                {paymentSettings.fakeGatewayAllowed && (
                  <section
                    style={{
                      ...cardStyle,
                      background: '#FCF3DC',
                      border: '2px solid transparent',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 12
                    }}
                  >
                    <div>
                      <h2 style={{ margin: 0, fontSize: 17, fontWeight: 600 }}>بوابة المحاكاة المحلية (Dev FakePaymentGateway)</h2>
                      <div style={{ fontSize: 13, color: '#6E4C00', marginTop: 4 }}>ترسل Callback موقع بـ HMAC-SHA512 (تطوير فقط)</div>
                    </div>
                    <ToggleSwitch
                      checked={useFakeGateway}
                      label="بوابة المحاكاة المحلية (Dev FakePaymentGateway)"
                      disabled={paymentMutation.isPending}
                      onChange={(next) => {
                        setUseFakeGateway(next);
                        paymentMutation.mutate({ useFakeGateway: next });
                      }}
                    />
                  </section>
                )}

                {/* Card 3: Paymob Keys Trigger */}
                <section style={cardStyle}>
                  <div style={rowStyle}>
                    <div>
                      <h2 style={{ margin: 0, fontSize: 17, fontWeight: 600 }}>مفاتيح Paymob</h2>
                      <div style={{ fontSize: 13, color: '#56605D', marginTop: 4 }}>{filledKeys} من 4 حقول مكتوبة</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setPayErr(null);
                        setPayMsg(null);
                        setActiveModal('paymob');
                      }}
                      style={{
                        minHeight: 44,
                        padding: '0 22px',
                        borderRadius: 99,
                        border: 0,
                        background: '#0C0F0E',
                        color: '#FFFFFF',
                        fontFamily: 'inherit',
                        fontSize: 14,
                        fontWeight: 500,
                        cursor: 'pointer'
                      }}
                    >
                      ضبط المفاتيح
                    </button>
                  </div>
                </section>

                {/* Card 4: Shipping & Policies */}
                <section style={{ ...cardStyle, padding: '24px 28px', display: 'flex', flexDirection: 'column', gap: 16 }}>
                  <div style={rowStyle}>
                    <h2 style={{ margin: 0, fontSize: 19, fontWeight: 600 }}>الشحن والسياسات</h2>
                    <button
                      type="button"
                      onClick={() => {
                        setStoreErr(null);
                        setStoreMsg(null);
                        setActiveModal('shipping');
                      }}
                      style={{
                        minHeight: 44,
                        padding: '0 24px',
                        borderRadius: 99,
                        border: 0,
                        background: '#E2F6ED',
                        color: '#0C0F0E',
                        fontFamily: 'inherit',
                        fontSize: 14,
                        fontWeight: 600,
                        cursor: 'pointer'
                      }}
                    >
                      تعديل
                    </button>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 12 }}>
                    <div className="st-settings-field-tile" onClick={() => { setStoreErr(null); setStoreMsg(null); setActiveModal('shipping'); }}>
                      <div style={{ fontSize: 13.5, color: '#0B6B4F' }}>العملة</div>
                      <div style={{ marginTop: 6, fontSize: 15.5, fontWeight: 500 }}>الجنيه المصري</div>
                    </div>
                    <div className="st-settings-field-tile" onClick={() => { setStoreErr(null); setStoreMsg(null); setActiveModal('shipping'); }}>
                      <div style={{ fontSize: 13.5, color: '#0B6B4F' }}>سعر الشحن</div>
                      <div style={{ marginTop: 6, fontSize: 15.5, fontWeight: 600, color: '#0B6B4F' }}>
                        {formatEgp(Math.round(Number(shippingEgp || 0) * 100))}
                      </div>
                    </div>
                    <div className="st-settings-field-tile" onClick={() => { setStoreErr(null); setStoreMsg(null); setActiveModal('shipping'); }}>
                      <div style={{ fontSize: 13.5, color: '#0B6B4F' }}>مدة التوصيل</div>
                      <div style={{ marginTop: 6, fontSize: 15.5, fontWeight: 500 }}>{deliveryEta || '—'}</div>
                    </div>
                    <div className="st-settings-field-tile" onClick={() => { setStoreErr(null); setStoreMsg(null); setActiveModal('shipping'); }}>
                      <div style={{ fontSize: 13.5, color: '#0B6B4F' }}>الاسترجاع</div>
                      <div style={{ marginTop: 6, fontSize: 15, fontWeight: 500 }}>{returnPolicy || '—'}</div>
                    </div>
                    <div className="st-settings-field-tile" style={{ gridColumn: '1 / -1' }} onClick={() => { setStoreErr(null); setStoreMsg(null); setActiveModal('shipping'); }}>
                      <div style={{ fontSize: 13.5, color: '#0B6B4F' }}>سياسة الخصوصية</div>
                      <div style={{ marginTop: 6, fontSize: 15, lineHeight: 1.65 }}>{privacyPolicy || '—'}</div>
                    </div>
                  </div>
                </section>
              </div>

              {/* Aside Column: Calculator, Coming Soon, Platform */}
              <aside style={{ flex: '1 1 320px', maxWidth: 380, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 14 }}>
                {/* Commission Calculator */}
                <section style={cardStyle}>
                  <h2 style={{ margin: 0, fontSize: 17, fontWeight: 600 }}>حاسبة العمولة (1%)</h2>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 12, marginBottom: 10 }}>
                    <label style={labelStyle}>
                      المنتجات (ج.م)
                      <input
                        dir="ltr"
                        type="number"
                        min="0"
                        value={goodsEgp}
                        onChange={(e) => setGoodsEgp(e.target.value)}
                        style={inputStyle}
                      />
                    </label>
                    <label style={labelStyle}>
                      الشحن (ج.م)
                      <input
                        dir="ltr"
                        type="number"
                        min="0"
                        value={shipEgp}
                        onChange={(e) => setShipEgp(e.target.value)}
                        style={inputStyle}
                      />
                    </label>
                  </div>
                  <div style={kvRowStyle}>
                    <span style={{ fontSize: 13, color: '#56605D' }}>قيمة الطلب</span>
                    <span style={{ fontWeight: 500 }}>{orderTotal} ج.م</span>
                  </div>
                  <div style={kvRowStyle}>
                    <span style={{ fontSize: 13, color: '#56605D' }}>عمولة المنصة</span>
                    <strong style={{ fontSize: 26, fontWeight: 600, color: '#1E6B55' }}>{commissionFee} ج.م</strong>
                  </div>
                </section>
              </aside>
            </div>
          )}
        </div>
      )}

      {/* MODAL 1: Edit Store Identity */}
      {renderedModal === 'identity' && (
        <SettingsModal title="تعديل هوية المتجر" closing={modalClosing} onClose={() => setActiveModal(null)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              storeMutation.mutate();
            }}
          >
            {storeErr && <div className="st-alert st-alert-danger" role="alert" style={{ marginTop: 14 }}>{storeErr}</div>}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16, margin: '20px 0 24px' }}>
              <label style={labelStyle}>
                اسم المتجر
                <input style={inputStyle} value={name} onChange={(e) => setName(e.target.value)} required placeholder="بيت القطن" />
              </label>
              <label style={labelStyle}>
                رابط المتجر (Slug)
                <input dir="ltr" style={inputStyle} value={slug} onChange={(e) => setSlug(e.target.value)} required placeholder="bayt-elqotn" />
              </label>
              <div style={labelStyle}>
                <span>نوع النشاط</span>
                <CustomSelect
                  value={category}
                  onChange={setCategory}
                  options={CATEGORIES}
                  triggerStyle={{ minHeight: 48 }}
                />
              </div>
              <label style={labelStyle}>
                الشعار النصي
                <input style={inputStyle} value={tagline} onChange={(e) => setTagline(e.target.value)} placeholder="قطن مصري لكل يوم" />
              </label>
              <label style={{ ...labelStyle, gridColumn: '1 / -1' }}>
                وصف المتجر
                <textarea rows={3} style={{ ...inputStyle, resize: 'none' }} value={description} onChange={(e) => setDescription(e.target.value)} />
              </label>
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                style={{ minHeight: 44, padding: '0 22px', borderRadius: 99, border: '1px solid #D5DEDB', background: '#FFFFFF', color: '#0C0F0E', fontFamily: 'inherit', fontSize: 14, cursor: 'pointer' }}
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={storeMutation.isPending}
                style={{ minHeight: 44, padding: '0 22px', borderRadius: 99, border: 0, background: '#0C0F0E', color: '#FFFFFF', fontFamily: 'inherit', fontSize: 14, fontWeight: 500, cursor: 'pointer' }}
              >
                {storeMutation.isPending ? 'جاري الحفظ...' : 'حفظ التغييرات'}
              </button>
            </div>
          </form>
        </SettingsModal>
      )}

      {/* MODAL 2: Edit Contact & Address */}
      {renderedModal === 'contact' && (
        <SettingsModal title="تعديل بيانات التواصل" closing={modalClosing} onClose={() => setActiveModal(null)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              storeMutation.mutate();
            }}
          >
            {storeErr && <div className="st-alert st-alert-danger" role="alert" style={{ marginTop: 14 }}>{storeErr}</div>}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16, margin: '20px 0 24px' }}>
              <label style={labelStyle}>
                اسم صاحب المتجر
                <input style={inputStyle} value={ownerName} onChange={(e) => setOwnerName(e.target.value)} required />
              </label>
              <label style={labelStyle}>
                البريد الإلكتروني
                <input dir="ltr" type="email" style={inputStyle} value={contactEmail} onChange={(e) => setContactEmail(e.target.value)} required />
              </label>
              <label style={labelStyle}>
                رقم التواصل
                <input dir="ltr" style={inputStyle} value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} required />
              </label>
              <label style={labelStyle}>
                واتساب
                <input dir="ltr" style={inputStyle} value={whatsApp} onChange={(e) => setWhatsApp(e.target.value)} />
              </label>
              <div style={labelStyle}>
                <span>المحافظة</span>
                <CustomSelect
                  value={governorate}
                  onChange={setGovernorate}
                  options={GOVERNORATES}
                  triggerStyle={{ minHeight: 48 }}
                />
              </div>
              <label style={labelStyle}>
                عنوان الاستلام
                <input style={inputStyle} value={pickupAddress} onChange={(e) => setPickupAddress(e.target.value)} placeholder="المعادي، القاهرة" />
              </label>
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                style={{ minHeight: 44, padding: '0 22px', borderRadius: 99, border: '1px solid #D5DEDB', background: '#FFFFFF', color: '#0C0F0E', fontFamily: 'inherit', fontSize: 14, cursor: 'pointer' }}
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={storeMutation.isPending}
                style={{ minHeight: 44, padding: '0 22px', borderRadius: 99, border: 0, background: '#0C0F0E', color: '#FFFFFF', fontFamily: 'inherit', fontSize: 14, fontWeight: 500, cursor: 'pointer' }}
              >
                {storeMutation.isPending ? 'جاري الحفظ...' : 'حفظ التغييرات'}
              </button>
            </div>
          </form>
        </SettingsModal>
      )}

      {/* MODAL 3: Edit Shipping & Policies */}
      {renderedModal === 'shipping' && (
        <SettingsModal title="تعديل الشحن والسياسات" closing={modalClosing} onClose={() => setActiveModal(null)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              storeMutation.mutate();
            }}
          >
            {storeErr && <div className="st-alert st-alert-danger" role="alert" style={{ marginTop: 14 }}>{storeErr}</div>}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16, margin: '20px 0 24px' }}>
              <label style={{ ...labelStyle, gridColumn: '1 / -1' }}>
                العملة
                <input style={{ ...inputStyle, color: '#56605D' }} value="الجنيه المصري (EGP)" disabled />
              </label>
              <label style={labelStyle}>
                سعر الشحن الثابت (ج.م)
                <input dir="ltr" type="number" min="0" step="1" style={inputStyle} value={shippingEgp} onChange={(e) => setShippingEgp(e.target.value)} required />
              </label>
              <label style={labelStyle}>
                مدة التوصيل
                <input style={inputStyle} value={deliveryEta} onChange={(e) => setDeliveryEta(e.target.value)} />
              </label>
              <label style={{ ...labelStyle, gridColumn: '1 / -1' }}>
                سياسة الاستبدال والاسترجاع
                <textarea rows={2} style={{ ...inputStyle, resize: 'none' }} value={returnPolicy} onChange={(e) => setReturnPolicy(e.target.value)} />
              </label>
              <label style={{ ...labelStyle, gridColumn: '1 / -1' }}>
                سياسة الخصوصية
                <textarea rows={2} style={{ ...inputStyle, resize: 'none' }} value={privacyPolicy} onChange={(e) => setPrivacyPolicy(e.target.value)} />
              </label>
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                style={{ minHeight: 44, padding: '0 22px', borderRadius: 99, border: '1px solid #D5DEDB', background: '#FFFFFF', color: '#0C0F0E', fontFamily: 'inherit', fontSize: 14, cursor: 'pointer' }}
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={storeMutation.isPending}
                style={{ minHeight: 44, padding: '0 22px', borderRadius: 99, border: 0, background: '#0C0F0E', color: '#FFFFFF', fontFamily: 'inherit', fontSize: 14, fontWeight: 500, cursor: 'pointer' }}
              >
                {storeMutation.isPending ? 'جاري الحفظ...' : 'حفظ التغييرات'}
              </button>
            </div>
          </form>
        </SettingsModal>
      )}

      {/* MODAL 4: Change Password */}
      {renderedModal === 'password' && (
        <SettingsModal title="تغيير كلمة المرور" closing={modalClosing} onClose={() => setActiveModal(null)}>
          <form onSubmit={handlePasswordSubmit}>
            {pwdError && <div className="st-alert st-alert-danger" role="alert" style={{ marginTop: 14 }}>{pwdError}</div>}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14, margin: '20px 0 24px' }}>
              <label style={labelStyle}>
                كلمة المرور الحالية
                <input dir="ltr" type="password" style={inputStyle} value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required />
              </label>
              <label style={labelStyle}>
                كلمة المرور الجديدة (8 أحرف على الأقل)
                <input dir="ltr" type="password" style={inputStyle} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required minLength={8} />
              </label>
              <label style={labelStyle}>
                تأكيد كلمة المرور الجديدة
                <input dir="ltr" type="password" style={inputStyle} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required minLength={8} />
              </label>
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                style={{ minHeight: 44, padding: '0 22px', borderRadius: 99, border: '1px solid #D5DEDB', background: '#FFFFFF', color: '#0C0F0E', fontFamily: 'inherit', fontSize: 14, cursor: 'pointer' }}
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={changePwdMutation.isPending}
                style={{ minHeight: 44, padding: '0 22px', borderRadius: 99, border: 0, background: '#0C0F0E', color: '#FFFFFF', fontFamily: 'inherit', fontSize: 14, fontWeight: 500, cursor: 'pointer' }}
              >
                {changePwdMutation.isPending ? 'جاري التحديث...' : 'تحديث كلمة المرور'}
              </button>
            </div>
          </form>
        </SettingsModal>
      )}

      {/* MODAL 5: Paymob Keys */}
      {renderedModal === 'paymob' && paymentSettings && (
        <SettingsModal title="مفاتيح Paymob" closing={modalClosing} onClose={() => setActiveModal(null)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              paymentMutation.mutate(undefined);
            }}
          >
            {payErr && <div className="st-alert st-alert-danger" role="alert" style={{ marginTop: 14 }}>{payErr}</div>}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14, margin: '20px 0 24px' }}>
              <label style={labelStyle}>
                Public Key
                <input dir="ltr" type="text" autoComplete="off" placeholder="egy_pk_test_..." style={inputStyle} value={publicKey} onChange={(e) => setPublicKey(e.target.value)} />
              </label>
              <label style={labelStyle}>
                Card Integration ID
                <input dir="ltr" type="text" inputMode="numeric" style={inputStyle} value={cardIntegrationId} onChange={(e) => setCardIntegrationId(e.target.value)} />
              </label>
              <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
                <label style={{ ...labelStyle, flex: 1 }}>
                  Secret Key {paymentSettings.hasSecretKey ? '(محفوظ ومشفّر)' : ''}
                  <input dir="ltr" type={showSecretKey ? 'text' : 'password'} autoComplete="off" placeholder="egy_sk_test_..." style={inputStyle} value={secretKey} onChange={(e) => setSecretKey(e.target.value)} />
                </label>
                <button
                  type="button"
                  onClick={() => setShowSecretKey((v) => !v)}
                  style={{ minHeight: 44, padding: '0 18px', borderRadius: 99, border: '1px solid #D5DEDB', background: '#FFFFFF', color: '#0C0F0E', fontFamily: 'inherit', fontSize: 13, cursor: 'pointer' }}
                >
                  {showSecretKey ? 'إخفاء' : 'إظهار'}
                </button>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
                <label style={{ ...labelStyle, flex: 1 }}>
                  HMAC Secret {paymentSettings.hasHmacSecret ? '(محفوظ ومشفّر)' : ''}
                  <input dir="ltr" type={showHmacSecret ? 'text' : 'password'} autoComplete="off" style={inputStyle} value={hmacSecret} onChange={(e) => setHmacSecret(e.target.value)} />
                </label>
                <button
                  type="button"
                  onClick={() => setShowHmacSecret((v) => !v)}
                  style={{ minHeight: 44, padding: '0 18px', borderRadius: 99, border: '1px solid #D5DEDB', background: '#FFFFFF', color: '#0C0F0E', fontFamily: 'inherit', fontSize: 13, cursor: 'pointer' }}
                >
                  {showHmacSecret ? 'إخفاء' : 'إظهار'}
                </button>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
                <label style={{ ...labelStyle, flex: 1 }}>
                  Webhook URL (للقراءة فقط)
                  <input dir="ltr" type="text" readOnly style={inputStyle} value={paymentSettings.webhookUrl} />
                </label>
                <button
                  type="button"
                  onClick={handleCopyWebhook}
                  style={{ minHeight: 44, padding: '0 18px', borderRadius: 99, border: 0, background: '#E2F6ED', color: '#0B6B4F', fontFamily: 'inherit', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}
                >
                  نسخ
                </button>
              </div>
              {copiedMsg && <span role="status" style={{ fontSize: 13, color: '#0B6B4F' }}>{copiedMsg}</span>}
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                style={{ minHeight: 44, padding: '0 22px', borderRadius: 99, border: '1px solid #D5DEDB', background: '#FFFFFF', color: '#0C0F0E', fontFamily: 'inherit', fontSize: 14, cursor: 'pointer' }}
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={paymentMutation.isPending}
                style={{ minHeight: 44, padding: '0 22px', borderRadius: 99, border: 0, background: '#0C0F0E', color: '#FFFFFF', fontFamily: 'inherit', fontSize: 14, fontWeight: 500, cursor: 'pointer' }}
              >
                {paymentMutation.isPending ? 'جاري الحفظ...' : 'حفظ إعدادات الدفع'}
              </button>
            </div>
          </form>
        </SettingsModal>
      )}
    </div>
  );
}
