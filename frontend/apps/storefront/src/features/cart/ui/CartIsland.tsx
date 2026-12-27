import { useEffect, useState } from 'react';
import { Button, Card, EmptyState, Stepper, formatEgp } from '@storology/ui';
import { type CartItem, readCart, writeCart } from '../../../shared/cart';
import { resolveProductImage } from '../../../shared/productImages';

export function CartIsland({
  storeId,
  slug,
  flatShippingFeePiasters
}: {
  storeId: string;
  slug: string;
  flatShippingFeePiasters: number;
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

  const subtotal = items.reduce((acc, i) => acc + i.unitPricePiasters * i.quantity, 0);
  const total = subtotal + (items.length > 0 ? flatShippingFeePiasters : 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
      <Stepper steps={['السلة', 'البيانات والشحن', 'الدفع', 'التأكيد']} activeIndex={0} />
      <h1 style={{ fontSize: 34 }}>سلة المشتريات</h1>

      {items.length === 0 ? (
        <EmptyState
          title="السلة فاضية"
          description="لسه ما ضفتش أي منتج."
          action={
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
              <a href={`/s/${slug}`} className="st-btn st-btn-emerald">تصفّح المنتجات ←</a>
              {lastRemoved && (
                <Button variant="outline" onClick={undoRemove}>تراجع عن الحذف</Button>
              )}
            </div>
          }
        />
      ) : (
        <div className="st-two-col">
          <div className="st-two-col-main">
            <Card>
              <div><h2 style={{ fontSize: 20 }}>المنتجات</h2></div>
              {items.map((item) => (
                <div key={item.variantId} style={{ display: 'flex', flexDirection: 'column', gap: 14, paddingBottom: 16, borderBottom: '1px solid var(--st-border)' }}>
                  <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
                    <div style={{ width: 72, height: 72, borderRadius: 14, overflow: 'hidden', border: '1px solid #DDE7E2', flex: 'none' }}>
                      <img
                        src={resolveProductImage(item.imageUrl, `${item.productSlug} ${item.productName}`)}
                        alt={item.productName}
                        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                      />
                    </div>
                    <div style={{ flex: 1 }}>
                      <strong>{item.productName}</strong>
                      <p style={{ color: 'var(--st-muted)', fontSize: 14 }}>
                        {item.variantLabel} · {formatEgp(item.unitPricePiasters)} للقطعة
                      </p>
                    </div>
                    <strong style={{ whiteSpace: 'nowrap' }}>{formatEgp(item.unitPricePiasters * item.quantity)}</strong>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center' }}>
                    <Button variant="outline" style={{ padding: '0 20px' }} onClick={() => updateQty(item.variantId, -1)} aria-label="قلل الكمية">−</Button>
                    <strong>{item.quantity}</strong>
                    <Button variant="outline" style={{ padding: '0 20px' }} onClick={() => updateQty(item.variantId, 1)} aria-label="زود الكمية">+</Button>
                    <Button variant="danger-soft" onClick={() => removeItem(item.variantId)}>حذف</Button>
                  </div>
                </div>
              ))}
            </Card>
          </div>

          <aside className="st-two-col-aside">
            <Card>
              <div><h2 style={{ fontSize: 20 }}>الملخص</h2></div>
              <div className="st-kv"><span className="st-kv-label">المنتجات</span><span>{formatEgp(subtotal)}</span></div>
              <div className="st-kv"><span className="st-kv-label">الشحن</span><span>{formatEgp(flatShippingFeePiasters)}</span></div>
              <div className="st-kv-total"><span>الإجمالي</span><span>{formatEgp(total)}</span></div>
              <a href={`/s/${slug}/checkout`} className="st-btn st-btn-emerald st-btn-full">إتمام الشراء ←</a>
              <a href={`/s/${slug}`} className="st-btn st-btn-outline st-btn-full">كمّل تسوّق</a>
            </Card>
          </aside>
        </div>
      )}
    </div>
  );
}
