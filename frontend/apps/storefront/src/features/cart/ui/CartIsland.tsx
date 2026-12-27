import { useEffect, useState } from 'react';
import { Button, Card, EmptyState, Stepper, formatEgp } from '@storology/ui';
import { type CartItem, readCart, writeCart } from '../../../shared/cart';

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
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <Stepper steps={['السلة', 'بيانات الشحن', 'الدفع', 'تأكيد الطلب']} activeIndex={0} />

      {items.length === 0 ? (
        <EmptyState
          title="السلة فاضية"
          description="أضف منتجات من المتجر للبدء في إتمام طلبك."
          action={
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
              <a href={`/s/${slug}`} className="st-btn st-btn-mint">تصفّح المنتجات</a>
              {lastRemoved && (
                <Button variant="outline" onClick={undoRemove}>تراجع عن الحذف</Button>
              )}
            </div>
          }
        />
      ) : (
        <div className="st-two-col">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {items.map((item) => (
              <Card key={item.variantId}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                  <div>
                    <h3 style={{ marginBottom: 4 }}>{item.productName}</h3>
                    <div style={{ fontSize: 13, color: 'var(--st-muted)' }}>{item.variantLabel} · <span className="ltr">{item.sku}</span></div>
                    <div style={{ fontWeight: 600, marginTop: 6 }}>{formatEgp(item.unitPricePiasters)} للقطعة</div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <Button variant="outline" onClick={() => updateQty(item.variantId, -1)} aria-label="تقليل الكمية">−</Button>
                    <strong style={{ minWidth: 28, textAlign: 'center' }}>{item.quantity}</strong>
                    <Button variant="outline" onClick={() => updateQty(item.variantId, 1)} aria-label="زيادة الكمية">+</Button>
                    <Button variant="danger-soft" onClick={() => removeItem(item.variantId)}>حذف</Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>

          <Card>
            <h2 style={{ marginBottom: 16 }}>ملخص الطلب</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>المنتجات</span>
                <span>{formatEgp(subtotal)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>الشحن الثابت</span>
                <span>{formatEgp(flatShippingFeePiasters)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: 20, borderTop: '1px solid var(--st-border)', paddingTop: 12 }}>
                <span>الإجمالي</span>
                <span style={{ color: 'var(--st-primary)' }}>{formatEgp(total)}</span>
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 20 }}>
              <a href={`/s/${slug}/checkout`} className="st-btn st-btn-mint st-btn-full">إتمام الشراء ←</a>
              <a href={`/s/${slug}`} className="st-btn st-btn-outline st-btn-full">كمّل تسوّق</a>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
