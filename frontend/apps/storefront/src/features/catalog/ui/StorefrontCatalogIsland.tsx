import { useMemo, useState } from 'react';
import type { StorefrontProductCardDto } from '@storology/api-client';
import { CustomSelect, formatEgp } from '@storology/ui';
import { addToCart } from '../../../shared/cart';
import { resolveProductImage } from '../../../shared/productImages';

interface Props {
  storeId: string;
  slug: string;
  products: StorefrontProductCardDto[];
  heading?: string;
  subheading?: string;
}

export function StorefrontCatalogIsland({ storeId, slug, products, heading = 'كل المنتجات', subheading }: Props) {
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
        imageUrl: resolveProductImage(p.primaryImageUrl, `${p.slug} ${p.name} ${p.category}`)
      },
      1
    );
    setAddedId(p.productId);
    setTimeout(() => setAddedId((curr) => (curr === p.productId ? null : curr)), 1600);
  }

  return (
    <section id="catalog" style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      {/* Section Header + Controls */}
      <div
        style={{
          background: 'var(--sf-surface, #FFFFFF)',
          border: '1px solid var(--sf-border, #E3E9E6)',
          borderRadius: 24,
          padding: '18px 22px',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 14
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <h2 style={{ margin: 0, fontSize: 22, fontWeight: 600, color: 'var(--sf-ink, #0C100F)' }}>{heading}</h2>
            <span
              style={{
                background: 'var(--sf-accent-soft, #DEF5EA)',
                border: '1px solid var(--sf-accent-border, #B7E4D1)',
                color: 'var(--sf-accent, #0B6B4F)',
                borderRadius: 99,
                padding: '2px 10px',
                fontSize: 13,
                fontWeight: 600
              }}
            >
              {filtered.length}
            </span>
          </div>
          {subheading && (
            <p style={{ margin: 0, fontSize: 13.5, color: 'var(--sf-muted, #55645E)' }}>{subheading}</p>
          )}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              className={`st-sf-pill-tab ${category === c ? 'is-active' : ''}`}
              onClick={() => setCategory(c)}
            >
              {c}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', flex: '1 1 280px', justifyContent: 'flex-end' }}>
          <input
            id="sf-q"
            type="search"
            aria-label="ابحث في المتجر"
            className="st-input"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث باسم المنتج..."
            style={{ flex: '1 1 180px', maxWidth: 260, height: 42, borderRadius: 14 }}
          />
          <CustomSelect
            id="sf-sort"
            ariaLabel="ترتيب المنتجات"
            pill
            value={sort}
            onChange={(val) => setSort(val as 'latest' | 'price_asc' | 'price_desc')}
            options={[
              { value: 'latest', label: 'الترتيب: الأحدث' },
              { value: 'price_asc', label: 'السعر: من الأقل' },
              { value: 'price_desc', label: 'السعر: من الأعلى' }
            ]}
            style={{ width: 'auto', minWidth: 180 }}
            triggerStyle={{ minHeight: 42, fontSize: 13.5 }}
          />
        </div>
      </div>

      {/* Product Cards Grid */}
      {filtered.length === 0 ? (
        <div
          className="st-card st-sf-fade"
          style={{ padding: 48, textAlign: 'center', alignItems: 'center', color: '#55645E' }}
        >
          <strong style={{ color: '#0C100F', fontSize: 17 }}>لا توجد منتجات مطابقة</strong>
          <span style={{ fontSize: 14 }}>جرّب البحث بكلمة أخرى أو اختر تصنيف «الكل».</span>
        </div>
      ) : (
        <div key={`${category}-${sort}`} className="st-product-grid st-sf-fade">
          {filtered.map((p) => {
            const soldOut = p.totalAvailableStock === 0;
            const isAdded = addedId === p.productId;
            return (
              <article key={p.productId} className="st-product-card">
                <a
                  href={`/store/${slug}/products/${p.slug}`}
                  aria-label={`تفاصيل ${p.name}`}
                  style={{ display: 'block', height: 300, borderRadius: 20, overflow: 'hidden', position: 'relative', background: '#F2F5F3' }}
                >
                  <img
                    src={resolveProductImage(p.primaryImageUrl, `${p.slug} ${p.name} ${p.category}`)}
                    alt={p.name}
                    style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                  />
                  <span
                    style={{
                      position: 'absolute',
                      top: 12,
                      right: 12,
                      background: 'rgba(255, 255, 255, 0.92)',
                      border: '1px solid #DDE7E2',
                      borderRadius: 99,
                      padding: '4px 12px',
                      fontSize: 12.5,
                      fontWeight: 600,
                      color: '#0B6B4F'
                    }}
                  >
                    {p.category}
                  </span>
                </a>

                <div style={{ padding: '4px 8px 0', display: 'flex', flexDirection: 'column', gap: 6, flex: 1 }}>
                  <h3 style={{ margin: 0, fontSize: 17, fontWeight: 600 }}>
                    <a href={`/store/${slug}/products/${p.slug}`} style={{ color: '#0C100F', textDecoration: 'none' }}>
                      {p.name}
                    </a>
                  </h3>
                  <p style={{ margin: 0, color: '#55645E', fontSize: 13.5 }}>{p.variantSummary}</p>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                    <strong style={{ fontSize: 20, fontWeight: 700, color: '#0B6B4F' }}>
                      {formatEgp(p.minPricePiasters)}
                    </strong>
                    <span
                      style={{
                        fontSize: 12.5,
                        fontWeight: 500,
                        padding: '3px 10px',
                        borderRadius: 99,
                        background: soldOut ? '#FDECEC' : '#DEF5EA',
                        color: soldOut ? '#97201A' : '#0B6B4F'
                      }}
                    >
                      {soldOut ? 'نفد المخزون' : `متوفر (${p.totalAvailableStock})`}
                    </span>
                  </div>
                </div>

                {soldOut ? (
                  <button
                    type="button"
                    disabled
                    className="st-btn st-btn-full"
                    style={{ background: '#F3F6F5', color: '#8A9893', cursor: 'not-allowed' }}
                  >
                    نفد المخزون
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleQuickAdd(p)}
                    className={`st-btn st-btn-full ${isAdded ? 'st-btn-mint' : 'st-btn-emerald'}`}
                  >
                    {isAdded ? 'تمت الإضافة للسلة ✓' : 'أضف للسلة'}
                  </button>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
