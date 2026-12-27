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
    <a href={`/s/${slug}/cart`} className="st-btn st-btn-dark" style={{ minHeight: 42, padding: '0 20px', fontSize: 14 }}>
      السلة ({count})
    </a>
  );
}
