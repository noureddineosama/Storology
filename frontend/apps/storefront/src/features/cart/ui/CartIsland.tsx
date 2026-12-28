import { useEffect, useState } from 'react';
import { formatEgp } from '@storology/ui';
import { type CartItem, readCart, writeCart } from '../../../shared/cart';
import { resolveProductImage } from '../../../shared/productImages';

const STEPS = ['السلة', 'البيانات والشحن', 'الدفع', 'التأكيد'] as const;

export function CartIsland({
  storeId,
  slug,
  flatShippingFeePiasters,
  deliveryEta
}: {
  storeId: string;
  slug: string;
  flatShippingFeePiasters: number;
  deliveryEta?: string | null;
}) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [lastRemoved, setLastRemoved] = useState<CartItem | null>(null);

  useEffect(() => {
    setItems(readCart(storeId));
  }, [storeId]);

  const updateQty = (variantId: string, delta: number) => {
    const next = items.map((i) =>
      i.variantId === variantId
        ? { ...i, quantity: Math.max(1, Math.min(i.maxStock, i.quantity + delta)) }
        : i
    );
    setItems(next);
    writeCart(storeId, next);
  };

  const removeItem = (variantId: string) => {
    const found = items.find((i) => i.variantId === variantId) ?? null;
    const next = items.filter((i) => i.variantId !== variantId);
    setLastRemoved(found);
    setItems(next);
    writeCart(storeId, next);
  };

  const undoRemove = () => {
    if (!lastRemoved) return;
    const next = [...items, lastRemoved];
    setItems(next);
    writeCart(storeId, next);
    setLastRemoved(null);
  };

  const itemCount = items.reduce((acc, i) => acc + i.quantity, 0);
  const subtotal = items.reduce((acc, i) => acc + i.unitPricePiasters * i.quantity, 0);
  const total = subtotal + (items.length > 0 ? flatShippingFeePiasters : 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      {/* Polished Theme-Aware Stepper Card */}
      <nav
        aria-label="خطوات الشراء"
        style={{
          background: 'var(--sf-surface, #FFFFFF)',
          border: '1px solid var(--sf-border, #E3E9E6)',
          borderRadius: 22,
          padding: '14px 20px',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
          gap: 10
        }}
      >
        {STEPS.map((label, idx) => {
          const active = idx === 0;
          return (
            <div
              key={label}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '10px 14px',
                borderRadius: 14,
                background: active ? 'var(--sf-accent-soft, #DEF5EA)' : 'transparent',
                border: `1px solid ${active ? 'var(--sf-accent-border, #B7E4D1)' : 'transparent'}`
              }}
            >
              <span
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 99,
                  flex: 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 13,
                  fontWeight: 700,
                  background: active ? 'var(--sf-accent, #0B6B4F)' : 'var(--sf-bg, #EEF2F0)',
                  color: active ? '#FFFFFF' : 'var(--sf-muted, #55645E)'
                }}
              >
                {idx + 1}
              </span>
              <span
                style={{
                  fontSize: 14,
                  fontWeight: active ? 600 : 500,
                  color: active ? 'var(--sf-ink, #0C100F)' : 'var(--sf-muted, #55645E)'
                }}
              >
                {label}
              </span>
            </div>
          );
        })}
      </nav>

      {/* Page Title */}
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h1 style={{ margin: 0, fontSize: 30, fontWeight: 700, color: 'var(--sf-ink, #0C100F)' }}>سلة المشتريات</h1>
            {itemCount > 0 && (
              <span
                style={{
                  padding: '4px 12px',
                  borderRadius: 99,
                  background: 'var(--sf-accent-soft, #DEF5EA)',
                  border: '1px solid var(--sf-accent-border, #B7E4D1)',
                  color: 'var(--sf-accent, #0B6B4F)',
                  fontSize: 13,
                  fontWeight: 600
                }}
              >
                {itemCount} {itemCount === 1 ? 'منتج' : 'منتجات'}
              </span>
            )}
          </div>
          <p style={{ margin: 0, fontSize: 14.5, color: 'var(--sf-muted, #55645E)' }}>
            راجع الكميات وتأكد من تفاصيل طلبك قبل الانتقال للشحن والدفع.
          </p>
        </div>

        {lastRemoved && items.length > 0 && (
          <button
            type="button"
            onClick={undoRemove}
            style={{
              minHeight: 40,
              padding: '0 16px',
              borderRadius: 99,
              border: '1px solid var(--sf-accent-border, #B7E4D1)',
              background: 'var(--sf-accent-soft, #DEF5EA)',
              color: 'var(--sf-accent, #0B6B4F)',
              fontFamily: 'inherit',
              fontSize: 13.5,
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            تراجع عن حذف «{lastRemoved.productName}»
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <section
          className="st-card"
          style={{
            padding: '56px 24px',
            alignItems: 'center',
            textAlign: 'center',
            gap: 14
          }}
        >
          <span
            style={{
              width: 64,
              height: 64,
              borderRadius: 20,
              background: 'var(--sf-accent-soft, #DEF5EA)',
              color: 'var(--sf-accent, #0B6B4F)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="9" cy="21" r="1" />
              <circle cx="20" cy="21" r="1" />
              <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
            </svg>
          </span>
          <h2 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: 'var(--sf-ink, #0C100F)' }}>السلة فاضية حاليًا</h2>
          <p style={{ margin: 0, fontSize: 15, color: 'var(--sf-muted, #55645E)' }}>
            استكشف منتجات المتجر وأضف ما تحتاجه للسلة.
          </p>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center', marginTop: 8 }}>
            <a href={`/store/${slug}`} className="st-btn st-btn-emerald" style={{ minHeight: 48, padding: '0 26px' }}>
              تصفّح المنتجات ←
            </a>
            {lastRemoved && (
              <button
                type="button"
                onClick={undoRemove}
                className="st-btn st-btn-outline"
                style={{ minHeight: 48, padding: '0 22px', background: 'var(--sf-surface)' }}
              >
                تراجع عن الحذف
              </button>
            )}
          </div>
        </section>
      ) : (
        <div className="st-cart-layout">
          {/* Cart Items Card */}
          <section className="st-card" style={{ padding: '24px 26px', gap: 0 }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                paddingBottom: 16,
                borderBottom: '1px solid var(--sf-border, #E3E9E6)'
              }}
            >
              <h2 style={{ margin: 0, fontSize: 19, fontWeight: 600, color: 'var(--sf-ink, #0C100F)' }}>المنتجات</h2>
              <span style={{ fontSize: 13.5, color: 'var(--sf-muted, #55645E)' }}>
                {items.length} {items.length === 1 ? 'صنف' : 'أصناف'}
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {items.map((item, idx) => (
                <div
                  key={item.variantId}
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 16,
                    padding: '20px 0',
                    borderBottom: idx < items.length - 1 ? '1px solid var(--sf-border, #E3E9E6)' : 'none'
                  }}
                >
                  {/* Thumbnail + Details */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 16, flex: '1 1 280px', minWidth: 0 }}>
                    <a
                      href={`/store/${slug}/products/${item.productSlug}`}
                      style={{
                        width: 88,
                        height: 88,
                        borderRadius: 18,
                        overflow: 'hidden',
                        border: '1px solid var(--sf-border, #E3E9E6)',
                        background: 'var(--sf-surface-soft, #FAFDFB)',
                        flex: 'none',
                        display: 'block'
                      }}
                    >
                      <img
                        src={resolveProductImage(item.imageUrl, `${item.productSlug} ${item.productName}`)}
                        alt={item.productName}
                        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                      />
                    </a>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 5, minWidth: 0 }}>
                      <a
                        href={`/store/${slug}/products/${item.productSlug}`}
                        style={{
                          fontSize: 16.5,
                          fontWeight: 600,
                          color: 'var(--sf-ink, #0C100F)',
                          textDecoration: 'none'
                        }}
                      >
                        {item.productName}
                      </a>
                      <span style={{ fontSize: 13.5, color: 'var(--sf-muted, #55645E)' }}>
                        {item.variantLabel}
                      </span>
                      <span style={{ fontSize: 13, color: 'var(--sf-muted, #55645E)' }}>
                        سعر القطعة: <strong style={{ color: 'var(--sf-ink, #0C100F)' }}>{formatEgp(item.unitPricePiasters)}</strong>
                      </span>
                    </div>
                  </div>

                  {/* Quantity Control + Line Total + Delete */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
                    <div
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        padding: 4,
                        borderRadius: 99,
                        border: '1px solid var(--sf-border, #E3E9E6)',
                        background: 'var(--sf-surface-soft, #FAFDFB)'
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => updateQty(item.variantId, -1)}
                        disabled={item.quantity <= 1}
                        aria-label="قلل الكمية"
                        style={{
                          width: 34,
                          height: 34,
                          borderRadius: 99,
                          border: 0,
                          background: '#FFFFFF',
                          color: 'var(--sf-ink, #0C100F)',
                          fontSize: 17,
                          fontWeight: 600,
                          cursor: item.quantity <= 1 ? 'not-allowed' : 'pointer',
                          opacity: item.quantity <= 1 ? 0.45 : 1,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center'
                        }}
                      >
                        −
                      </button>
                      <span style={{ minWidth: 30, textAlign: 'center', fontSize: 15, fontWeight: 700, color: 'var(--sf-ink, #0C100F)' }}>
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQty(item.variantId, 1)}
                        disabled={item.quantity >= item.maxStock}
                        aria-label="زود الكمية"
                        style={{
                          width: 34,
                          height: 34,
                          borderRadius: 99,
                          border: 0,
                          background: '#FFFFFF',
                          color: 'var(--sf-ink, #0C100F)',
                          fontSize: 17,
                          fontWeight: 600,
                          cursor: item.quantity >= item.maxStock ? 'not-allowed' : 'pointer',
                          opacity: item.quantity >= item.maxStock ? 0.45 : 1,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center'
                        }}
                      >
                        +
                      </button>
                    </div>

                    <strong
                      style={{
                        minWidth: 84,
                        textAlign: 'left',
                        fontSize: 18,
                        fontWeight: 700,
                        color: 'var(--sf-accent, #0B6B4F)',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      {formatEgp(item.unitPricePiasters * item.quantity)}
                    </strong>

                    <button
                      type="button"
                      onClick={() => removeItem(item.variantId)}
                      aria-label={`حذف ${item.productName}`}
                      title="حذف من السلة"
                      style={{
                        width: 38,
                        height: 38,
                        borderRadius: 99,
                        border: '1px solid #F3D4D1',
                        background: '#FDF2F2',
                        color: '#B42318',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer'
                      }}
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <polyline points="3 6 5 6 21 6" />
                        <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                        <path d="M10 11v6M14 11v6" />
                      </svg>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Sticky Order Summary Card */}
          <aside style={{ position: 'sticky', top: 96 }}>
            <section className="st-card" style={{ padding: '24px 26px', gap: 16 }}>
              <h2 style={{ margin: 0, fontSize: 19, fontWeight: 600, color: 'var(--sf-ink, #0C100F)' }}>ملخص الطلب</h2>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14.5 }}>
                  <span style={{ color: 'var(--sf-muted, #55645E)' }}>إجمالي المنتجات ({itemCount})</span>
                  <strong style={{ color: 'var(--sf-ink, #0C100F)' }}>{formatEgp(subtotal)}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14.5 }}>
                  <span style={{ color: 'var(--sf-muted, #55645E)' }}>الشحن الثابت</span>
                  <strong style={{ color: 'var(--sf-ink, #0C100F)' }}>{formatEgp(flatShippingFeePiasters)}</strong>
                </div>
              </div>

              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '14px 16px',
                  borderRadius: 16,
                  background: 'var(--sf-accent-soft, #DEF5EA)',
                  border: '1px solid var(--sf-accent-border, #B7E4D1)'
                }}
              >
                <span style={{ fontSize: 15, fontWeight: 600, color: 'var(--sf-ink, #0C100F)' }}>الإجمالي الكلي</span>
                <strong style={{ fontSize: 22, fontWeight: 700, color: 'var(--sf-accent, #0B6B4F)' }}>{formatEgp(total)}</strong>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <a href={`/store/${slug}/checkout`} className="st-btn st-btn-emerald st-btn-full" style={{ minHeight: 50, fontSize: 15 }}>
                  إتمام الشراء ←
                </a>
                <a
                  href={`/store/${slug}`}
                  className="st-btn st-btn-outline st-btn-full"
                  style={{
                    minHeight: 46,
                    fontSize: 14.5,
                    background: 'var(--sf-surface, #FFFFFF)',
                    borderColor: 'var(--sf-border, #E3E9E6)',
                    color: 'var(--sf-ink, #0C100F)'
                  }}
                >
                  كمّل تسوّق
                </a>
              </div>

              <div
                style={{
                  paddingTop: 12,
                  borderTop: '1px solid var(--sf-border, #E3E9E6)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                  fontSize: 12.5,
                  color: 'var(--sf-muted, #55645E)'
                }}
              >
                <span>✓ توصيل خلال {deliveryEta || '2 إلى 4 أيام عمل'}</span>
                <span>✓ دفع إلكتروني آمن وتتبع مباشر للشحنة</span>
              </div>
            </section>
          </aside>
        </div>
      )}
    </div>
  );
}
