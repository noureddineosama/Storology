import { useEffect, useState } from 'react';
import type { CurrentMerchantDto } from '@storology/api-client';
import { browserApi, DASHBOARD_URL } from '../../../shared/api';

function resolveDashboardUrl(me: CurrentMerchantDto): string {
  const roles = me.roles ?? [];
  if (roles.includes('Admin')) {
    return `${DASHBOARD_URL}/admin`;
  }
  if (me.store?.slug) {
    return `${DASHBOARD_URL}/merchant/${me.store.slug}/dashboard`;
  }
  return `${DASHBOARD_URL}/onboarding`;
}

export function PublicProfileIsland({ variant }: { variant: 'landing' | 'storefront' }) {
  const [me, setMe] = useState<CurrentMerchantDto | null>(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    let active = true;
    browserApi
      .me()
      .then((data) => {
        if (active) setMe(data);
      })
      .catch(() => {
        if (active) setMe(null);
      })
      .finally(() => {
        if (active) setChecked(true);
      });
    return () => {
      active = false;
    };
  }, []);

  if (variant === 'storefront') {
    if (!checked || !me) return null;
    const targetUrl = resolveDashboardUrl(me);
    const isAdmin = (me.roles ?? []).includes('Admin');
    const title = isAdmin
      ? `لوحة إدارة المنصة (${me.fullName})`
      : `لوحة تحكم ${me.store?.name ?? me.fullName}`;

    return (
      <a
        href={targetUrl}
        title={title}
        aria-label={title}
        style={{
          position: 'relative',
          width: 42,
          height: 42,
          borderRadius: 99,
          background: 'var(--sf-accent-soft, #DEF5EA)',
          border: '1px solid var(--sf-accent-border, #B7E4D1)',
          color: 'var(--sf-accent, #0B6B4F)',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          textDecoration: 'none',
          flex: 'none',
          transition: 'transform 220ms ease, box-shadow 220ms ease, background-color 220ms ease'
        }}
      >
        <svg
          aria-hidden="true"
          width="19"
          height="19"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
          <circle cx="12" cy="7" r="4" />
        </svg>
        <span
          aria-hidden="true"
          style={{
            position: 'absolute',
            bottom: 1,
            right: 1,
            width: 9,
            height: 9,
            borderRadius: 99,
            background: 'var(--sf-accent, #0B6B4F)',
            border: '2px solid #FFFFFF'
          }}
        />
      </a>
    );
  }

  // Landing Page variant
  if (me) {
    const targetUrl = resolveDashboardUrl(me);
    const isAdmin = (me.roles ?? []).includes('Admin');
    const label = isAdmin ? 'لوحة الإدارة ←' : 'لوحة التحكم ←';
    const title = isAdmin
      ? `الانتقال إلى لوحة إدارة المنصة (${me.fullName})`
      : `الانتقال إلى لوحة تحكم ${me.store?.name ?? me.fullName}`;

    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <a
          href={targetUrl}
          className="lp-btn-primary"
          style={{ minHeight: 40, padding: '0 20px', fontSize: 13.5 }}
        >
          {label}
        </a>
        <a
          href={targetUrl}
          title={title}
          aria-label={title}
          style={{
            position: 'relative',
            width: 40,
            height: 40,
            borderRadius: 99,
            background: '#DEF5EA',
            border: '1px solid #B7E4D1',
            color: '#0B6B4F',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            textDecoration: 'none',
            flex: 'none'
          }}
        >
          <svg
            aria-hidden="true"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
            <circle cx="12" cy="7" r="4" />
          </svg>
          <span
            aria-hidden="true"
            style={{
              position: 'absolute',
              bottom: 1,
              right: 1,
              width: 9,
              height: 9,
              borderRadius: 99,
              background: '#0B6B4F',
              border: '2px solid #FFFFFF'
            }}
          />
        </a>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
      <a href={`${DASHBOARD_URL}/login`} className="lp-btn-soft" style={{ minHeight: 40, padding: '0 18px', fontSize: 13.5 }}>
        دخول التاجر
      </a>
      <a href={`${DASHBOARD_URL}/login?mode=signup`} className="lp-btn-primary" style={{ minHeight: 40, padding: '0 20px', fontSize: 13.5 }}>
        ابدأ متجرك ←
      </a>
    </div>
  );
}
