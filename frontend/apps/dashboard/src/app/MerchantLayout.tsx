import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, STOREFRONT_BASE_URL } from '../shared/api';
import { useMerchantRealtime } from '../shared/useMerchantRealtime';

export function MerchantLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  const [hovered, setHovered] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const leaveTimer = useRef<number | null>(null);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    return () => {
      if (leaveTimer.current !== null) {
        window.clearTimeout(leaveTimer.current);
      }
    };
  }, []);

  const handleMouseEnter = () => {
    if (leaveTimer.current !== null) {
      window.clearTimeout(leaveTimer.current);
      leaveTimer.current = null;
    }
    setHovered(true);
  };

  const handleMouseLeave = () => {
    leaveTimer.current = window.setTimeout(() => {
      setHovered(false);
    }, 120);
  };

  const collapsed = !hovered;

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
      <div className="st-mobile-bar">
        <a
          href={STOREFRONT_BASE_URL}
          dir="ltr"
          style={{ color: '#FFFFFF', font: "600 20px 'Readex Pro', sans-serif" }}
        >
          Storology<span style={{ color: '#57E3B5' }}>.</span>
        </a>
        <button
          type="button"
          className="st-sidebar-toggle"
          onClick={() => setMobileOpen((o) => !o)}
          aria-label={mobileOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
          aria-expanded={mobileOpen}
        >
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            {mobileOpen ? (
              <path d="M6 6l12 12M18 6L6 18" />
            ) : (
              <path d="M4 7h16M4 12h16M4 17h16" />
            )}
          </svg>
        </button>
      </div>

      {mobileOpen && (
        <div className="st-mobile-backdrop" onClick={() => setMobileOpen(false)} aria-hidden="true" />
      )}

      <nav
        className={`st-sidebar ${collapsed ? 'is-collapsed' : ''} ${mobileOpen ? 'is-mobile-open' : ''}`}
        aria-label="القائمة الرئيسية"
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
      >
        <div className="st-sidebar-header">
          <a
            href={STOREFRONT_BASE_URL}
            dir="ltr"
            style={{ color: '#FFFFFF', font: "600 22px 'Readex Pro', sans-serif" }}
            title="Storology"
          >
            {collapsed && !mobileOpen ? 'S' : 'Storology'}
            <span style={{ color: '#57E3B5' }}>.</span>
          </a>
        </div>

        <div className="st-sidebar-nav">
          <NavLink to="/setup" title="بيانات المتجر" className={({ isActive }) => `st-sidebar-link ${isActive ? 'active' : ''}`}>
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" style={{ flex: 'none' }}>
              <path d="M4 10l1-5h14l1 5M5 10v9h14v-9M10 19v-5h4v5" />
            </svg>
            <span className="st-sidebar-label">بيانات المتجر</span>
          </NavLink>

          <NavLink to="/products" title="المنتجات" className={({ isActive }) => `st-sidebar-link ${isActive ? 'active' : ''}`}>
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" style={{ flex: 'none' }}>
              <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9" />
            </svg>
            <span className="st-sidebar-label">المنتجات</span>
          </NavLink>

          <NavLink to="/payments" title="وسائل الدفع" className={({ isActive }) => `st-sidebar-link ${isActive ? 'active' : ''}`}>
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" style={{ flex: 'none' }}>
              <path d="M3 6h18v12H3zM3 10h18M7 15h4" />
            </svg>
            <span className="st-sidebar-label">وسائل الدفع</span>
          </NavLink>

          <NavLink to="/dashboard" title="الطلبات" className={({ isActive }) => `st-sidebar-link ${isActive ? 'active' : ''}`}>
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" style={{ flex: 'none' }}>
              <path d="M5 4h14v16H5zM9 9h6M9 13h6" />
            </svg>
            <span className="st-sidebar-label">الطلبات</span>
          </NavLink>

          <NavLink to="/shipping" title="الشحن" className={({ isActive }) => `st-sidebar-link ${isActive ? 'active' : ''}`}>
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" style={{ flex: 'none' }}>
              <path d="M3 7h11v9H3zM14 10h4l3 3v3h-7M7 19a1.5 1.5 0 100-3 1.5 1.5 0 000 3zM17 19a1.5 1.5 0 100-3 1.5 1.5 0 000 3z" />
            </svg>
            <span className="st-sidebar-label">الشحن</span>
          </NavLink>

          <NavLink to="/wallet" title="المحفظة" className={({ isActive }) => `st-sidebar-link ${isActive ? 'active' : ''}`}>
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" style={{ flex: 'none' }}>
              <path d="M3 7h16v12H3zM3 7l13-3v3M15 13h4" />
            </svg>
            <span className="st-sidebar-label">المحفظة</span>
          </NavLink>
        </div>

        <div className="st-sidebar-store">
          {(!collapsed || mobileOpen) && <span style={{ color: '#AEBDB8', fontSize: 13 }}>متجرك</span>}
          {(!collapsed || mobileOpen) && <strong style={{ color: '#FFFFFF' }}>{me.store?.name ?? 'متجر جديد'}</strong>}
          {me.store ? (
            <a
              href={`${STOREFRONT_BASE_URL}/s/${me.store.slug}`}
              target="_blank"
              rel="noreferrer"
              title={`عرض متجر ${me.store.name}`}
              style={{ color: '#57E3B5', fontWeight: 500, padding: '6px 0', display: 'inline-flex', alignItems: 'center', gap: 6 }}
            >
              {collapsed && !mobileOpen ? (
                <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14 3h7v7M10 14L21 3M21 14v7H3V3h7" />
                </svg>
              ) : (
                'عرض المتجر ←'
              )}
            </a>
          ) : (
            (!collapsed || mobileOpen) && <span style={{ color: '#AEBDB8', fontSize: 13 }}>أكمل إعداد المتجر أولًا</span>
          )}
        </div>

        <div style={{ marginTop: 'auto', paddingTop: 18, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <NavLink to="/settings" title="الإعدادات" className={({ isActive }) => `st-sidebar-link ${isActive ? 'active' : ''}`}>
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" style={{ flex: 'none' }}>
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 01-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" />
            </svg>
            <span className="st-sidebar-label">الإعدادات</span>
          </NavLink>

          {(!collapsed || mobileOpen) && <div style={{ fontSize: 12, color: '#AEBDB8', padding: '0 6px' }}>{me.fullName}</div>}
          <button
            type="button"
            onClick={handleLogout}
            title="تسجيل الخروج"
            className="st-btn st-btn-ghost-dark st-btn-full"
            style={{ minHeight: 44, padding: collapsed && !mobileOpen ? 0 : '0 20px', fontSize: 14 }}
          >
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={{ flex: 'none' }}>
              <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9" />
            </svg>
            <span className="st-sidebar-label">تسجيل الخروج</span>
          </button>
        </div>
      </nav>

      <main className="st-merchant-main">
        <Outlet context={me} />
      </main>
    </div>
  );
}
