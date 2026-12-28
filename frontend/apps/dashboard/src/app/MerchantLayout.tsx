import { useEffect, useRef, useState } from 'react';
import { NavLink, Navigate, Outlet, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, merchantPath, setTabSessionToken, STOREFRONT_BASE_URL } from '../shared/api';
import { ProfileAvatarButton } from '../shared/ProfileAvatarButton';
import { useMerchantRealtime } from '../shared/useMerchantRealtime';

export function MerchantLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { storeSlug } = useParams<{ storeSlug?: string }>();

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
    return <Navigate to="/login" replace />;
  }

  if ((me.roles ?? []).includes('Admin') && !me.store) {
    return <Navigate to="/admin" replace />;
  }

  if (!me.store) {
    return <Navigate to="/onboarding" replace />;
  }

  // Canonicalize legacy un-scoped routes (e.g., /dashboard -> /merchant/bayt-elqotn/dashboard)
  if (!storeSlug) {
    const targetSection = location.pathname.replace(/^\/+/, '') || 'dashboard';
    return <Navigate to={`${merchantPath(me.store.slug, targetSection)}${location.search}`} replace />;
  }

  // Strict Tenant Isolation Guard: prevent viewing/editing another merchant's URL
  if (storeSlug.toLowerCase() !== me.store.slug.toLowerCase()) {
    return (
      <div
        dir="rtl"
        style={{
          minHeight: '100dvh',
          background: '#EEF2F0',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 24
        }}
      >
        <section
          className="st-page-transition"
          style={{
            width: '100%',
            maxWidth: 500,
            background: '#FFFFFF',
            border: '1px solid #DDE7E2',
            borderRadius: 28,
            padding: '36px 32px',
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 16,
            boxShadow: '0 22px 48px -32px rgba(11, 107, 79, 0.22)'
          }}
        >
          <span
            style={{
              width: 58,
              height: 58,
              borderRadius: 18,
              background: '#FDF2F2',
              border: '1px solid #F3D4D1',
              color: '#B42318',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
          </span>
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 700, color: '#0C100F' }}>
            لا يمكنك الوصول إلى لوحة متجر آخر
          </h1>
          <p style={{ margin: 0, fontSize: 14.5, color: '#55645E', lineHeight: 1.7 }}>
            أنت مسجّل الدخول حاليًا كـ <strong>{me.store.name}</strong> (<code dir="ltr">/merchant/{me.store.slug}</code>)، ولا تملك صلاحية الدخول إلى <code dir="ltr">/merchant/{storeSlug}</code>.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center', marginTop: 6 }}>
            <button
              type="button"
              onClick={() => navigate(merchantPath(me.store!.slug, 'dashboard'), { replace: true })}
              style={{
                minHeight: 46,
                padding: '0 22px',
                borderRadius: 99,
                border: 0,
                background: '#0B6B4F',
                color: '#FFFFFF',
                fontFamily: 'inherit',
                fontSize: 14,
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              العودة إلى لوحة متجرك ←
            </button>
            <button
              type="button"
              onClick={() => {
                setTabSessionToken(null);
                queryClient.clear();
                navigate('/login?switch=1', { replace: true });
              }}
              style={{
                minHeight: 46,
                padding: '0 20px',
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
              تسجيل الدخول بحساب آخر
            </button>
          </div>
        </section>
      </div>
    );
  }

  const baseSlug = me.store.slug;

  return (
    <div className="st-merchant-shell">
      <div className="st-mobile-bar">
        <a
          href={STOREFRONT_BASE_URL}
          dir="ltr"
          style={{ color: '#FFFFFF', fontFamily: 'var(--font-heading)', fontWeight: 600, fontSize: '1.25rem' }}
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
            style={{
              color: '#0C100F',
              fontFamily: 'var(--font-heading)',
              fontWeight: 700,
              fontSize: collapsed && !mobileOpen ? '2rem' : '1.625rem',
              lineHeight: 1.1
            }}
            title="Storology"
          >
            {collapsed && !mobileOpen ? 'S' : 'Storology'}
            <span style={{ color: '#0B6B4F' }}>.</span>
          </a>
        </div>

        <div className="st-sidebar-nav">
          <NavLink to={merchantPath(baseSlug, 'dashboard')} title="لوحة التحكم" className={({ isActive }) => `st-sidebar-link ${isActive ? 'active' : ''}`}>
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" style={{ flex: 'none' }}>
              <path d="M3 3v18h18M7 15v3M12 11v7M17 7v11" />
            </svg>
            <span className="st-sidebar-label">لوحة التحكم</span>
          </NavLink>

          <NavLink to={merchantPath(baseSlug, 'products')} title="المنتجات" className={({ isActive }) => `st-sidebar-link ${isActive ? 'active' : ''}`}>
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" style={{ flex: 'none' }}>
              <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9" />
            </svg>
            <span className="st-sidebar-label">المنتجات</span>
          </NavLink>

          <NavLink to={merchantPath(baseSlug, 'shipping')} title="الشحن" className={({ isActive }) => `st-sidebar-link ${isActive ? 'active' : ''}`}>
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" style={{ flex: 'none' }}>
              <path d="M3 7h11v9H3zM14 10h4l3 3v3h-7M7 19a1.5 1.5 0 100-3 1.5 1.5 0 000 3zM17 19a1.5 1.5 0 100-3 1.5 1.5 0 000 3z" />
            </svg>
            <span className="st-sidebar-label">الشحن</span>
          </NavLink>

          <NavLink to={merchantPath(baseSlug, 'wallet')} title="المحفظة" className={({ isActive }) => `st-sidebar-link ${isActive ? 'active' : ''}`}>
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" style={{ flex: 'none' }}>
              <path d="M3 7h16v12H3zM3 7l13-3v3M15 13h4" />
            </svg>
            <span className="st-sidebar-label">المحفظة</span>
          </NavLink>

          <NavLink to={merchantPath(baseSlug, 'settings')} title="الإعدادات" className={({ isActive }) => `st-sidebar-link ${isActive ? 'active' : ''}`}>
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" style={{ flex: 'none' }}>
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 01-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" />
            </svg>
            <span className="st-sidebar-label">الإعدادات</span>
          </NavLink>
        </div>

        <div className="st-sidebar-footer">
          <div className="st-sidebar-store">
            {(!collapsed || mobileOpen) && <span style={{ color: '#55645E', fontSize: 13 }}>متجرك</span>}
            {(!collapsed || mobileOpen) && <strong style={{ color: '#0C100F' }}>{me.store?.name ?? 'متجر جديد'}</strong>}
            {me.store ? (
              <a
                href={`${STOREFRONT_BASE_URL}/store/${me.store.slug}`}
                target="_blank"
                rel="noreferrer"
                title={`عرض متجر ${me.store.name}`}
                style={{ color: '#0B6B4F', fontWeight: 600, padding: '6px 0', display: 'inline-flex', alignItems: 'center', gap: 6 }}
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
              (!collapsed || mobileOpen) && <span style={{ color: '#55645E', fontSize: 13 }}>أكمل إعداد المتجر أولًا</span>
            )}
          </div>
        </div>
      </nav>

      <main className="st-merchant-main">
        <div className="st-global-profile-anchor">
          <ProfileAvatarButton merchant={me} />
        </div>
        <div key={location.pathname} className="st-page-transition">
          <Outlet context={me} />
        </div>
      </main>
    </div>
  );
}
