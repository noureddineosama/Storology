import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ApiError } from '@storology/api-client';
import { Button, Field } from '@storology/ui';
import { api, STOREFRONT_BASE_URL } from '../../../shared/api';

export function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialMode = searchParams.get('mode') === 'signup' ? 'signup' : 'login';
  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);
  const [step, setStep] = useState<'form' | 'otp'>('form');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState(initialMode === 'signup' ? '' : 'mina@baytelqotn.test');
  const [password, setPassword] = useState(initialMode === 'signup' ? '' : 'Storology123!');
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      if (mode === 'login') {
        const res = await api.login({ email, password });
        navigate(res.storeId ? '/dashboard' : '/setup', { replace: true });
      } else {
        await api.register({ fullName, email, password });
        setStep('otp');
        setInfo('بعتنا كود من 6 أرقام إلى بريدك (وفي وضع التطوير بيظهر في console السيرفر).');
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
      navigate(res.storeId ? '/dashboard' : '/setup', { replace: true });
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
      await api.resendCode(email);
      setInfo('تم إرسال كود تحقق جديد.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر إعادة إرسال الكود.');
    }
  };

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, padding: 12, minHeight: '100vh', background: '#F6F7F7' }}>
      <div
        style={{
          flex: '1 1 420px',
          background: 'radial-gradient(circle at 20% 20%, #122620 0%, #0A100F 62%)',
          color: '#FFFFFF',
          borderRadius: 32,
          padding: 48,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          gap: 40
        }}
      >
        <a
          href={STOREFRONT_BASE_URL}
          dir="ltr"
          style={{ color: '#FFFFFF', fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: 26, textAlign: 'right' }}
        >
          Storology<span style={{ color: '#57E3B5' }}>.</span>
        </a>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <span
            style={{
              alignSelf: 'flex-start',
              border: '1px solid #2A3A35',
              borderRadius: 99,
              padding: '5px 16px',
              fontSize: 13,
              color: '#57E3B5'
            }}
          >
            بدون اشتراك شهري · عمولة 1% فقط
          </span>
          <h2 style={{ fontSize: 44, lineHeight: 1.35 }}>
            متجرك يبدأ<br />
            <span style={{ color: '#57E3B5' }}>من هنا.</span>
          </h2>
          <p style={{ color: '#AEBDB8', fontSize: 17, maxWidth: 400 }}>
            أنشئ متجرك، أضف منتجاتك ومخزونك، استقبل الدفع بأمان، وتابع الشحنات من لوحة واحدة.
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, color: '#AEBDB8', fontSize: 14 }}>
          <span>متجر</span>
          <span>·</span>
          <span>منتجات</span>
          <span>·</span>
          <span>دفع آمن</span>
          <span>·</span>
          <span>شحن وتتبع</span>
        </div>
      </div>

      <main style={{ flex: '1 1 420px', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '32px 20px' }}>
        <div
          style={{
            width: '100%',
            maxWidth: 460,
            background: '#FFFFFF',
            border: '1px solid #E4E9E7',
            borderRadius: 28,
            padding: 36,
            boxShadow: '0 18px 40px -28px rgba(10, 16, 15, 0.28)'
          }}
        >
          {step === 'form' ? (
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <h1 style={{ fontSize: 30 }}>{mode === 'signup' ? 'إنشاء حساب تاجر' : 'تسجيل الدخول'}</h1>
                <p style={{ color: '#5B6964', fontSize: 14 }}>
                  {mode === 'signup' ? 'ابدأ متجرك في دقيقتين بدون أي التزام شهري.' : 'أهلًا بعودتك إلى لوحة تحكم متجرك.'}
                </p>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: 6,
                  padding: 5,
                  background: '#F6F7F7',
                  borderRadius: 99,
                  border: '1px solid #E4E9E7'
                }}
              >
                <button
                  type="button"
                  onClick={() => { setMode('login'); setError(null); }}
                  style={{
                    minHeight: 42,
                    borderRadius: 99,
                    border: 'none',
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                    fontWeight: 500,
                    fontSize: 15,
                    background: mode === 'login' ? '#0A100F' : 'transparent',
                    color: mode === 'login' ? '#FFFFFF' : '#5B6964'
                  }}
                >
                  دخول
                </button>
                <button
                  type="button"
                  onClick={() => { setMode('signup'); setEmail(''); setPassword(''); setError(null); }}
                  style={{
                    minHeight: 42,
                    borderRadius: 99,
                    border: 'none',
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                    fontWeight: 500,
                    fontSize: 15,
                    background: mode === 'signup' ? '#0A100F' : 'transparent',
                    color: mode === 'signup' ? '#FFFFFF' : '#5B6964'
                  }}
                >
                  حساب جديد
                </button>
              </div>

              {mode === 'signup' && (
                <Field label="اسمك" value={fullName} onChange={(e) => setFullName(e.target.value)} required placeholder="مثال: مينا عازر" />
              )}
              <Field label="البريد الإلكتروني" type="email" ltr value={email} onChange={(e) => setEmail(e.target.value)} required />
              <Field label="كلمة السر (8 خانات على الأقل)" type="password" ltr value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />

              {error && <div className="st-alert st-alert-danger" role="alert">{error}</div>}
              {info && <div className="st-alert st-alert-success">{info}</div>}

              <Button type="submit" variant="dark" fullWidth disabled={busy}>
                {busy ? 'جاري المعالجة...' : mode === 'signup' ? 'إنشاء الحساب' : 'دخول للوحة التاجر'}
              </Button>

              {mode === 'login' && (
                <div style={{ borderTop: '1px solid #E4E9E7', paddingTop: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <span style={{ fontSize: 13, color: '#5B6964', fontWeight: 500 }}>دخول سريع بحساب تجريبي:</span>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      onClick={() => { setEmail('mina@baytelqotn.test'); setPassword('Storology123!'); setError(null); }}
                      style={{
                        flex: 1,
                        padding: '10px 14px',
                        borderRadius: 14,
                        border: '1px solid #D5DDDA',
                        background: '#FAFBFB',
                        color: '#0B1210',
                        fontSize: 13,
                        fontWeight: 600,
                        cursor: 'pointer'
                      }}
                    >
                      بيت القطن
                    </button>
                    <button
                      type="button"
                      onClick={() => { setEmail('demo@storology.test'); setPassword('Storology123!'); setError(null); }}
                      style={{
                        flex: 1,
                        padding: '10px 14px',
                        borderRadius: 14,
                        border: '1px solid #D5DDDA',
                        background: '#FAFBFB',
                        color: '#0B1210',
                        fontSize: 13,
                        fontWeight: 600,
                        cursor: 'pointer'
                      }}
                    >
                      متجر ديمو
                    </button>
                  </div>
                </div>
              )}
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <h1 style={{ fontSize: 30 }}>أكّد بريدك</h1>
              <p style={{ color: '#5B6964', fontSize: 15 }}>بعتنا كود من 6 أرقام إلى <strong className="ltr">{email}</strong>.</p>
              <Field label="كود التأكيد" ltr value={code} onChange={(e) => setCode(e.target.value)} pattern="[0-9]{6}" maxLength={6} required placeholder="123456" />
              {error && <div className="st-alert st-alert-danger" role="alert">{error}</div>}
              {info && <div className="st-alert st-alert-success">{info}</div>}
              <Button type="submit" variant="dark" fullWidth disabled={busy}>
                {busy ? 'جاري التحقق...' : 'تأكيد'}
              </Button>
              <div style={{ display: 'flex', gap: 10 }}>
                <Button type="button" variant="outline" style={{ flex: 1 }} onClick={handleResend}>إعادة إرسال الكود</Button>
                <Button type="button" variant="outline" style={{ flex: 1 }} onClick={() => setStep('form')}>رجوع</Button>
              </div>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
