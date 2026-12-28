import { PUBLIC_API_URL } from './api';

export function resolveProductImage(
  primaryImageUrl: string | null | undefined,
  hint: string
): string {
  if (primaryImageUrl) {
    if (primaryImageUrl.startsWith('http')) return primaryImageUrl;
    if (primaryImageUrl.startsWith('/product-') || primaryImageUrl.startsWith('/store-')) {
      return primaryImageUrl;
    }
    return `${PUBLIC_API_URL}${primaryImageUrl.startsWith('/') ? '' : '/'}${primaryImageUrl}`;
  }

  const h = hint.toLowerCase();
  if (h.includes('hoodie') || h.includes('هودي') || h.includes('شتوي')) {
    return '/product-hoodie.jpg';
  }
  if (h.includes('kids') || h.includes('أطفال') || h.includes('اطفال')) {
    return '/product-kids.jpg';
  }
  if (h.includes('tee') || h.includes('تيشيرت') || h.includes('قطن')) {
    return '/product-tee.jpg';
  }
  return '/store-cover-default.jpg';
}
