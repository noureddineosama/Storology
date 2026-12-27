import { useState } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError, type CurrentMerchantDto } from '@storology/api-client';
import { Button, Card, Field, StatTile, StatusBadge, formatEgp, formatEgpValue } from '@storology/ui';
import { api, API_BASE_URL, STOREFRONT_BASE_URL } from '../../../shared/api';

export function SettingsPage() {
  const me = useOutletContext<CurrentMerchantDto>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: store } = useQuery({ queryKey: ['store'], queryFn: () => api.getStore() });
  const { data: paymentSettings } = useQuery({
    queryKey: ['payment-settings'],
    queryFn: () => api.getPaymentSettings(),
    enabled: Boolean(me.store)
  });
  const { data: dashboard } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => api.getDashboard(),
    enabled: Boolean(me.store)
  });
  const { data: products } = useQuery({
    queryKey: ['products-overview-summary'],
    queryFn: () => api.listProducts({ page: 1, pageSize: 1 }),
    enabled: Boolean(me.store)
  });
  const { data: wallet } = useQuery({
    queryKey: ['wallet-summary'],
    queryFn: () => api.getWallet({ page: 1, pageSize: 5 }),
    enabled: Boolean(me.store)
  });

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwdError, setPwdError] = useState<string | null>(null);
  const [pwdSuccess, setPwdSuccess] = useState<string | null>(null);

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
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
        <div>
          <h1 style={{ fontSize: 36, fontWeight: 500 }}>الإعدادات والحساب</h1>
          <p style={{ color: '#5B6964', fontSize: 17 }}>
            كل بيانات حسابك، متجرك، وسائل الدفع، والأمان في مكان واحد.
          </p>
        </div>
        {store && (
          <a
            href={`${STOREFRONT_BASE_URL}/s/${store.slug}`}
            target="_blank"
            rel="noreferrer"
            className="st-btn st-btn-mint"
          >
            فتح متجرك الحي ↗
          </a>
        )}
      </div>

      {/* Live Overview KPIs */}
      <div className="st-stat-grid">
        <StatTile
          label="إجمالي المبيعات"
          value={dashboard ? formatEgpValue(dashboard.totalPaidSalesPiasters) : '0'}
          sub="ج.م"
        />
        <StatTile
          label="الطلبات المكتملة"
          value={dashboard ? String(dashboard.completedOrdersCount) : '0'}
          sub={dashboard ? `من ${dashboard.totalOrdersCount} طلب` : 'لا توجد طلبات'}
        />
        <StatTile
          label="المنتجات المنشورة"
          value={products ? String(products.publishedCount) : '0'}
          sub={products ? `من ${products.totalProducts} منتج · ${products.totalStockUnits} قطعة` : '—'}
        />
        <StatTile
          label="رصيد المحفظة"
          value={wallet ? formatEgpValue(wallet.currentBalancePiasters) : '0'}
          sub={wallet ? `عمولة ${wallet.commissionRatePercent}% · ج.م` : 'ج.م'}
        />
      </div>

      <div className="st-two-col">
        <div className="st-two-col-main">
          {/* 1. Merchant Account Details */}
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
            <div className="st-kv"><span className="st-kv-label">نوع الصلاحية</span><StatusBadge label="تاجر ومالك متجر (Merchant)" variant="neutral" /></div>
          </Card>

          {/* 2. Change Password / Security */}
          <Card>
            <div>
              <h2 style={{ fontSize: 20 }}>الأمان وكلمة المرور</h2>
              <p style={{ color: '#5B6964', fontSize: 14 }}>الحساب محمي بقفل تلقائي بعد 5 محاولات دخول خاطئة لمدة 15 دقيقة.</p>
            </div>

            {pwdError && <div className="st-alert st-alert-danger" role="alert">{pwdError}</div>}
            {pwdSuccess && <div className="st-alert st-alert-success">{pwdSuccess}</div>}

            <form onSubmit={handlePasswordSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <Field
                label="كلمة المرور الحالية"
                type="password"
                ltr
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
              />
              <div className="st-row">
                <Field
                  label="كلمة المرور الجديدة (8 أحرف على الأقل)"
                  type="password"
                  ltr
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  minLength={8}
                />
                <Field
                  label="تأكيد كلمة المرور الجديدة"
                  type="password"
                  ltr
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  minLength={8}
                />
              </div>
              <div>
                <Button type="submit" variant="dark" disabled={changePwdMutation.isPending}>
                  {changePwdMutation.isPending ? 'جاري التحديث...' : 'تحديث كلمة المرور'}
                </Button>
              </div>
            </form>
          </Card>

          {/* 3. Full Store Information */}
          <Card>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
              <div>
                <h2 style={{ fontSize: 20 }}>بيانات المتجر والشحن والسياسات</h2>
                <p style={{ color: '#5B6964', fontSize: 14 }}>ملخص شامل لما يظهر للعملاء على واجهة المتجر.</p>
              </div>
              <Link to="/setup" className="st-btn st-btn-outline" style={{ minHeight: 42, padding: '0 20px', fontSize: 14 }}>
                تعديل بيانات المتجر
              </Link>
            </div>

            {store ? (
              <>
                <div className="st-kv"><span className="st-kv-label">اسم المتجر</span><strong>{store.name}</strong></div>
                <div className="st-kv">
                  <span className="st-kv-label">رابط المتجر</span>
                  <a href={`${STOREFRONT_BASE_URL}/s/${store.slug}`} target="_blank" rel="noreferrer" dir="ltr">
                    {STOREFRONT_BASE_URL}/s/{store.slug} ↗
                  </a>
                </div>
                <div className="st-kv"><span className="st-kv-label">النشاط</span><span>{store.category}</span></div>
                <div className="st-kv"><span className="st-kv-label">الشعار النصي</span><span>{store.tagline || '—'}</span></div>
                <div className="st-kv"><span className="st-kv-label">صاحب المتجر</span><span>{store.ownerName}</span></div>
                <div className="st-kv"><span className="st-kv-label">البريد للتواصل</span><span dir="ltr">{store.contactEmail}</span></div>
                <div className="st-kv"><span className="st-kv-label">رقم الهاتف</span><span dir="ltr">{store.contactPhone}</span></div>
                <div className="st-kv"><span className="st-kv-label">واتساب</span><span dir="ltr">{store.whatsApp || '—'}</span></div>
                <div className="st-kv"><span className="st-kv-label">المحافظة والعنوان</span><span>{store.governorate}{store.pickupAddress ? ` · ${store.pickupAddress}` : ''}</span></div>
                <div className="st-kv"><span className="st-kv-label">سعر الشحن الثابت</span><strong>{formatEgp(store.flatShippingFeePiasters)}</strong></div>
                <div className="st-kv"><span className="st-kv-label">مدة التوصيل</span><span>{store.deliveryEta}</span></div>
                <div className="st-kv"><span className="st-kv-label">سياسة الاستبدال والاسترجاع</span><span style={{ maxWidth: 420, textAlign: 'left' }}>{store.returnPolicy || '—'}</span></div>
                <div className="st-kv"><span className="st-kv-label">سياسة الخصوصية</span><span style={{ maxWidth: 420, textAlign: 'left' }}>{store.privacyPolicy || '—'}</span></div>
              </>
            ) : (
              <p style={{ color: '#5B6964' }}>لم تقم بإعداد متجرك بعد. اضغط على «تعديل بيانات المتجر» للبدء.</p>
            )}
          </Card>

          {/* 4. Payment Gateway & Webhook Summary */}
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
                  <span className="st-kv-label">المفاتيح السرية (Secret / HMAC)</span>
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
        </div>

        <aside className="st-two-col-aside">
          {/* Quick Links & System Info */}
          <Card dark>
            <div>
              <span style={{ color: '#57E3B5', fontSize: 13 }}>ملخص النظام</span>
              <h2 style={{ fontSize: 22, marginTop: 4 }}>Storology Platform</h2>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 14 }}>
              <div className="st-kv">
                <span style={{ color: '#AEBDB8' }}>الواجهة الخلفية</span>
                <span dir="ltr" style={{ color: '#57E3B5' }}>{API_BASE_URL}</span>
              </div>
              <div className="st-kv">
                <span style={{ color: '#AEBDB8' }}>واجهة المتاجر</span>
                <span dir="ltr" style={{ color: '#57E3B5' }}>{STOREFRONT_BASE_URL}</span>
              </div>
              <div className="st-kv">
                <span style={{ color: '#AEBDB8' }}>عمولة المنصة</span>
                <span>1% لكل طلب مؤكد</span>
              </div>
            </div>
            <Button variant="danger-soft" fullWidth onClick={handleLogout}>
              تسجيل الخروج من الحساب
            </Button>
          </Card>

          <Card>
            <div><h2 style={{ fontSize: 20 }}>اختصارات سريعة</h2></div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <Link to="/setup" className="st-btn st-btn-outline st-btn-full">بيانات المتجر</Link>
              <Link to="/products" className="st-btn st-btn-outline st-btn-full">المنتجات والمخزون</Link>
              <Link to="/payments" className="st-btn st-btn-outline st-btn-full">وسائل الدفع</Link>
              <Link to="/dashboard" className="st-btn st-btn-outline st-btn-full">الطلبات</Link>
              <Link to="/shipping" className="st-btn st-btn-outline st-btn-full">محاكي الشحن</Link>
              <Link to="/wallet" className="st-btn st-btn-outline st-btn-full">المحفظة والعمولات</Link>
            </div>
          </Card>

          <Card>
            <div>
              <h2 style={{ fontSize: 20 }}>الحسابات التجريبية المتاحة</h2>
              <p style={{ color: '#5B6964', fontSize: 13 }}>للتبديل بين المتاجر المعزولة واختبار العزل:</p>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 13 }}>
              <div style={{ padding: 12, borderRadius: 14, background: '#F6F7F7', border: '1px solid #E4E9E7' }}>
                <strong>متجر بيت القطن (/s/bayt-elqotn)</strong>
                <div dir="ltr" style={{ color: '#5B6964', marginTop: 2 }}>mina@baytelqotn.test / Storology123!</div>
              </div>
              <div style={{ padding: 12, borderRadius: 14, background: '#F6F7F7', border: '1px solid #E4E9E7' }}>
                <strong>متجر ديمو (/s/demo-store)</strong>
                <div dir="ltr" style={{ color: '#5B6964', marginTop: 2 }}>demo@storology.test / Storology123!</div>
              </div>
              <div style={{ padding: 12, borderRadius: 14, background: '#F6F7F7', border: '1px solid #E4E9E7' }}>
                <strong>حساب الإدارة (Admin)</strong>
                <div dir="ltr" style={{ color: '#5B6964', marginTop: 2 }}>admin@storology.test / Storology123!</div>
              </div>
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
}
