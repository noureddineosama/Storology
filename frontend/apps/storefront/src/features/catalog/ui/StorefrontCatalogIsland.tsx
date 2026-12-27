import { useMemo, useState } from 'react';
import type { StorefrontProductCardDto } from '@storology/api-client';
import { ProductArtwork, formatEgp } from '@storology/ui';
import { addToCart } from '../../../shared/cart';
import { PUBLIC_API_URL } from '../../../shared/api';

interface Props {
  storeId: string;
  slug: string;
  products: StorefrontProductCardDto[];
}

export function StorefrontCatalogIsland({ storeId, slug, products }: Props) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('الكل');
  const [sort, setSort] = useState<'latest' | 'price_asc' | 'price_desc'>('latest');
  const [addedId, setAddedId] = useState<string | null>(null);

  const categories = useMemo(
    () => ['الكل', ...Array.from(new Set(products.map((p) => p.category).filter(Boolean)))],
    [products]
  );

  const filtered = useMemo(() => {
    let list = products;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter((p) => p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q));
    }
    if (category !== 'الكل') {
      list = list.filter((p) => p.category === category);
    }
    if (sort === 'price_asc') {
      list = [...list].sort((a, b) => a.minPricePiasters - b.minPricePiasters);
    } else if (sort === 'price_desc') {
      list = [...list].sort((a, b) => b.minPricePiasters - a.minPricePiasters);
    }
    return list;
  }, [products, search, category, sort]);

  function handleQuickAdd(p: StorefrontProductCardDto) {
    if (p.totalAvailableStock === 0) return;
    addToCart(
      storeId,
      {
        productId: p.productId,
        productSlug: p.slug,
        variantId: p.defaultVariantId,
        productName: p.name,
        variantLabel: p.variantSummary,
        sku: p.slug.toUpperCase(),
        unitPricePiasters: p.minPricePiasters,
        maxStock: p.totalAvailableStock,
        imageUrl: p.primaryImageUrl ? `${PUBLIC_API_URL}${p.primaryImageUrl}` : null
      },
      1
    );
    setAddedId(p.productId);
    setTimeout(() => setAddedId((curr) => (curr === p.productId ? null : curr)), 1600);
  }

  return (
    <div id="catalog" style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
      <h2 style={{ fontSize: 30 }}>كل المنتجات</h2>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
        <div className="st-field">
          <label htmlFor="sf-q" className="st-label">ابحث في المتجر</label>
          <input
            id="sf-q"
            className="st-input"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث باسم المنتج..."
          />
        </div>
        <div className="st-field">
          <label htmlFor="sf-cat" className="st-label">التصنيف</label>
          <select id="sf-cat" className="st-select" value={category} onChange={(e) => setCategory(e.target.value)}>
            {categories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
        <div className="st-field">
          <label htmlFor="sf-sort" className="st-label">الترتيب</label>
          <select
            id="sf-sort"
            className="st-select"
            value={sort}
            onChange={(e) => setSort(e.target.value as 'latest' | 'price_asc' | 'price_desc')}
          >
            <option value="latest">الأحدث</option>
            <option value="price_asc">السعر: من الأقل</option>
            <option value="price_desc">السعر: من الأعلى</option>
          </select>
        </div>
      </div>

      <div className="st-product-grid">
        {filtered.map((p) => {
          const soldOut = p.totalAvailableStock === 0;
          const isAdded = addedId === p.productId;
          return (
            <article key={p.productId} className="st-product-card">
              <a href={`/s/${slug}/products/${p.slug}`} aria-label={`تفاصيل ${p.name}`}>
                <ProductArtwork
                  imageUrl={p.primaryImageUrl ? `${PUBLIC_API_URL}${p.primaryImageUrl}` : null}
                  alt={p.name}
                  hint={`${p.slug} ${p.name} ${p.category}`}
                  height={320}
                />
              </a>
              <div style={{ padding: '0 8px' }}>
                <h3 style={{ fontSize: 18 }}>
                  <a href={`/s/${slug}/products/${p.slug}`} style={{ color: '#0B1210' }}>{p.name}</a>
                </h3>
                <p style={{ color: '#5B6964', fontSize: 14 }}>{p.variantSummary}</p>
                <strong style={{ fontSize: 20 }}>{formatEgp(p.minPricePiasters)}</strong>
              </div>
              {soldOut ? (
                <button type="button" disabled className="st-btn st-btn-full">
                  نفد المخزون
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleQuickAdd(p)}
                  className={`st-btn st-btn-full ${isAdded ? 'st-btn-mint' : 'st-btn-dark'}`}
                >
                  {isAdded ? 'تمت الإضافة ✓' : 'أضف للسلة'}
                </button>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
