import { useState } from 'react';
import type { ProductDetailDto } from '@storology/api-client';
import { Button, StatusBadge, formatEgp } from '@storology/ui';
import { addToCart } from '../../../shared/cart';
import { resolveProductImage } from '../../../shared/productImages';

export function ProductPurchaseIsland({
  storeId,
  slug,
  product
}: {
  storeId: string;
  slug: string;
  product: ProductDetailDto;
}) {
  const defaultVariant = product.variants.find((v) => v.availableStock > 0) ?? product.variants[0];
  const [selectedId, setSelectedId] = useState(defaultVariant?.variantId ?? '');
  const [addedMsg, setAddedMsg] = useState(false);

  const selected = product.variants.find((v) => v.variantId === selectedId) ?? defaultVariant;
  if (!selected) return null;

  const isOutOfStock = selected.availableStock <= 0;

  const handleAdd = (redirectToCart: boolean) => {
    addToCart(storeId, {
      variantId: selected.variantId,
      productId: product.productId,
      productSlug: product.slug,
      productName: product.name,
      variantLabel: selected.displayLabel,
      sku: selected.sku,
      unitPricePiasters: selected.pricePiasters,
      maxStock: selected.availableStock,
      imageUrl: resolveProductImage(product.primaryImageUrl, `${product.slug} ${product.name} ${product.category}`)
    }, 1);

    if (redirectToCart) {
      window.location.href = `/store/${slug}/cart`;
    } else {
      setAddedMsg(true);
      setTimeout(() => setAddedMsg(false), 2500);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <span className="st-heading" style={{ fontSize: 32, color: 'var(--st-primary)' }}>
          {formatEgp(selected.pricePiasters)}
        </span>
        {isOutOfStock ? (
          <StatusBadge label="نفد المخزون" variant="danger" />
        ) : (
          <StatusBadge label={`متاح · ${selected.availableStock} قطعة`} variant="success" />
        )}
      </div>

      {product.variants.length > 0 && (
        <div>
          <div className="st-label" style={{ marginBottom: 8 }}>اختر المقاس / اللون</div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {product.variants.map((v) => {
              const active = v.variantId === selected.variantId;
              return (
                <button
                  key={v.variantId}
                  type="button"
                  className={`st-sf-pill-tab ${active ? 'is-active' : ''}`}
                  disabled={v.availableStock <= 0}
                  onClick={() => setSelectedId(v.variantId)}
                  style={{ opacity: v.availableStock <= 0 ? 0.5 : 1, cursor: v.availableStock <= 0 ? 'not-allowed' : 'pointer' }}
                >
                  {v.displayLabel} ({v.availableStock})
                </button>
              );
            })}
          </div>
        </div>
      )}

      {addedMsg && <div className="st-alert st-alert-success">تمت إضافة المنتج للسلة!</div>}

      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <Button variant="mint" disabled={isOutOfStock} onClick={() => handleAdd(false)} style={{ flex: 1 }}>
          {isOutOfStock ? 'نفد المخزون' : 'أضف للسلة'}
        </Button>
        <button
          type="button"
          className="st-btn st-btn-emerald"
          disabled={isOutOfStock}
          onClick={() => handleAdd(true)}
          style={{ flex: 1 }}
        >
          اشتري الآن ←
        </button>
      </div>

      <div style={{ fontSize: 13, color: 'var(--st-muted)' }}>
        SKU: <span className="ltr">{selected.sku}</span> · الوزن: {selected.weightGrams} جم
      </div>
    </div>
  );
}
