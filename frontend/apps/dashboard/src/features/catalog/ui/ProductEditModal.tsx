import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@storology/api-client';
import { Button, Field } from '@storology/ui';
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

interface ProductEditModalProps {
  productId: string;
  onClose: () => void;
}

export function ProductEditModal({ productId, onClose }: ProductEditModalProps) {
  const queryClient = useQueryClient();

  const { data: product, isLoading } = useQuery({
    queryKey: ['product', productId],
    queryFn: () => api.getProduct(productId),
    enabled: Boolean(productId)
  });

  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [isPublished, setIsPublished] = useState(true);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [variants, setVariants] = useState<EditableVariant[]>([]);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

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
      api.updateProduct(productId, {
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
      await queryClient.invalidateQueries({ queryKey: ['dashboard-products-stats'] });
      onClose();
    },
    onError: (err) => {
      setError(err instanceof ApiError ? err.message : 'تعذر حفظ التعديلات.');
    }
  });

  const deleteMutation = useMutation({
    mutationFn: () => api.deleteProduct(productId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['products'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard-products-stats'] });
      onClose();
    },
    onError: (err) => {
      setError(err instanceof ApiError ? err.message : 'تعذر حذف المنتج.');
    }
  });

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const res = await api.uploadImage(file);
      setImageUrl(res.url);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر رفع الصورة.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-product-modal-title"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(10, 16, 15, 0.52)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
        zIndex: 100
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 800,
          maxHeight: '90dvh',
          overflowY: 'auto',
          background: '#FFFFFF',
          border: '1px solid var(--st-border)',
          borderRadius: 24,
          padding: '24px 28px',
          boxShadow: '0 24px 64px rgba(10, 16, 15, 0.28)'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
          <h2 id="edit-product-modal-title" style={{ margin: 0, fontSize: 20, fontWeight: 600 }}>تعديل المنتج</h2>
          <button
            type="button"
            aria-label="إغلاق"
            onClick={onClose}
            style={{
              width: 36,
              height: 36,
              borderRadius: '50%',
              border: '1px solid var(--st-border)',
              background: '#F6F7F7',
              color: '#0B1210',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 18,
              lineHeight: 1
            }}
          >
            ×
          </button>
        </div>

        {error && <div className="st-alert st-alert-danger" role="alert" style={{ marginBottom: 14 }}>{error}</div>}

        {isLoading || !product ? (
          <div style={{ padding: '24px 0', color: 'var(--st-muted)' }}>جاري تحميل بيانات المنتج...</div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateMutation.mutate();
            }}
            style={{ display: 'flex', flexDirection: 'column', gap: 16 }}
          >
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
              <Field label="اسم المنتج" value={name} onChange={(e) => setName(e.target.value)} required />
              <Field label="التصنيف" value={category} onChange={(e) => setCategory(e.target.value)} />
            </div>

            <div className="st-field">
              <label className="st-label">الوصف</label>
              <textarea className="st-textarea" value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
              {imageUrl ? (
                <img src={`${API_BASE_URL}${imageUrl}`} alt={name} style={{ width: 68, height: 68, objectFit: 'cover', borderRadius: 14 }} />
              ) : (
                <div style={{ width: 68, height: 68, borderRadius: 14, background: 'var(--st-bg)', display: 'grid', placeItems: 'center', fontSize: 12, color: 'var(--st-muted)' }}>
                  بدون صورة
                </div>
              )}
              <div className="st-field" style={{ flex: 1, minWidth: 200 }}>
                <label className="st-label">صورة المنتج (PNG / JPG / WEBP)</label>
                <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleImageUpload} />
                {uploading && <span style={{ fontSize: 13 }}>جاري رفع الصورة...</span>}
              </div>
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
              <input type="checkbox" checked={isPublished} onChange={(e) => setIsPublished(e.target.checked)} />
              منشور في المتجر
            </label>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 500 }}>المتغيرات والأسعار والمخزون</h3>
              {variants.map((v, idx) => (
                <div
                  key={v.variantId ?? idx}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
                    gap: 10,
                    padding: 12,
                    background: 'var(--st-bg)',
                    borderRadius: 14
                  }}
                >
                  <Field label="SKU" ltr value={v.sku} onChange={(e) => setVariants((prev) => prev.map((x, i) => i === idx ? { ...x, sku: e.target.value } : x))} />
                  <Field label="المقاس" value={v.size} onChange={(e) => setVariants((prev) => prev.map((x, i) => i === idx ? { ...x, size: e.target.value } : x))} />
                  <Field label="اللون" value={v.color} onChange={(e) => setVariants((prev) => prev.map((x, i) => i === idx ? { ...x, color: e.target.value } : x))} />
                  <Field label="السعر (ج.م)" type="number" min="1" step="0.5" ltr value={v.priceEgp} onChange={(e) => setVariants((prev) => prev.map((x, i) => i === idx ? { ...x, priceEgp: e.target.value } : x))} />
                  <Field label="المخزون" type="number" min="0" ltr value={v.stockOnHand} onChange={(e) => setVariants((prev) => prev.map((x, i) => i === idx ? { ...x, stockOnHand: e.target.value } : x))} />
                </div>
              ))}
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 10,
                paddingTop: 12,
                borderTop: '1px solid var(--st-border)'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Button type="submit" variant="dark" disabled={updateMutation.isPending}>
                  {updateMutation.isPending ? 'جاري الحفظ...' : 'حفظ التعديلات'}
                </Button>
                <Button type="button" variant="outline" onClick={onClose}>
                  إلغاء
                </Button>
              </div>

              {!confirmDelete ? (
                <Button type="button" variant="danger-soft" onClick={() => setConfirmDelete(true)}>
                  حذف المنتج
                </Button>
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Button type="button" variant="danger-solid" onClick={() => deleteMutation.mutate()} disabled={deleteMutation.isPending}>
                    تأكيد الحذف
                  </Button>
                  <Button type="button" variant="outline" onClick={() => setConfirmDelete(false)}>
                    تراجع
                  </Button>
                </div>
              )}
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
