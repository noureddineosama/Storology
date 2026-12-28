import { useEffect, useState } from 'react';
import { readCart } from '../../../shared/cart';

export function CartBadgeIsland({ storeId, slug }: { storeId: string; slug: string }) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    const sync = () => {
      const items = readCart(storeId);
      setCount(items.reduce((acc, i) => acc + i.quantity, 0));
    };
    sync();
    window.addEventListener('storology:cart-updated', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('storology:cart-updated', sync);
      window.removeEventListener('storage', sync);
    };
  }, [storeId]);

  return (
    <a
      href={`/store/${slug}/cart`}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 8,
        minHeight: 42,
        padding: '0 18px',
        borderRadius: 99,
        background: count > 0 ? 'var(--sf-accent, #0B6B4F)' : 'var(--sf-accent-soft, #DEF5EA)',
        border: `1px solid ${count > 0 ? 'var(--sf-accent, #0B6B4F)' : 'var(--sf-accent-border, #B7E4D1)'}`,
        color: count > 0 ? '#FFFFFF' : 'var(--sf-accent, #0B6B4F)',
        fontSize: 14,
        fontWeight: 600,
        textDecoration: 'none',
        transition: 'background-color 260ms ease, color 260ms ease, transform 260ms ease'
      }}
    >
      <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="9" cy="20" r="1.5" />
        <circle cx="17" cy="20" r="1.5" />
        <path d="M3 4h2l2.4 11.2a2 2 0 002 1.6h8.2a2 2 0 002-1.5L21 8H7" />
      </svg>
      <span>السلة</span>
      <span
        style={{
          minWidth: 22,
          height: 22,
          padding: '0 6px',
          borderRadius: 99,
          background: count > 0 ? 'rgba(255,255,255,0.2)' : '#FFFFFF',
          color: count > 0 ? '#FFFFFF' : 'var(--sf-accent, #0B6B4F)',
          fontSize: 12.5,
          fontWeight: 700,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center'
        }}
      >
        {count}
      </span>
    </a>
  );
}
