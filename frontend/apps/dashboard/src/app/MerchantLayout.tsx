import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, StatusBadge } from '@storology/ui';
import { api, STOREFRONT_BASE_URL } from '../shared/api';
import { useMerchantRealtime } from '../shared/useMerchantRealtime';

export function MerchantLayout() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: me, isLoading, isError } = useQuery({
    queryKey: ['me'],
    queryFn: () => api.me(),
    retry: false
  });

  useMerchantRealtime(Boolean(me?.store));

  if (isLoading) {
    return <div style={{ padding: 48, textAlign: 'center' }}>جاري تحميل لوحة التاجر...</div>;
  }

  if (isError || !me) {
    navigate('/login', { replace: true });
    return null;
  }

  const handleLogout = async () => {
    await api.logout();
    queryClient.clear();
    navigate('/login', { replace: true });
  };

  return (
    <div className="st-merchant-shell">
      <aside className="st-sidebar">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span className="st-heading ltr" style={{ fontSize: 22, color: '#fff' }}>
            Storology<span style={{ color: 'var(--st-mint)' }}>.</span>
          </span>
          <StatusBadge label="Test Mode" variant="warning" />
        </div>

        <div style={{ background: 'var(--st-dark-elevated)', border: '1px solid var(--st-dark-border)', borderRadius: 20, padding: 14 }}>
          <div style={{ fontWeight: 600, fontSize: 15 }}>{me.store?.name ?? 'متجر جديد'}</div>
          {me.store ? (
            <a
              href={`${STOREFRONT_BASE_URL}/s/${me.store.slug}`}
              target="_blank"
              rel="noreferrer"
              className="ltr"
              style={{ fontSize: 13, color: 'var(--st-mint)', display: 'inline-block', marginTop: 4 }}
            >
              /s/{me.store.slug} ↗
            </a>
          ) : (
            <div style={{ fontSize: 12, color: 'var(--st-dark-muted)' }}>أكمل إعداد متجرك</div>
          )}
        </div>

        <nav className="st-sidebar-nav">
          <NavLink to="/dashboard" className={({ isActive }) => `st-sidebar-link ${isActive ? 'active' : ''}`}>الطلبات ولوحة التحكم</NavLink>
          <NavLink to="/setup" className={({ isActive }) => `st-sidebar-link ${isActive ? 'active' : ''}`}>إعداد المتجر</NavLink>
          <NavLink to="/products" className={({ isActive }) => `st-sidebar-link ${isActive ? 'active' : ''}`}>المنتجات والمخزون</NavLink>
          <NavLink to="/payments" className={({ isActive }) => `st-sidebar-link ${isActive ? 'active' : ''}`}>وسائل الدفع</NavLink>
          <NavLink to="/wallet" className={({ isActive }) => `st-sidebar-link ${isActive ? 'active' : ''}`}>المحفظة والعمولات</NavLink>
          <NavLink to="/shipping" className={({ isActive }) => `st-sidebar-link ${isActive ? 'active' : ''}`}>محاكي الشحن (Dev)</NavLink>
        </nav>

        <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ fontSize: 12, color: 'var(--st-dark-muted)' }}>{me.fullName} · {me.email}</div>
          <Button variant="outline" fullWidth onClick={handleLogout}>تسجيل الخروج</Button>
          {me.store && (
            <Link to="/setup" style={{ textAlign: 'center', fontSize: 12, color: 'var(--st-dark-muted)' }}>
              إعدادات المتجر
            </Link>
          )}
        </div>
      </aside>

      <main className="st-merchant-main">
        <Outlet context={me} />
      </main>
    </div>
  );
}
