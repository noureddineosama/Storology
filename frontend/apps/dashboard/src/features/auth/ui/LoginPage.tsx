import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ApiError } from '@storology/api-client';
import { Button, Field } from '@storology/ui';
import { api, STOREFRONT_BASE_URL } from '../../../shared/api';

export function LoginPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [step, setStep] = useState<'form' | 'otp'>('form');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('mina@baytelqotn.test');
  const [password, setPassword] = useState('Storology123!');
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
          background: '#0A100F',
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
          style={{ color: '#FFFFFF', font: "600 24px 'Readex Pro', sans-serif", textAlign: 'right' }}
        >
          Storology<span style={{ color: '#57E3B5' }}>.</span>
        </a>
        <div>
          <h2 style={{ fontSize: 40, lineHeight: 1.4 }}>
            متجرك يبدأ<br />من هنا.
          </h2>
          <p style={{ color: '#AEBDB8', marginTop: 10 }}>من غير اشتراك شهري. بتدفع لما تبيع.</p>
        </div>
        <p style={{ color: '#AEBDB8', fontSize: 14 }}>متجر · منتجات · دفع · شحن</p>
      </div>

      <main style={{ flex: '1 1 420px', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '32px 16px' }}>
        <div style={{ width: '100%', maxWidth: 440, display: 'flex', flexDirection: 'column', gap: 18 }}>
          {step === 'form' ? (
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <h1 style={{ fontSize: 32 }}>{mode === 'signup' ? 'إنشاء حساب تاجر' : 'تسجيل الدخول'}</h1>

              <div style={{ display: 'flex', gap: 10 }}>
                <Button
                  type="button"
                  variant={mode === 'signup' ? 'dark' : 'outline'}
                  onClick={() => { setMode('signup'); setEmail(''); setPassword(''); setError(null); }}
                >
                  حساب جديد
                </Button>
                <Button
                  type="button"
                  variant={mode === 'login' ? 'dark' : 'outline'}
                  onClick={() => { setMode('login'); setError(null); }}
                >
                  دخول
                </Button>
              </div>

              {mode === 'signup' && (
                <Field label="اسمك" value={fullName} onChange={(e) => setFullName(e.target.value)} required placeholder="مثال: مينا عازر" />
              )}
              <Field label="البريد الإلكتروني" type="email" ltr value={email} onChange={(e) => setEmail(e.target.value)} required />
              <Field label="كلمة السر (8 خانات على الأقل)" type="password" ltr value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />

              {error && <p role="alert" style={{ color: '#8C2317' }}>{error}</p>}
              {info && <p style={{ color: '#0A5A43' }}>{info}</p>}

              <Button type="submit" variant="dark" disabled={busy}>
                {busy ? 'جاري المعالجة...' : mode === 'signup' ? 'إنشاء الحساب' : 'دخول'}
              </Button>

              {mode === 'login' && (
                <div style={{ fontSize: 13, color: '#5B6964', background: '#FFFFFF', border: '1px solid #E4E9E7', padding: 14, borderRadius: 16 }}>
                  <strong>حسابات تجريبية جاهزة:</strong><br />
                  <span className="ltr">mina@baytelqotn.test / Storology123!</span> (بيت القطن)<br />
                  <span className="ltr">demo@storology.test / Storology123!</span> (متجر ديمو)
                </div>
              )}
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <h1 style={{ fontSize: 32 }}>أكّد بريدك</h1>
              <p style={{ color: '#5B6964' }}>بعتنا كود من 6 أرقام إلى <strong className="ltr">{email}</strong>.</p>
              <Field label="كود التأكيد" ltr value={code} onChange={(e) => setCode(e.target.value)} pattern="[0-9]{6}" maxLength={6} required placeholder="123456" />
              {error && <p role="alert" style={{ color: '#8C2317' }}>{error}</p>}
              {info && <p style={{ color: '#0A5A43' }}>{info}</p>}
              <Button type="submit" variant="dark" disabled={busy}>
                {busy ? 'جاري التحقق...' : 'تأكيد'}
              </Button>
              <div style={{ display: 'flex', gap: 10 }}>
                <Button type="button" variant="outline" onClick={handleResend}>إعادة إرسال الكود</Button>
                <Button type="button" variant="outline" onClick={() => setStep('form')}>رجوع</Button>
              </div>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
