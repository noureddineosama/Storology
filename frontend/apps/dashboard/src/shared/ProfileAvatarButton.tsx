import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import type { CurrentMerchantDto } from '@storology/api-client';
import { api, merchantPath } from './api';

export function ProfileAvatarButton({ merchant }: { merchant?: CurrentMerchantDto } = {}) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const outletMe = useOutletContext<CurrentMerchantDto | undefined>();
  const me = merchant ?? outletMe;
  const [open, setOpen] = useState(false);
  const [rendered, setRendered] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) {
      setRendered(true);
      return;
    }
    const timer = window.setTimeout(() => setRendered(false), 200);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const handleLogout = async () => {
    setSigningOut(true);
    try {
      await api.logout();
      queryClient.clear();
      navigate('/login', { replace: true });
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <div ref={rootRef} style={{ position: 'relative', flex: 'none' }}>
      <button
        type="button"
        className="st-dash-avatar-btn"
        style={{ border: 0, cursor: 'pointer' }}
        title="الحساب"
        aria-label="قائمة الحساب"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <svg
          aria-hidden="true"
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" />
          <circle cx="12" cy="7" r="4" />
        </svg>
      </button>

      {rendered && (
        <div
          role="menu"
          className={`st-popover-menu ${!open ? 'is-closing' : ''}`}
          style={{
            position: 'absolute',
            top: 'calc(100% + 8px)',
            left: 0,
            minWidth: 230,
            background: '#FFFFFF',
            border: '1px solid #E3E9E6',
            borderRadius: 18,
            padding: 8,
            boxShadow: '0 18px 40px -12px rgba(12, 16, 15, 0.22)',
            zIndex: 80,
            display: 'flex',
            flexDirection: 'column',
            gap: 4
          }}
        >
          {me && (
            <div style={{ padding: '8px 12px 10px', borderBottom: '1px solid #EDF1EF', marginBottom: 4 }}>
              <div style={{ fontSize: 14, fontWeight: 600, color: '#0C100F' }}>{me.fullName}</div>
              <div dir="ltr" style={{ fontSize: 12, color: '#55645E', textAlign: 'right', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {me.email}
              </div>
            </div>
          )}

          {me?.store && (
            <Link
              to={merchantPath(me.store.slug, 'settings')}
              role="menuitem"
              onClick={() => setOpen(false)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '10px 12px',
                borderRadius: 12,
                color: '#0C100F',
                fontSize: 13,
                fontWeight: 500,
                textDecoration: 'none'
              }}
            >
              <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 01-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" />
              </svg>
              إعدادات الحساب والمتجر
            </Link>
          )}

          <button
            type="button"
            role="menuitem"
            disabled={signingOut}
            onClick={handleLogout}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              width: '100%',
              padding: '10px 12px',
              borderRadius: 12,
              border: 0,
              background: '#FDECEC',
              color: '#97201A',
              fontSize: 13,
              fontWeight: 600,
              textAlign: 'right',
              cursor: signingOut ? 'not-allowed' : 'pointer'
            }}
          >
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4M16 17l5-5-5-5M21 12H9" />
            </svg>
            {signingOut ? 'جاري تسجيل الخروج...' : 'تسجيل الخروج'}
          </button>
        </div>
      )}
    </div>
  );
}
