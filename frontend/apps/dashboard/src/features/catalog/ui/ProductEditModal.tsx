import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@storology/api-client';
import { API_BASE_URL, api } from '../../../shared/api';

const SIZES = ['S', 'M', 'L', 'XL', 'XXL'] as const;
const COLOR_PALETTE: ReadonlyArray<readonly [string, string]> = [
  ['أخضر', '#2f8f6b'],
  ['أسود', '#1d2220'],
  ['أبيض', '#ffffff'],
  ['كحلي', '#253a6e'],
  ['أحمر', '#b8403a']
];
const CATEGORIES = ['تيشيرتات', 'هوديز', 'أطفال', 'إكسسوارات', 'شنط'] as const;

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
  const [category, setCategory] = useState('تيشيرتات');
  const [description, setDescription] = useState('');
  const [isPublished, setIsPublished] = useState(true);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  const [variants, setVariants] = useState<EditableVariant[]>([]);
  const [activeVariantIdx, setActiveVariantIdx] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [closing, setClosing] = useState(false);

  const requestClose = () => {
    if (closing) return;
    setClosing(true);
    window.setTimeout(() => onClose(), 240);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') requestClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [closing]);

  useEffect(() => {
    if (!product) return;
    setName(product.name);
    setCategory(product.category || 'تيشيرتات');
    setDescription(product.description ?? '');
    setIsPublished(product.isPublished);
    setImageUrl(product.primaryImageUrl ?? null);
    setLocalPreview(null);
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
    setActiveVariantIdx(0);
  }, [product]);

  const updateMutation = useMutation({
    mutationFn: () =>
      api.updateProduct(productId, {
        name: name.trim(),
        category,
        description,
        primaryImageUrl: imageUrl,
        galleryUrls: imageUrl ? [imageUrl] : [],
        isPublished,
        isFeatured: product?.isFeatured ?? false,
        variants: variants.map((v) => ({
          variantId: v.variantId ?? null,
          sku: v.sku.trim(),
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
      requestClose();
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'تعذر حفظ التعديلات.')
  });

  const deleteMutation = useMutation({
    mutationFn: () => api.deleteProduct(productId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['products'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard-products-stats'] });
      requestClose();
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'تعذر حذف المنتج.')
  });

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) {
      setError('اختار صورة PNG أو JPG أو WEBP');
      return;
    }
    setError(null);
    const reader = new FileReader();
    reader.onload = () => setLocalPreview(typeof reader.result === 'string' ? reader.result : null);
    reader.readAsDataURL(file);

    setUploading(true);
    try {
      const res = await api.uploadImage(file);
      setImageUrl(res.url);
    } catch (err) {
      setLocalPreview(null);
      setError(err instanceof ApiError ? err.message : 'تعذر رفع الصورة.');
    } finally {
      setUploading(false);
    }
  };

  const activeVariant = variants[activeVariantIdx] ?? variants[0];
  const totalStock = variants.reduce((sum, v) => sum + Number(v.stockOnHand || 0), 0);
  const previewSrc = localPreview ?? (imageUrl ? `${API_BASE_URL}${imageUrl}` : null);
  const badge = !isPublished ? 'مسودة' : totalStock > 0 ? `متوفر: ${totalStock}` : 'نفد المخزون';
  const badgeColor = !isPublished ? '#56615d' : totalStock > 0 ? '#0b6b4f' : '#b3261e';

  const checks: Array<[string, string | null]> = [
    ['اسم المنتج', name],
    ['الصورة', previewSrc],
    ['السعر', activeVariant?.priceEgp ?? ''],
    ['المخزون', totalStock > 0 ? String(totalStock) : ''],
    ['رمز SKU', activeVariant?.sku ?? ''],
    ['الوصف', description]
  ];
  const missing = checks.filter(([, val]) => !String(val ?? '').trim()).map(([label]) => label);
  const readinessPct = Math.round(((checks.length - missing.length) / checks.length) * 100);
  const readinessHint = missing.length > 0 ? `ناقص: ${missing.join('، ')}` : 'كل البيانات جاهزة';

  const categoryOptions = CATEGORIES.includes(category as (typeof CATEGORIES)[number])
    ? [...CATEGORIES]
    : [category, ...CATEGORIES];

  const fieldStyle: React.CSSProperties = {
    width: '100%',
    boxSizing: 'border-box',
    height: 46,
    padding: '0 14px',
    border: '1px solid #d5ddda',
    borderRadius: 14,
    background: '#f9fbfa',
    font: 'inherit',
    fontSize: 14,
    color: '#111615'
  };

  const addVariant = () => {
    setVariants((prev) => {
      const nextIdx = prev.length;
      setActiveVariantIdx(nextIdx);
      return [
        ...prev,
        {
          variantId: null,
          sku: `${prev[0]?.sku?.replace(/-[^-]+$/, '') || 'SKU'}-${nextIdx + 1}`,
          size: 'L',
          color: 'أخضر',
          priceEgp: prev[0]?.priceEgp || '350',
          stockOnHand: '10',
          weightGrams: prev[0]?.weightGrams || '220'
        }
      ];
    });
  };

  const removeVariant = (idx: number) => {
    setVariants((prev) => {
      if (prev.length <= 1) return prev;
      const next = prev.filter((_, i) => i !== idx);
      setActiveVariantIdx((cur) => Math.min(cur, next.length - 1));
      return next;
    });
  };

  const updateVariant = (idx: number, patch: Partial<EditableVariant>) => {
    setVariants((prev) => prev.map((v, i) => (i === idx ? { ...v, ...patch } : v)));
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-product-modal-title"
      className={`st-modal-backdrop ${closing ? 'is-closing' : ''}`}
      onClick={requestClose}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(10, 16, 15, 0.56)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
        zIndex: 100
      }}
    >
      <form
        dir="rtl"
        className={`st-modal-panel ${closing ? 'is-closing' : ''}`}
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim() || variants.length === 0) {
            setError('اكتب اسم المنتج وتأكد من وجود متغير واحد على الأقل.');
            return;
          }
          updateMutation.mutate();
        }}
        style={{
          width: '100%',
          maxWidth: 1160,
          height: 852,
          maxHeight: 'calc(100dvh - 48px)',
          background: '#ffffff',
          borderRadius: 28,
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 24px 64px rgba(10, 16, 15, 0.32)',
          color: '#111615'
        }}
      >
        {/* Header */}
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '18px 28px', borderBottom: '1px solid #e8eeeb', flex: 'none' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <h2 id="edit-product-modal-title" style={{ margin: 0, fontSize: 22, fontWeight: 600 }}>تعديل المنتج</h2>
            <p style={{ margin: 0, fontSize: 13, color: '#56615d' }}>حدّث بيانات المنتج والمتغيرات وشوف شكله في المتجر فورًا</p>
          </div>
          <button
            type="button"
            aria-label="إغلاق"
            onClick={requestClose}
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              border: '1px solid #d5ddda',
              background: '#fff',
              color: '#111615',
              fontSize: 20,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            ×
          </button>
        </header>

        {/* Scrollable Two-Column Body */}
        {isLoading || !product ? (
          <div style={{ flex: 1, display: 'grid', placeItems: 'center', color: '#56615d', fontSize: 14 }}>
            جاري تحميل بيانات المنتج...
          </div>
        ) : (
          <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start' }}>
            {/* Main Form Column */}
            <div style={{ flex: '999 1 540px', minWidth: 0, padding: '24px 28px', display: 'flex', flexDirection: 'column', gap: 26 }}>
              {/* Image Dropzone */}
              <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <h3 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>صورة المنتج</h3>
                <label
                  onDragOver={(e) => { e.preventDefault(); if (!dragging) setDragging(true); }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={(e) => { e.preventDefault(); setDragging(false); void handleFile(e.dataTransfer.files?.[0]); }}
                  style={{
                    position: 'relative',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 16,
                    padding: 18,
                    border: `2px dashed ${dragging ? '#0b6b4f' : '#b9c8c2'}`,
                    borderRadius: 18,
                    background: dragging ? '#e8f7f1' : '#f9fbfa',
                    cursor: 'pointer'
                  }}
                >
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => {
                      void handleFile(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                    style={{ position: 'absolute', width: 1, height: 1, opacity: 0 }}
                  />
                  <span style={{ width: 52, height: 52, flex: 'none', borderRadius: 16, background: '#dff5ec', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#0b6b4f" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M12 16V4" />
                      <path d="M7 9l5-5 5 5" />
                      <path d="M4 16v3a1 1 0 001 1h14a1 1 0 001-1v-3" />
                    </svg>
                  </span>
                  <span style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <span style={{ fontSize: 14, fontWeight: 600 }}>
                      {uploading
                        ? 'جاري رفع الصورة...'
                        : previewSrc
                          ? 'اسحب صورة تانية أو اضغط للتغيير'
                          : 'اسحب الصورة هنا أو اضغط للاختيار'}
                    </span>
                    <span style={{ fontSize: 13, color: '#56615d' }}>PNG أو JPG أو WEBP · يفضل صورة مربعة</span>
                  </span>
                </label>

                {error && <p role="alert" style={{ margin: 0, fontSize: 13, color: '#b3261e' }}>{error}</p>}

                {previewSrc && (
                  <button
                    type="button"
                    onClick={() => { setImageUrl(null); setLocalPreview(null); }}
                    style={{
                      alignSelf: 'flex-start',
                      minHeight: 44,
                      padding: '0 16px',
                      borderRadius: 22,
                      border: '1px solid #e3b7b3',
                      background: '#fff',
                      color: '#b3261e',
                      font: 'inherit',
                      fontSize: 13,
                      cursor: 'pointer'
                    }}
                  >
                    حذف الصورة
                  </button>
                )}
              </section>

              {/* Basic Info */}
              <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <h3 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>المعلومات الأساسية</h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.4fr) minmax(0, 1fr)', gap: 14 }}>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 500 }}>
                    اسم المنتج
                    <input style={fieldStyle} type="text" required value={name} onChange={(e) => setName(e.target.value)} />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 500 }}>
                    التصنيف
                    <select style={fieldStyle} value={category} onChange={(e) => setCategory(e.target.value)}>
                      {categoryOptions.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </label>
                </div>

                <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 500 }}>
                  الوصف
                  <textarea
                    style={{ ...fieldStyle, height: 92, padding: '12px 14px', resize: 'vertical' }}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="الخامة، القصّة، طريقة الغسيل..."
                  />
                </label>
              </section>

              {/* Variants Section */}
              <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                  <h3 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>المتغيرات والأسعار والمخزون ({variants.length})</h3>
                  <button
                    type="button"
                    onClick={addVariant}
                    style={{
                      height: 36,
                      padding: '0 14px',
                      borderRadius: 18,
                      border: '1px solid #d5ddda',
                      background: '#fff',
                      color: '#0b6b4f',
                      font: 'inherit',
                      fontSize: 13,
                      fontWeight: 500,
                      cursor: 'pointer'
                    }}
                  >
                    + إضافة متغير
                  </button>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {variants.map((v, idx) => {
                    const isFocused = idx === activeVariantIdx;
                    return (
                      <div
                        key={v.variantId ?? `new-${idx}`}
                        onClick={() => setActiveVariantIdx(idx)}
                        style={{
                          padding: 16,
                          borderRadius: 18,
                          border: `1.5px solid ${isFocused ? '#0b6b4f' : '#e1e8e5'}`,
                          background: isFocused ? '#f7fbf9' : '#f9fbfa',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 12
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                          <span style={{ fontSize: 13, fontWeight: 600, color: isFocused ? '#0b6b4f' : '#56615d' }}>
                            متغير #{idx + 1} {v.size || v.color ? `· ${[v.size, v.color].filter(Boolean).join(' / ')}` : ''}
                          </span>
                          {variants.length > 1 && (
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); removeVariant(idx); }}
                              style={{
                                border: 'none',
                                background: 'transparent',
                                color: '#b3261e',
                                font: 'inherit',
                                fontSize: 13,
                                cursor: 'pointer',
                                padding: '2px 6px'
                              }}
                            >
                              حذف
                            </button>
                          )}
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.5fr) minmax(0, 1fr) minmax(0, 1fr)', gap: 12 }}>
                          <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 500 }}>
                            رمز SKU
                            <input
                              style={{ ...fieldStyle, background: '#fff' }}
                              dir="ltr"
                              type="text"
                              required
                              value={v.sku}
                              onChange={(e) => updateVariant(idx, { sku: e.target.value })}
                            />
                          </label>
                          <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 500 }}>
                            السعر (ج.م)
                            <input
                              style={{ ...fieldStyle, background: '#fff' }}
                              dir="ltr"
                              type="number"
                              min="1"
                              step="0.5"
                              required
                              value={v.priceEgp}
                              onChange={(e) => updateVariant(idx, { priceEgp: e.target.value })}
                            />
                          </label>
                          <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 500 }}>
                            المخزون
                            <input
                              style={{ ...fieldStyle, background: '#fff' }}
                              dir="ltr"
                              type="number"
                              min="0"
                              required
                              value={v.stockOnHand}
                              onChange={(e) => updateVariant(idx, { stockOnHand: e.target.value })}
                            />
                          </label>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 12 }}>
                          <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 500 }}>
                            المقاس
                            <input
                              style={{ ...fieldStyle, background: '#fff' }}
                              list={`sizes-list-${idx}`}
                              value={v.size}
                              onChange={(e) => updateVariant(idx, { size: e.target.value })}
                              placeholder="L"
                            />
                            <datalist id={`sizes-list-${idx}`}>
                              {SIZES.map((s) => <option key={s} value={s} />)}
                            </datalist>
                          </label>
                          <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 500 }}>
                            اللون
                            <input
                              style={{ ...fieldStyle, background: '#fff' }}
                              list={`colors-list-${idx}`}
                              value={v.color}
                              onChange={(e) => updateVariant(idx, { color: e.target.value })}
                              placeholder="أخضر"
                            />
                            <datalist id={`colors-list-${idx}`}>
                              {COLOR_PALETTE.map(([c]) => <option key={c} value={c} />)}
                            </datalist>
                          </label>
                          <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 500 }}>
                            الوزن (جم)
                            <input
                              style={{ ...fieldStyle, background: '#fff' }}
                              dir="ltr"
                              type="number"
                              min="0"
                              value={v.weightGrams}
                              onChange={(e) => updateVariant(idx, { weightGrams: e.target.value })}
                            />
                          </label>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>

            {/* Sticky Live Storefront Preview Aside */}
            <aside
              style={{
                flex: '1 1 360px',
                position: 'sticky',
                top: 0,
                boxSizing: 'border-box',
                padding: 24,
                background: '#f2f6f4',
                alignSelf: 'stretch',
                display: 'flex',
                flexDirection: 'column',
                gap: 16
              }}
            >
              <h3 style={{ margin: 0, fontSize: 13, fontWeight: 500, color: '#56615d' }}>معاينة في المتجر</h3>

              <div style={{ background: '#fff', borderRadius: 22, overflow: 'hidden', border: '1px solid #e1e8e5' }}>
                <div style={{ position: 'relative', height: 320, background: previewSrc ? '#e9efec' : '#f6fbf8', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {previewSrc ? (
                    <img src={previewSrc} alt="صورة المنتج" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    <label
                      style={{
                        width: 'calc(100% - 28px)',
                        height: 'calc(100% - 28px)',
                        borderRadius: 16,
                        border: '1.5px dashed #b7e4d1',
                        background: '#ffffff',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 10,
                        padding: 20,
                        textAlign: 'center',
                        cursor: uploading ? 'wait' : 'pointer',
                        boxSizing: 'border-box'
                      }}
                    >
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        disabled={uploading}
                        style={{ display: 'none' }}
                        onChange={(e) => {
                          void handleFile(e.target.files?.[0]);
                          e.target.value = '';
                        }}
                      />
                      <span
                        style={{
                          width: 54,
                          height: 54,
                          borderRadius: 16,
                          background: '#e2f6ed',
                          color: '#0b6b4f',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center'
                        }}
                      >
                        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <rect x="3" y="3" width="18" height="18" rx="3" />
                          <circle cx="8.5" cy="8.5" r="1.5" />
                          <path d="M21 15l-5-5L5 21" />
                        </svg>
                      </span>
                      <span style={{ fontSize: 14, fontWeight: 600, color: '#0c0f0e' }}>
                        {uploading ? 'جاري رفع الصورة...' : 'إضافة صورة المنتج'}
                      </span>
                      <span style={{ fontSize: 12.5, color: '#56615d' }}>
                        اضغط هنا لاختيار صورة للمنتج
                      </span>
                    </label>
                  )}
                  <span
                    style={{
                      position: 'absolute',
                      top: 12,
                      right: 12,
                      padding: '6px 12px',
                      borderRadius: 20,
                      background: '#fff',
                      fontSize: 13,
                      fontWeight: 600,
                      color: badgeColor
                    }}
                  >
                    {badge}
                  </span>
                </div>

                <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <span style={{ fontSize: 13, color: '#56615d' }}>{category}</span>
                  <strong style={{ fontSize: 17, overflowWrap: 'anywhere' }}>{name.trim() || 'اسم المنتج'}</strong>
                  <span style={{ fontSize: 13, color: '#56615d' }}>
                    {[activeVariant?.size ? `مقاس ${activeVariant.size}` : '', activeVariant?.color || ''].filter(Boolean).join(' · ') || 'قياسي'}
                    {variants.length > 1 ? ` · ${variants.length} متغيرات` : ''}
                  </span>
                  <strong style={{ fontSize: 22, color: '#0b6b4f' }}>{activeVariant?.priceEgp || '0'} ج.م</strong>
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                  <span>اكتمال بيانات المنتج</span>
                  <strong>{readinessPct}%</strong>
                </div>
                <div style={{ height: 8, borderRadius: 4, background: '#d9e3df', overflow: 'hidden' }}>
                  <div style={{ height: 8, width: `${readinessPct}%`, background: '#0b6b4f', transition: 'width 180ms ease' }} />
                </div>
                <span style={{ fontSize: 13, color: '#56615d' }}>{readinessHint}</span>
              </div>
            </aside>
          </div>
        )}

        {/* Fixed Footer */}
        <footer style={{ display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between', alignItems: 'center', padding: '16px 28px', borderTop: '1px solid #e8eeeb', flex: 'none' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 44, fontSize: 14, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={isPublished}
                onChange={(e) => setIsPublished(e.target.checked)}
                style={{ width: 20, height: 20, accentColor: '#0b6b4f' }}
              />
              منشور في المتجر
            </label>

            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                style={{
                  height: 40,
                  padding: '0 16px',
                  borderRadius: 20,
                  border: '1px solid #e3b7b3',
                  background: '#fdecec',
                  color: '#b3261e',
                  font: 'inherit',
                  fontSize: 13,
                  fontWeight: 500,
                  cursor: 'pointer'
                }}
              >
                حذف المنتج
              </button>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <button
                  type="button"
                  disabled={deleteMutation.isPending}
                  onClick={() => deleteMutation.mutate()}
                  style={{
                    height: 40,
                    padding: '0 16px',
                    borderRadius: 20,
                    border: 0,
                    background: '#b3261e',
                    color: '#fff',
                    font: 'inherit',
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  تأكيد الحذف
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  style={{
                    height: 40,
                    padding: '0 14px',
                    borderRadius: 20,
                    border: '1px solid #d5ddda',
                    background: '#fff',
                    color: '#111615',
                    font: 'inherit',
                    fontSize: 13,
                    cursor: 'pointer'
                  }}
                >
                  تراجع
                </button>
              </div>
            )}
          </div>

          <div style={{ display: 'flex', gap: 10 }}>
            <button
              type="button"
              onClick={requestClose}
              style={{
                height: 48,
                padding: '0 28px',
                borderRadius: 24,
                border: '1px solid #d5ddda',
                background: '#fff',
                color: '#111615',
                font: 'inherit',
                fontSize: 14,
                cursor: 'pointer'
              }}
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={updateMutation.isPending || uploading || isLoading}
              style={{
                height: 48,
                padding: '0 34px',
                borderRadius: 24,
                border: 0,
                background: '#111615',
                color: '#fff',
                font: 'inherit',
                fontSize: 14,
                fontWeight: 600,
                cursor: updateMutation.isPending || uploading ? 'not-allowed' : 'pointer',
                opacity: updateMutation.isPending || uploading ? 0.7 : 1
              }}
            >
              {updateMutation.isPending ? 'جاري الحفظ...' : 'حفظ التعديلات'}
            </button>
          </div>
        </footer>
      </form>
    </div>
  );
}
