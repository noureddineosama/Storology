import { useEffect, useRef, useState } from 'react';
import { NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, merchantPath, setTabSessionToken, STOREFRONT_BASE_URL } from '../../../shared/api';
import { ProfileAvatarButton } from '../../../shared/ProfileAvatarButton';

export function PlatformLayout({ requiredRole }: { requiredRole: 'Admin' | 'Owner' }) {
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
      if (leaveTimer.current !== null) window.clearTimeout(leaveTimer.current);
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
    leaveTimer.current = window.setTimeout(() => setHovered(false), 120);
  };

  const collapsed = !hovered;

  const { data: me, isLoading, isError } = useQuery({
    queryKey: ['me'],
    queryFn: () => api.me(),
    retry: false
  });

  if (isLoading) {
    return <div style={{ padding: 48, textAlign: 'center', color: '#55645E' }}>جاري تحميل لوحة إدارة المنصة...</div>;
  }

  if (isError || !me) {
    return <Navigate to="/login" replace />;
  }

  const roles = me.roles ?? [];
  const isOwner = roles.includes('Owner');
  const isAdmin = roles.includes('Admin') || isOwner;
  const authorized = requiredRole === 'Owner' ? isOwner : isAdmin;

  if (!authorized) {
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
            maxWidth: 480,
            background: '#FFFFFF',
            border: '1px solid #DDE7E2',
            borderRadius: 28,
            padding: '36px 32px',
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 14,
            boxShadow: '0 22px 48px -32px rgba(11, 107, 79, 0.22)'
          }}
        >
          <span
            style={{
              width: 56,
              height: 56,
              borderRadius: 18,
              background: '#FDF2F2',
              border: '1px solid #F3D4D1',
              color: '#B42318',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 24,
              fontWeight: 700
            }}
          >
            !
          </span>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: '#0C100F' }}>
            {requiredRole === 'Owner' ? 'صلاحيات مالك المنصة مطلوبة' : 'هذه الصفحة لإدارة المنصة فقط'}
          </h1>
          <p style={{ margin: 0, fontSize: 14.5, color: '#55645E', lineHeight: 1.7 }}>
            حسابك الحالي (<span dir="ltr">{me.email}</span>) لا يملك صلاحية الدخول إلى هذا القسم.
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center', marginTop: 8 }}>
            {isAdmin && requiredRole === 'Owner' ? (
              <button
                type="button"
                onClick={() => navigate('/admin', { replace: true })}
                style={{
                  minHeight: 44,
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
                الانتقال إلى لوحة المشرف ←
              </button>
            ) : me.store ? (
              <button
                type="button"
                onClick={() => navigate(merchantPath(me.store!.slug, 'dashboard'), { replace: true })}
                style={{
                  minHeight: 44,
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
            ) : null}
            <button
              type="button"
              onClick={() => {
                setTabSessionToken(null);
                queryClient.clear();
                navigate('/login', { replace: true });
              }}
              style={{
                minHeight: 44,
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
            {mobileOpen ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
          </svg>
        </button>
      </div>

      {mobileOpen && (
        <div className="st-mobile-backdrop" onClick={() => setMobileOpen(false)} aria-hidden="true" />
      )}

      <nav
        className={`st-sidebar ${collapsed ? 'is-collapsed' : ''} ${mobileOpen ? 'is-mobile-open' : ''}`}
        aria-label="قائمة إدارة المنصة"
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
          {isOwner && (
            <>
              <NavLink to="/owner" end title="لوحة المالك" className={({ isActive }) => `st-sidebar-link ${isActive ? 'active' : ''}`}>
                <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" style={{ flex: 'none' }}>
                  <path d="M3 18h18L19 7l-5 4-2-6-2 6-5-4z" />
                </svg>
                <span className="st-sidebar-label">لوحة المالك</span>
              </NavLink>

              <NavLink to="/owner/revenue" title="الإيرادات والعمولات" className={({ isActive }) => `st-sidebar-link ${isActive ? 'active' : ''}`}>
                <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" style={{ flex: 'none' }}>
                  <path d="M3 7h16v12H3zM3 7l13-3v3M15 13h4" />
                </svg>
                <span className="st-sidebar-label">الإيرادات والعمولات</span>
              </NavLink>

              <NavLink to="/owner/admins" title="المشرفون والصلاحيات" className={({ isActive }) => `st-sidebar-link ${isActive ? 'active' : ''}`}>
                <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" style={{ flex: 'none' }}>
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
                <span className="st-sidebar-label">المشرفون والصلاحيات</span>
              </NavLink>
            </>
          )}

          <NavLink to="/admin" end title="لوحة المشرف" className={({ isActive }) => `st-sidebar-link ${isActive ? 'active' : ''}`}>
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" style={{ flex: 'none' }}>
              <path d="M3 3v18h18M7 15v3M12 11v7M17 7v11" />
            </svg>
            <span className="st-sidebar-label">نظرة عامة (Admin)</span>
          </NavLink>

          <NavLink to="/admin/stores" title="المتاجر والتجار" className={({ isActive }) => `st-sidebar-link ${isActive ? 'active' : ''}`}>
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" style={{ flex: 'none' }}>
              <path d="M3 9l1.5-5h15L21 9M4 9v11h16V9M9 20v-6h6v6" />
            </svg>
            <span className="st-sidebar-label">المتاجر والتجار</span>
          </NavLink>

          <NavLink to="/admin/orders" title="طلبات المنصة" className={({ isActive }) => `st-sidebar-link ${isActive ? 'active' : ''}`}>
            <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" style={{ flex: 'none' }}>
              <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9" />
            </svg>
            <span className="st-sidebar-label">طلبات المنصة</span>
          </NavLink>
        </div>

        <div className="st-sidebar-footer">
          <div className="st-sidebar-store">
            {(!collapsed || mobileOpen) && (
              <span
                style={{
                  alignSelf: 'flex-start',
                  padding: '3px 10px',
                  borderRadius: 99,
                  fontSize: 12,
                  fontWeight: 600,
                  background: isOwner ? '#FAF2E8' : '#E2F6ED',
                  color: isOwner ? '#8C5628' : '#0B6B4F'
                }}
              >
                {isOwner ? 'مالك المنصة · Owner' : 'مشرف المنصة · Admin'}
              </span>
            )}
            {(!collapsed || mobileOpen) && <strong style={{ color: '#0C100F', fontSize: 14 }}>{me.fullName}</strong>}
            <a
              href={STOREFRONT_BASE_URL}
              target="_blank"
              rel="noreferrer"
              style={{ color: '#0B6B4F', fontWeight: 600, fontSize: 13, padding: '4px 0', display: 'inline-flex', alignItems: 'center', gap: 6 }}
            >
              {collapsed && !mobileOpen ? '↗' : 'الصفحة الرئيسية للمنصة ↗'}
            </a>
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
