import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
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
    return <div style={{ padding: 48, textAlign: 'center', color: '#5B6964' }}>جاري تحميل لوحة التاجر...</div>;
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
      <nav className="st-sidebar" aria-label="القائمة الرئيسية">
        <a
          href={STOREFRONT_BASE_URL}
          dir="ltr"
          style={{ color: '#FFFFFF', font: "600 22px 'Readex Pro', sans-serif", padding: '0 12px 30px', textAlign: 'right' }}
        >
          Storology<span style={{ color: '#57E3B5' }}>.</span>
        </a>

        <div className="st-sidebar-nav">
          <NavLink to="/setup" className={({ isActive }) => `st-sidebar-link ${isActive ? 'active' : ''}`}>
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
              <path d="M4 10l1-5h14l1 5M5 10v9h14v-9M10 19v-5h4v5" />
            </svg>
            بيانات المتجر
          </NavLink>

          <NavLink to="/products" className={({ isActive }) => `st-sidebar-link ${isActive ? 'active' : ''}`}>
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
              <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9" />
            </svg>
            المنتجات
          </NavLink>

          <NavLink to="/payments" className={({ isActive }) => `st-sidebar-link ${isActive ? 'active' : ''}`}>
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
              <path d="M3 6h18v12H3zM3 10h18M7 15h4" />
            </svg>
            وسائل الدفع
          </NavLink>

          <NavLink to="/dashboard" className={({ isActive }) => `st-sidebar-link ${isActive ? 'active' : ''}`}>
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
              <path d="M5 4h14v16H5zM9 9h6M9 13h6" />
            </svg>
            الطلبات
          </NavLink>

          <NavLink to="/shipping" className={({ isActive }) => `st-sidebar-link ${isActive ? 'active' : ''}`}>
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
              <path d="M3 7h11v9H3zM14 10h4l3 3v3h-7M7 19a1.5 1.5 0 100-3 1.5 1.5 0 000 3zM17 19a1.5 1.5 0 100-3 1.5 1.5 0 000 3z" />
            </svg>
            الشحن
          </NavLink>

          <NavLink to="/wallet" className={({ isActive }) => `st-sidebar-link ${isActive ? 'active' : ''}`}>
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
              <path d="M3 7h16v12H3zM3 7l13-3v3M15 13h4" />
            </svg>
            المحفظة
          </NavLink>
        </div>

        <div className="st-sidebar-store">
          <span style={{ color: '#AEBDB8', fontSize: 13 }}>متجرك</span>
          <strong style={{ color: '#FFFFFF' }}>{me.store?.name ?? 'متجر جديد'}</strong>
          {me.store ? (
            <a
              href={`${STOREFRONT_BASE_URL}/s/${me.store.slug}`}
              target="_blank"
              rel="noreferrer"
              style={{ color: '#57E3B5', fontWeight: 500, padding: '6px 0' }}
            >
              عرض المتجر ←
            </a>
          ) : (
            <span style={{ color: '#AEBDB8', fontSize: 13 }}>أكمل إعداد المتجر أولًا</span>
          )}
        </div>

        <div style={{ marginTop: 'auto', paddingTop: 24, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontSize: 12, color: '#AEBDB8', padding: '0 6px' }}>{me.fullName}</div>
          <button
            type="button"
            onClick={handleLogout}
            className="st-btn st-btn-ghost-dark st-btn-full"
            style={{ minHeight: 44, fontSize: 14 }}
          >
            تسجيل الخروج
          </button>
        </div>
      </nav>

      <main className="st-merchant-main">
        <Outlet context={me} />
      </main>
    </div>
  );
}
