import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@storology/api-client';
import { api, merchantPath, STOREFRONT_BASE_URL } from '../../../shared/api';

const FEATURES = ['متجر حي', 'منتجات ومخزون', 'دفع آمن', 'شحن وتتبع'];

export function LoginPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const initialMode = searchParams.get('mode') === 'signup' ? 'signup' : 'login';
  const allowSwitch = searchParams.get('switch') === '1';
  const [checkingSession, setCheckingSession] = useState(!allowSwitch);
  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);
  const [step, setStep] = useState<'form' | 'otp'>('form');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState(initialMode === 'signup' ? '' : 'mina@baytelqotn.test');
  const [password, setPassword] = useState(initialMode === 'signup' ? '' : 'Storology123!');
  const [showPassword, setShowPassword] = useState(false);
  const [code, setCode] = useState('');
  const [serverCode, setServerCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Auto-bypass sign-in if the user already has an active session
  useEffect(() => {
    if (allowSwitch) {
      setCheckingSession(false);
      return;
    }
    let active = true;
    api
      .me()
      .then((me) => {
        if (!active) return;
        const roles = me.roles ?? [];
        if (roles.includes('Admin')) {
          navigate('/admin', { replace: true });
        } else if (me.store?.slug) {
          navigate(merchantPath(me.store.slug, 'dashboard'), { replace: true });
        } else {
          navigate('/onboarding', { replace: true });
        }
      })
      .catch(() => {
        if (active) setCheckingSession(false);
      });
    return () => {
      active = false;
    };
  }, [allowSwitch, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      if (mode === 'login') {
        const res = await api.login({ email, password });
        queryClient.clear();
        try {
          const me = await api.me();
          const roles = me.roles ?? [];
          if (roles.includes('Admin')) {
            navigate('/admin', { replace: true });
            return;
          }
        } catch {
          // Fall back to merchant routing
        }
        navigate(res.storeSlug ? merchantPath(res.storeSlug, 'dashboard') : res.storeId ? '/dashboard' : '/onboarding', { replace: true });
      } else {
        const reg = await api.register({ fullName, email, password });
        setServerCode(reg.verificationCode ?? null);
        setStep('otp');
        setInfo(
          reg.verificationCode
            ? 'تم استلام كود التحقق من السيرفر بنجاح. يمكنك استخدامه مباشرة أدناه.'
            : 'تم إرسال كود من 6 أرقام إلى بريدك الإلكتروني.'
        );
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'راجع البيانات: بريد صحيح وكلمة سر 8 خانات على الأقل.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await api.verifyEmail({ email, code });
      queryClient.clear();
      navigate(res.storeId ? '/dashboard' : '/onboarding', { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'الكود لازم يكون 6 أرقام صحيحة.');
    } finally {
      setBusy(false);
    }
  };

  const handleResend = async () => {
    setError(null);
    setInfo(null);
    try {
      const res = await api.resendCode(email);
      if (res?.verificationCode) {
        setServerCode(res.verificationCode);
      }
      setInfo('تم إرسال كود تحقق جديد من السيرفر.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر إعادة إرسال الكود.');
    }
  };

  const selectDemoAccount = (demoEmail: string) => {
    setEmail(demoEmail);
    setPassword('Storology123!');
    setError(null);
  };

  if (checkingSession) {
    return (
      <div
        dir="rtl"
        style={{
          minHeight: '100dvh',
          background: '#EEF2F0',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#55645E',
          fontSize: 15
        }}
      >
        جاري التحقق من الجلسة...
      </div>
    );
  }

  return (
    <div
      dir="rtl"
      className="st-login-shell"
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: 20,
        padding: 20,
        minHeight: '100dvh',
        boxSizing: 'border-box',
        background: '#EEF2F0',
        color: '#0C100F'
      }}
    >
      {/* Hero Showcase Panel (Light Emerald Theme + Custom 3D Illustration) */}
      <section
        className="st-page-transition st-login-hero"
        style={{
          flex: '1.08 1 460px',
          minWidth: 0,
          background: 'linear-gradient(155deg, #F9FCFA 0%, #E7F5EE 100%)',
          border: '1px solid #D6EAE0',
          borderRadius: 32,
          padding: '32px 40px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          gap: 24,
          position: 'relative',
          overflow: 'hidden',
          boxShadow: '0 20px 50px -36px rgba(11, 107, 79, 0.25)'
        }}
      >
        {/* Top Row: Brand Logo + Commission Pill */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <a
            href={STOREFRONT_BASE_URL}
            dir="ltr"
            style={{
              color: '#0C100F',
              fontFamily: 'var(--font-heading)',
              fontWeight: 700,
              fontSize: 28,
              textDecoration: 'none',
              letterSpacing: '-0.02em'
            }}
          >
            Storology<span style={{ color: '#0B6B4F' }}>.</span>
          </a>

          <span
            style={{
              background: '#DEF5EA',
              border: '1px solid #B7E4D1',
              borderRadius: 99,
              padding: '6px 16px',
              fontSize: 13,
              fontWeight: 600,
              color: '#0B6B4F'
            }}
          >
            بدون اشتراك شهري · عمولة 1% فقط
          </span>
        </div>

        {/* Centerpiece Generated Artwork */}
        <div
          style={{
            flex: '1 1 auto',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '4px 0'
          }}
        >
          <div
            className="st-login-artwork"
            style={{
              width: 'min(520px, 100%)',
              height: 'min(480px, 54dvh)',
              borderRadius: 36,
              overflow: 'hidden',
              border: '1px solid #D4E8DE',
              boxShadow: '0 24px 52px -26px rgba(11, 107, 79, 0.24)'
            }}
          >
            <img
              src="/login-hero.jpg"
              alt="منصة Storology لإدارة المتاجر والمبيعات والشحن"
              style={{
                width: '100%',
                height: '100%',
                display: 'block',
                objectFit: 'cover',
                objectPosition: 'center 54%'
              }}
            />
          </div>
        </div>

        {/* Bottom Editorial Copy + Feature Chips */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h2 style={{ margin: 0, fontSize: 38, fontWeight: 600, lineHeight: 1.28, color: '#0C100F' }}>
            متجرك يبدأ <span style={{ color: '#0B6B4F' }}>من هنا.</span>
          </h2>
          <p style={{ margin: 0, color: '#55645E', fontSize: 15.5, lineHeight: 1.7, maxWidth: 480 }}>
            أنشئ متجرك، أضف منتجاتك ومخزونك، استقبل الدفع بأمان، وتابع الشحنات من لوحة واحدة.
          </p>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
            {FEATURES.map((feat) => (
              <span
                key={feat}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 7,
                  background: '#FFFFFF',
                  border: '1px solid #D8EAE1',
                  borderRadius: 99,
                  padding: '6px 14px',
                  fontSize: 13,
                  fontWeight: 500,
                  color: '#0C100F'
                }}
              >
                <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#0B6B4F' }} />
                {feat}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Auth Form Column */}
      <main
        className="st-page-transition st-login-main"
        style={{
          flex: '1 1 420px',
          minWidth: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '16px 8px'
        }}
      >
        <div
          className="st-login-card"
          style={{
            width: '100%',
            maxWidth: 468,
            background: '#FFFFFF',
            border: '1px solid #E3E9E6',
            borderRadius: 30,
            padding: '34px 36px',
            boxShadow: '0 22px 48px -32px rgba(11, 107, 79, 0.2)'
          }}
        >
          {step === 'form' ? (
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <h1 style={{ margin: 0, fontSize: 28, fontWeight: 600, color: '#0C100F' }}>
                  {mode === 'signup' ? 'إنشاء حساب تاجر' : 'تسجيل الدخول'}
                </h1>
                <p style={{ margin: 0, color: '#55645E', fontSize: 14 }}>
                  {mode === 'signup'
                    ? 'ابدأ متجرك في دقيقتين بدون أي التزام شهري.'
                    : 'أهلًا بعودتك إلى لوحة تحكم متجرك.'}
                </p>
              </div>

              {/* Smooth Light-Theme Segmented Toggle */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: 6,
                  padding: 5,
                  background: '#F4F7F5',
                  borderRadius: 99,
                  border: '1px solid #E3E9E6'
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError(null);
                  }}
                  style={{
                    minHeight: 42,
                    borderRadius: 99,
                    border: `1px solid ${mode === 'login' ? '#B4E2CE' : 'transparent'}`,
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                    fontWeight: mode === 'login' ? 600 : 500,
                    fontSize: 14,
                    background: mode === 'login' ? '#DEF5EA' : 'transparent',
                    color: mode === 'login' ? '#0B5C42' : '#55645E',
                    transition: 'background-color 320ms ease, color 320ms ease, border-color 320ms ease'
                  }}
                >
                  دخول
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    setEmail('');
                    setPassword('');
                    setError(null);
                  }}
                  style={{
                    minHeight: 42,
                    borderRadius: 99,
                    border: `1px solid ${mode === 'signup' ? '#B4E2CE' : 'transparent'}`,
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                    fontWeight: mode === 'signup' ? 600 : 500,
                    fontSize: 14,
                    background: mode === 'signup' ? '#DEF5EA' : 'transparent',
                    color: mode === 'signup' ? '#0B5C42' : '#55645E',
                    transition: 'background-color 320ms ease, color 320ms ease, border-color 320ms ease'
                  }}
                >
                  حساب جديد
                </button>
              </div>

              {/* Animated Fields */}
              <div key={mode} className="st-list-transition" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {mode === 'signup' && (
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 600, color: '#0C100F' }}>
                    اسمك الكامل
                    <input
                      className="st-login-input"
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      required
                      placeholder="مثال: مينا عازر"
                    />
                  </label>
                )}

                <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 600, color: '#0C100F' }}>
                  البريد الإلكتروني
                  <input
                    className="st-login-input"
                    type="email"
                    dir="ltr"
                    style={{ textAlign: 'right' }}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    placeholder="name@store.com"
                  />
                </label>

                <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 600, color: '#0C100F' }}>
                  كلمة السر (8 خانات على الأقل)
                  <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                    <input
                      className="st-login-input"
                      type={showPassword ? 'text' : 'password'}
                      dir="ltr"
                      style={{ textAlign: 'right', paddingLeft: 72 }}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      minLength={8}
                      placeholder="••••••••"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      style={{
                        position: 'absolute',
                        left: 8,
                        height: 32,
                        padding: '0 12px',
                        borderRadius: 10,
                        border: '1px solid #DDE5E1',
                        background: '#FFFFFF',
                        color: '#55645E',
                        fontFamily: 'inherit',
                        fontSize: 12.5,
                        fontWeight: 500,
                        cursor: 'pointer'
                      }}
                    >
                      {showPassword ? 'إخفاء' : 'إظهار'}
                    </button>
                  </div>
                </label>
              </div>

              {error && <div className="st-alert st-alert-danger" role="alert">{error}</div>}
              {info && <div className="st-alert st-alert-success">{info}</div>}

              <button type="submit" className="st-login-cta" disabled={busy}>
                {busy ? 'جاري المعالجة...' : mode === 'signup' ? 'إنشاء الحساب' : 'دخول للوحة التاجر'}
              </button>

              {mode === 'login' && (
                <div style={{ borderTop: '1px solid #E8EEEC', paddingTop: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <span style={{ fontSize: 13, color: '#55645E', fontWeight: 500 }}>دخول سريع بحساب تجريبي:</span>
                  <div className="st-resp-2col" style={{ gap: 10 }}>
                    <button
                      type="button"
                      className="st-settings-field-tile"
                      onClick={() => selectDemoAccount('mina@baytelqotn.test')}
                      style={{
                        textAlign: 'right',
                        padding: '10px 14px',
                        borderColor: email === 'mina@baytelqotn.test' ? '#0B6B4F' : undefined,
                        background: email === 'mina@baytelqotn.test' ? '#EDF8F3' : undefined
                      }}
                    >
                      <div style={{ fontSize: 13.5, fontWeight: 600, color: '#0C100F' }}>بيت القطن</div>
                      <div dir="ltr" style={{ fontSize: 11.5, color: '#55645E', textAlign: 'right', marginTop: 2 }}>
                        mina@baytelqotn.test
                      </div>
                    </button>
                    <button
                      type="button"
                      className="st-settings-field-tile"
                      onClick={() => selectDemoAccount('demo@storology.test')}
                      style={{
                        textAlign: 'right',
                        padding: '10px 14px',
                        borderColor: email === 'demo@storology.test' ? '#0B6B4F' : undefined,
                        background: email === 'demo@storology.test' ? '#EDF8F3' : undefined
                      }}
                    >
                      <div style={{ fontSize: 13.5, fontWeight: 600, color: '#0C100F' }}>متجر ديمو (إكسسوارات)</div>
                      <div dir="ltr" style={{ fontSize: 11.5, color: '#55645E', textAlign: 'right', marginTop: 2 }}>
                        demo@storology.test
                      </div>
                    </button>
                    <button
                      type="button"
                      className="st-settings-field-tile"
                      onClick={() => selectDemoAccount('pharmacy@storology.test')}
                      style={{
                        gridColumn: '1 / -1',
                        textAlign: 'right',
                        padding: '10px 14px',
                        borderColor: email === 'pharmacy@storology.test' ? '#0369A1' : undefined,
                        background: email === 'pharmacy@storology.test' ? '#EFF8FF' : undefined
                      }}
                    >
                      <div style={{ fontSize: 13.5, fontWeight: 600, color: '#0C100F' }}>صيدلية الشفاء (صيدلية)</div>
                      <div dir="ltr" style={{ fontSize: 11.5, color: '#55645E', textAlign: 'right', marginTop: 2 }}>
                        pharmacy@storology.test
                      </div>
                    </button>
                  </div>

                  <span style={{ fontSize: 12.5, color: '#55645E', fontWeight: 500, marginTop: 4 }}>إدارة المنصة:</span>
                  <button
                    type="button"
                    className="st-settings-field-tile"
                    onClick={() => selectDemoAccount('admin@storology.test')}
                    style={{
                      textAlign: 'right',
                      padding: '10px 14px',
                      borderColor: email === 'admin@storology.test' ? '#0B6B4F' : undefined,
                      background: email === 'admin@storology.test' ? '#EDF8F3' : undefined
                    }}
                  >
                    <div style={{ fontSize: 13.5, fontWeight: 600, color: '#0C100F' }}>إدارة المنصة (Admin)</div>
                    <div dir="ltr" style={{ fontSize: 11.5, color: '#55645E', textAlign: 'right', marginTop: 2 }}>
                      admin@storology.test
                    </div>
                  </button>
                </div>
              )}
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="st-list-transition" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <h1 style={{ margin: 0, fontSize: 28, fontWeight: 600 }}>أكّد بريدك</h1>
                <p style={{ margin: 0, color: '#55645E', fontSize: 14, lineHeight: 1.6 }}>
                  بعتنا كود من 6 أرقام إلى <strong dir="ltr">{email}</strong>.
                </p>
              </div>

              <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 600 }}>
                كود التأكيد
                <input
                  className="st-login-input"
                  dir="ltr"
                  style={{ textAlign: 'center', fontSize: 20, fontWeight: 600, letterSpacing: '0.35em' }}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  pattern="[0-9]{6}"
                  maxLength={6}
                  required
                  placeholder="123456"
                />
              </label>

              {serverCode && (
                <div
                  role="status"
                  style={{
                    background: 'linear-gradient(135deg, #EDF8F3 0%, #DEF5EA 100%)',
                    border: '1.5px solid #8AD4B5',
                    borderRadius: 18,
                    padding: '14px 16px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 13, fontWeight: 600, color: '#0B5C42' }}>
                      كود التحقق من السيرفر:
                    </span>
                    <button
                      type="button"
                      onClick={() => setCode(serverCode)}
                      style={{
                        minHeight: 32,
                        padding: '0 14px',
                        borderRadius: 99,
                        border: '1px solid #0B6B4F',
                        background: '#FFFFFF',
                        color: '#0B6B4F',
                        fontFamily: 'inherit',
                        fontSize: 12.5,
                        fontWeight: 600,
                        cursor: 'pointer'
                      }}
                    >
                      تعبئة الكود تلقائيًا
                    </button>
                  </div>
                  <div
                    dir="ltr"
                    style={{
                      textAlign: 'center',
                      fontSize: 24,
                      fontWeight: 700,
                      letterSpacing: '0.35em',
                      color: '#0B6B4F',
                      background: '#FFFFFF',
                      border: '1px solid #C6E8D8',
                      borderRadius: 12,
                      padding: '8px 12px'
                    }}
                  >
                    {serverCode}
                  </div>
                </div>
              )}

              {error && <div className="st-alert st-alert-danger" role="alert">{error}</div>}
              {info && <div className="st-alert st-alert-success">{info}</div>}

              <button type="submit" className="st-login-cta" disabled={busy}>
                {busy ? 'جاري التحقق...' : 'تأكيد'}
              </button>

              <div style={{ display: 'flex', gap: 10 }}>
                <button
                  type="button"
                  onClick={handleResend}
                  style={{
                    flex: 1,
                    minHeight: 44,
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
                  إعادة إرسال الكود
                </button>
                <button
                  type="button"
                  onClick={() => setStep('form')}
                  style={{
                    flex: 1,
                    minHeight: 44,
                    borderRadius: 99,
                    border: '1px solid #D5DEDB',
                    background: '#F5F7F6',
                    color: '#0C100F',
                    fontFamily: 'inherit',
                    fontSize: 14,
                    fontWeight: 500,
                    cursor: 'pointer'
                  }}
                >
                  رجوع
                </button>
              </div>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
