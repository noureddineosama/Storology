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
  const [hoveredCta, setHoveredCta] = useState(false);
  const [hoveredAvatar, setHoveredAvatar] = useState(false);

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
        onMouseEnter={() => setHoveredAvatar(true)}
        onMouseLeave={() => setHoveredAvatar(false)}
        style={{
          position: 'relative',
          width: 42,
          height: 42,
          borderRadius: 99,
          background: 'var(--sf-accent-soft, #DEF5EA)',
          border: `1.5px solid ${hoveredAvatar ? 'var(--sf-accent, #0B6B4F)' : 'var(--sf-accent-border, #B7E4D1)'}`,
          color: 'var(--sf-accent, #0B6B4F)',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          textDecoration: 'none',
          flex: 'none',
          transform: hoveredAvatar ? 'translateY(-1px)' : 'none',
          boxShadow: hoveredAvatar ? '0 8px 18px -10px rgba(var(--sf-shadow-rgb, 11, 107, 79), 0.5)' : 'none',
          transition: 'transform 220ms ease, box-shadow 220ms ease, border-color 220ms ease'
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
            bottom: 0,
            right: 0,
            width: 10,
            height: 10,
            borderRadius: 99,
            background: 'var(--sf-accent, #0B6B4F)',
            border: '2px solid #FFFFFF'
          }}
        />
      </a>
    );
  }

  // Landing Page variant — fully self-styled (independent of Astro scoped CSS)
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
          onMouseEnter={() => setHoveredCta(true)}
          onMouseLeave={() => setHoveredCta(false)}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            minHeight: 42,
            padding: '0 22px',
            borderRadius: 99,
            background: hoveredCta ? '#095840' : '#0B6B4F',
            color: '#FFFFFF',
            fontSize: 13.5,
            fontWeight: 600,
            textDecoration: 'none',
            whiteSpace: 'nowrap',
            transform: hoveredCta ? 'translateY(-1px)' : 'none',
            boxShadow: hoveredCta
              ? '0 14px 26px -12px rgba(11, 107, 79, 0.65)'
              : '0 10px 22px -14px rgba(11, 107, 79, 0.55)',
            transition: 'background-color 220ms ease, transform 220ms ease, box-shadow 220ms ease'
          }}
        >
          {label}
        </a>

        <a
          href={targetUrl}
          title={title}
          aria-label={title}
          onMouseEnter={() => setHoveredAvatar(true)}
          onMouseLeave={() => setHoveredAvatar(false)}
          style={{
            position: 'relative',
            width: 42,
            height: 42,
            borderRadius: 99,
            background: hoveredAvatar ? '#D2F1E3' : '#E2F6ED',
            border: `1.5px solid ${hoveredAvatar ? '#0B6B4F' : '#B7E4D1'}`,
            color: '#0B6B4F',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            textDecoration: 'none',
            flex: 'none',
            transform: hoveredAvatar ? 'translateY(-1px)' : 'none',
            boxShadow: hoveredAvatar ? '0 10px 20px -12px rgba(11, 107, 79, 0.45)' : 'none',
            transition: 'background-color 220ms ease, border-color 220ms ease, transform 220ms ease, box-shadow 220ms ease'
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
              bottom: 0,
              right: 0,
              width: 10,
              height: 10,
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
      <a
        href={`${DASHBOARD_URL}/login`}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: 42,
          padding: '0 18px',
          borderRadius: 99,
          border: '1px solid #D5E2DC',
          background: '#FFFFFF',
          color: '#0C100F',
          fontSize: 13.5,
          fontWeight: 600,
          textDecoration: 'none',
          whiteSpace: 'nowrap'
        }}
      >
        دخول التاجر
      </a>
      <a
        href={`${DASHBOARD_URL}/login?mode=signup`}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: 42,
          padding: '0 20px',
          borderRadius: 99,
          background: '#0B6B4F',
          color: '#FFFFFF',
          fontSize: 13.5,
          fontWeight: 600,
          textDecoration: 'none',
          whiteSpace: 'nowrap',
          boxShadow: '0 10px 22px -14px rgba(11, 107, 79, 0.55)'
        }}
      >
        ابدأ متجرك ←
      </a>
    </div>
  );
}
