import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ApiError } from '@storology/api-client';
import { Button, Card, Field, StatusBadge } from '@storology/ui';
import { api } from '../../../shared/api';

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
        setInfo('تم إرسال كود تحقق من 6 أرقام إلى بريدك الإلكتروني (تحقق من Mailpit في وضع التطوير على المنفذ 8025).');
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'حدث خطأ غير متوقع.');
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
      setError(err instanceof ApiError ? err.message : 'كود التحقق غير صحيح.');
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
    <div style={{ minHeight: '100vh', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16, padding: 16, maxWidth: 1120, margin: '0 auto', alignItems: 'center' }}>
      <Card dark>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20, padding: '16px 8px' }}>
          <div className="st-heading ltr" style={{ fontSize: 32 }}>
            Storology<span style={{ color: 'var(--st-mint)' }}>.</span>
          </div>
          <h1 style={{ fontSize: 36, lineHeight: 1.3 }}>ابدأ متجرك الإلكتروني في دقائق بعمولة 1% فقط</h1>
          <p style={{ color: 'var(--st-dark-muted)', margin: 0 }}>
            بلا اشتراك شهري. أنشئ متجرك، أضف منتجاتك، استقبل مدفوعات البطاقات، وتابع شحناتك وعمولاتك من لوحة واحدة.
          </p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <StatusBadge label="عمولة 1% فقط" variant="success" />
            <StatusBadge label="متجر عربي سريع" variant="neutral" />
            <StatusBadge label="تتبع لحظي" variant="warning" />
          </div>
        </div>
      </Card>

      <Card>
        {step === 'form' ? (
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ display: 'flex', gap: 8 }}>
              <Button type="button" variant={mode === 'login' ? 'dark' : 'outline'} onClick={() => { setMode('login'); setError(null); }}>
                تسجيل الدخول
              </Button>
              <Button type="button" variant={mode === 'signup' ? 'dark' : 'outline'} onClick={() => { setMode('signup'); setEmail(''); setPassword(''); setError(null); }}>
                إنشاء حساب تاجر
              </Button>
            </div>

            <h2>{mode === 'login' ? 'أهلًا بعودتك' : 'أنشئ حساب التاجر'}</h2>
            {error && <div className="st-alert st-alert-danger" role="alert">{error}</div>}
            {info && <div className="st-alert st-alert-success">{info}</div>}

            {mode === 'signup' && (
              <Field label="الاسم بالكامل" value={fullName} onChange={(e) => setFullName(e.target.value)} required placeholder="مثال: مينا عازر" />
            )}
            <Field label="البريد الإلكتروني" type="email" ltr value={email} onChange={(e) => setEmail(e.target.value)} required />
            <Field label="كلمة المرور (8 أحرف على الأقل)" type="password" ltr value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />

            <Button type="submit" variant="mint" fullWidth disabled={busy}>
              {busy ? 'جاري المعالجة...' : mode === 'login' ? 'دخول للوحة التاجر' : 'إنشاء الحساب وإرسال كود التحقق'}
            </Button>

            {mode === 'login' && (
              <div style={{ fontSize: 13, color: 'var(--st-muted)', background: 'var(--st-bg)', padding: 12, borderRadius: 12 }}>
                حسابات تجريبية جاهزة:<br />
                <span className="ltr">mina@baytelqotn.test / Storology123!</span> (بيت القطن)<br />
                <span className="ltr">demo@storology.test / Storology123!</span> (متجر ديمو)
              </div>
            )}
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <h2>تأكيد البريد الإلكتروني</h2>
            <p style={{ color: 'var(--st-muted)', margin: 0 }}>أدخل كود التحقق المكون من 6 أرقام المرسل إلى <strong className="ltr">{email}</strong>.</p>
            {error && <div className="st-alert st-alert-danger" role="alert">{error}</div>}
            {info && <div className="st-alert st-alert-success">{info}</div>}

            <Field label="كود التحقق (6 أرقام)" ltr value={code} onChange={(e) => setCode(e.target.value)} pattern="[0-9]{6}" maxLength={6} required placeholder="123456" />
            <Button type="submit" variant="mint" fullWidth disabled={busy}>
              {busy ? 'جاري التحقق...' : 'تأكيد الكود والدخول'}
            </Button>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
              <Button type="button" variant="outline" onClick={handleResend}>إعادة إرسال الكود</Button>
              <Button type="button" variant="outline" onClick={() => setStep('form')}>رجوع</Button>
            </div>
          </form>
        )}
      </Card>
    </div>
  );
}
