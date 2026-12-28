import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@storology/api-client';
import { Button, Card, Field, StatusBadge } from '@storology/ui';
import { API_BASE_URL, api } from '../../../shared/api';

interface EditableVariant {
  variantId?: string | null;
  sku: string;
  size: string;
  color: string;
  priceEgp: string;
  stockOnHand: string;
  weightGrams: string;
}

export function ProductEditPage() {
  const { productId } = useParams<{ productId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: product, isLoading } = useQuery({
    queryKey: ['product', productId],
    queryFn: () => api.getProduct(productId!),
    enabled: Boolean(productId)
  });

  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [isPublished, setIsPublished] = useState(true);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [variants, setVariants] = useState<EditableVariant[]>([]);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!product) return;
    setName(product.name);
    setCategory(product.category);
    setDescription(product.description ?? '');
    setIsPublished(product.isPublished);
    setImageUrl(product.primaryImageUrl ?? null);
    setVariants(
      product.variants.map((v) => ({
        variantId: v.variantId,
        sku: v.sku,
        size: v.size ?? '',
        color: v.color ?? '',
        priceEgp: String(v.pricePiasters / 100),
        stockOnHand: String(v.stockOnHand),
        weightGrams: String(v.weightGrams)
      }))
    );
  }, [product]);

  const updateMutation = useMutation({
    mutationFn: () =>
      api.updateProduct(productId!, {
        name,
        category,
        description,
        primaryImageUrl: imageUrl,
        galleryUrls: imageUrl ? [imageUrl] : [],
        isPublished,
        isFeatured: product?.isFeatured ?? false,
        variants: variants.map((v) => ({
          variantId: v.variantId ?? null,
          sku: v.sku,
          size: v.size || null,
          color: v.color || null,
          pricePiasters: Math.round(Number(v.priceEgp) * 100),
          stockOnHand: Number(v.stockOnHand),
          weightGrams: Number(v.weightGrams || 0)
        }))
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['products'] });
      await queryClient.invalidateQueries({ queryKey: ['product', productId] });
      setSaved(true);
      setError(null);
    },
    onError: (err) => {
      setError(err instanceof ApiError ? err.message : 'تعذر حفظ التعديلات.');
      setSaved(false);
    }
  });

  const deleteMutation = useMutation({
    mutationFn: () => api.deleteProduct(productId!),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['products'] });
      navigate('/products', { replace: true });
    }
  });

  if (isLoading || !product) return <div>جاري تحميل المنتج...</div>;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <h1>تعديل المنتج</h1>
          {saved && <StatusBadge label="تم الحفظ" variant="success" />}
        </div>
        <Button variant="outline" onClick={() => navigate('/products')}>العودة للمنتجات</Button>
      </div>

      {error && <div className="st-alert st-alert-danger" role="alert">{error}</div>}

      <div className="st-two-col">
        <Card>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateMutation.mutate();
            }}
            style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
          >
            <Field label="اسم المنتج" value={name} onChange={(e) => setName(e.target.value)} required />
            <Field label="التصنيف" value={category} onChange={(e) => setCategory(e.target.value)} />
            <div className="st-field">
              <label className="st-label">الوصف</label>
              <textarea className="st-textarea" value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input type="checkbox" checked={isPublished} onChange={(e) => setIsPublished(e.target.checked)} />
              منشور في المتجر
            </label>

            <h3>المتغيرات والأسعار والمخزون</h3>
            {variants.map((v, idx) => (
              <div key={v.variantId ?? idx} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 10, padding: 12, background: 'var(--st-bg)', borderRadius: 16 }}>
                <Field label="SKU" ltr value={v.sku} onChange={(e) => setVariants((prev) => prev.map((x, i) => i === idx ? { ...x, sku: e.target.value } : x))} />
                <Field label="المقاس" value={v.size} onChange={(e) => setVariants((prev) => prev.map((x, i) => i === idx ? { ...x, size: e.target.value } : x))} />
                <Field label="اللون" value={v.color} onChange={(e) => setVariants((prev) => prev.map((x, i) => i === idx ? { ...x, color: e.target.value } : x))} />
                <Field label="السعر (ج.م)" type="number" ltr value={v.priceEgp} onChange={(e) => setVariants((prev) => prev.map((x, i) => i === idx ? { ...x, priceEgp: e.target.value } : x))} />
                <Field label="المخزون" type="number" ltr value={v.stockOnHand} onChange={(e) => setVariants((prev) => prev.map((x, i) => i === idx ? { ...x, stockOnHand: e.target.value } : x))} />
              </div>
            ))}

            <Button type="submit" variant="dark" disabled={updateMutation.isPending}>
              {updateMutation.isPending ? 'جاري الحفظ...' : 'حفظ التعديلات'}
            </Button>
          </form>
        </Card>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Card>
            <h3 style={{ marginBottom: 12 }}>صورة المنتج</h3>
            {imageUrl ? (
              <img src={`${API_BASE_URL}${imageUrl}`} alt={name} style={{ width: '100%', maxHeight: 240, objectFit: 'cover', borderRadius: 18, marginBottom: 12 }} />
            ) : (
              <div style={{ height: 140, borderRadius: 18, background: 'var(--st-bg)', display: 'grid', placeItems: 'center', color: 'var(--st-muted)', marginBottom: 12 }}>
                لا توجد صورة
              </div>
            )}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const res = await api.uploadImage(file);
                setImageUrl(res.url);
              }}
            />
          </Card>

          <Card>
            <h3 style={{ color: 'var(--st-danger-fg)', marginBottom: 8 }}>منطقة الخطر</h3>
            <p style={{ fontSize: 13, color: 'var(--st-muted)', marginTop: 0 }}>الحذف لن يمسح الطلبات القديمة، لكنه سيخفي المنتج من المتجر.</p>
            {!confirmDelete ? (
              <Button variant="danger-soft" onClick={() => setConfirmDelete(true)}>حذف المنتج</Button>
            ) : (
              <div style={{ display: 'flex', gap: 8 }}>
                <Button variant="danger-solid" onClick={() => deleteMutation.mutate()} disabled={deleteMutation.isPending}>أيوه احذف</Button>
                <Button variant="outline" onClick={() => setConfirmDelete(false)}>إلغاء</Button>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
