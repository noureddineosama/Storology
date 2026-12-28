export interface CartItem {
  variantId: string;
  productId: string;
  productSlug: string;
  productName: string;
  variantLabel: string;
  sku: string;
  unitPricePiasters: number;
  maxStock: number;
  quantity: number;
  imageUrl?: string | null;
}

const storageKey = (storeId: string) => `storology:cart:${storeId}`;

export function readCart(storeId: string): CartItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(storageKey(storeId));
    return raw ? (JSON.parse(raw) as CartItem[]) : [];
  } catch {
    return [];
  }
}

export function writeCart(storeId: string, items: CartItem[]): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(storageKey(storeId), JSON.stringify(items));
  window.dispatchEvent(new CustomEvent('storology:cart-updated', { detail: { storeId } }));
}

export function addToCart(storeId: string, incoming: Omit<CartItem, 'quantity'>, qty = 1): CartItem[] {
  const items = readCart(storeId);
  const existing = items.find((i) => i.variantId === incoming.variantId);
  if (existing) {
    existing.quantity = Math.min(existing.maxStock, existing.quantity + qty);
  } else {
    items.push({ ...incoming, quantity: Math.min(incoming.maxStock, Math.max(1, qty)) });
  }
  writeCart(storeId, items);
  return items;
}

export function clearCart(storeId: string): void {
  writeCart(storeId, []);
}
