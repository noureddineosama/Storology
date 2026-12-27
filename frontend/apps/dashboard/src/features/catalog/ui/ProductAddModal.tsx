import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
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
const CATEGORIES = [
  'ملابس وأزياء',
  'تيشيرتات',
  'هوديز',
  'أطفال',
  'إكسسوارات',
  'شنط',
  'إلكترونيات',
  'منزل ومطبخ',
  'جمال وعناية',
  'أخرى'
] as const;

interface ProductAddModalProps {
  onClose: () => void;
}

export function ProductAddModal({ onClose }: ProductAddModalProps) {
  const queryClient = useQueryClient();

  const [name, setName] = useState('');
  const [category, setCategory] = useState<string>('');
  const [sku, setSku] = useState('');
  const [description, setDescription] = useState('');
  const [priceEgp, setPriceEgp] = useState('');
  const [stock, setStock] = useState('');
  const [weight, setWeight] = useState('');
  const [size, setSize] = useState<string>('');
  const [color, setColor] = useState<string>('');
  const [isPublished, setIsPublished] = useState(true);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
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

  const createMutation = useMutation({
    mutationFn: () =>
      api.createProduct({
        name: name.trim(),
        category,
        description,
        primaryImageUrl: imageUrl,
        galleryUrls: imageUrl ? [imageUrl] : [],
        isPublished,
        isFeatured: false,
        variants: [
          {
            sku: sku.trim(),
            size: size || null,
            color: color || null,
            pricePiasters: Math.round(Number(priceEgp) * 100),
            stockOnHand: Number(stock || 0),
            weightGrams: Number(weight || 0)
          }
        ]
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['products'] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard-products-stats'] });
      requestClose();
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'تعذر إضافة المنتج.')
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

  const previewSrc = localPreview ?? (imageUrl ? `${API_BASE_URL}${imageUrl}` : null);
  const hasStockInput = stock.trim().length > 0;
  const stockNum = Number(stock || 0);
  const badge = !isPublished
    ? 'مسودة'
    : !hasStockInput
      ? 'جديد'
      : stockNum > 0
        ? `متوفر: ${stockNum}`
        : 'نفد المخزون';
  const badgeColor = !isPublished || !hasStockInput ? '#56615d' : stockNum > 0 ? '#0b6b4f' : '#b3261e';

  const checks: Array<[string, string | null]> = [
    ['اسم المنتج', name],
    ['الصورة', previewSrc],
    ['السعر', priceEgp],
    ['المخزون', stock],
    ['رمز SKU', sku],
    ['الوصف', description]
  ];
  const missing = checks.filter(([, val]) => !String(val ?? '').trim()).map(([label]) => label);
  const readinessPct = Math.round(((checks.length - missing.length) / checks.length) * 100);
  const readinessHint = missing.length > 0 ? `ناقص: ${missing.join('، ')}` : 'كل البيانات جاهزة';

  const fieldStyle: React.CSSProperties = {
    width: '100%',
    boxSizing: 'border-box',
    height: 48,
    padding: '0 14px',
    border: '1px solid #d5ddda',
    borderRadius: 14,
    background: '#f9fbfa',
    font: 'inherit',
    fontSize: 14,
    color: '#111615'
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-product-modal-title"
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
          if (!name.trim() || !sku.trim() || !priceEgp) {
            setError('اكتب اسم المنتج ورمز SKU والسعر الأول.');
            return;
          }
          createMutation.mutate();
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
            <h2 id="add-product-modal-title" style={{ margin: 0, fontSize: 22, fontWeight: 600 }}>إضافة منتج جديد</h2>
            <p style={{ margin: 0, fontSize: 13, color: '#56615d' }}>املأ البيانات وشوف شكل المنتج في المتجر فورًا</p>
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
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start' }}>
          {/* Main Form Column */}
          <div style={{ flex: '999 1 520px', minWidth: 0, padding: '24px 28px', display: 'flex', flexDirection: 'column', gap: 28 }}>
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
              <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 500 }}>
                اسم المنتج
                <input
                  style={fieldStyle}
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="تيشيرت قطن مصري"
                />
              </label>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 14 }}>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 500 }}>
                  التصنيف
                  <select style={fieldStyle} required value={category} onChange={(e) => setCategory(e.target.value)}>
                    <option value="">اختر التصنيف</option>
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </label>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 500 }}>
                  رمز SKU
                  <input
                    style={fieldStyle}
                    dir="ltr"
                    type="text"
                    required
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    placeholder="BQ-TEE-02"
                  />
                </label>
              </div>

              <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 500 }}>
                الوصف
                <textarea
                  style={{ ...fieldStyle, height: 96, padding: '12px 14px', resize: 'vertical' }}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="الخامة، القصّة، طريقة الغسيل..."
                />
              </label>
            </section>

            {/* Pricing & Inventory */}
            <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <h3 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>السعر والمخزون</h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 14 }}>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 500 }}>
                  السعر (ج.م)
                  <input style={fieldStyle} dir="ltr" type="number" min="1" step="0.5" required placeholder="0" value={priceEgp} onChange={(e) => setPriceEgp(e.target.value)} />
                </label>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 500 }}>
                  المخزون
                  <input style={fieldStyle} dir="ltr" type="number" min="0" required placeholder="0" value={stock} onChange={(e) => setStock(e.target.value)} />
                </label>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, fontWeight: 500 }}>
                  الوزن (جم)
                  <input style={fieldStyle} dir="ltr" type="number" min="0" placeholder="0" value={weight} onChange={(e) => setWeight(e.target.value)} />
                </label>
              </div>
            </section>

            {/* Size & Color */}
            <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <h3 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>المقاس واللون</h3>
              <div role="group" aria-label="المقاس" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {SIZES.map((s) => {
                  const active = size === s;
                  return (
                    <button
                      key={s}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setSize(active ? '' : s)}
                      style={{
                        minWidth: 52,
                        height: 44,
                        borderRadius: 14,
                        border: `1px solid ${active ? '#111615' : '#d5ddda'}`,
                        background: active ? '#111615' : '#fff',
                        color: active ? '#fff' : '#111615',
                        font: 'inherit',
                        fontSize: 14,
                        fontWeight: 600,
                        cursor: 'pointer'
                      }}
                    >
                      {s}
                    </button>
                  );
                })}
              </div>

              <div role="group" aria-label="اللون" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                {COLOR_PALETTE.map(([label, hex]) => {
                  const active = color === label;
                  return (
                    <button
                      key={label}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setColor(active ? '' : label)}
                      style={{
                        height: 44,
                        padding: '0 14px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        borderRadius: 22,
                        border: `2px solid ${active ? '#0b6b4f' : '#e1e8e5'}`,
                        background: '#fff',
                        color: '#111615',
                        font: 'inherit',
                        fontSize: 13,
                        cursor: 'pointer'
                      }}
                    >
                      <span style={{ width: 18, height: 18, borderRadius: 9, background: hex, border: '1px solid #c9d1ce' }} />
                      {label}
                    </button>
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
                  <img src={previewSrc} alt="صورة المنتج المختارة" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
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
                <span style={{ fontSize: 13, color: '#56615d' }}>{category || 'التصنيف'}</span>
                <strong style={{ fontSize: 17, overflowWrap: 'anywhere' }}>{name.trim() || 'اسم المنتج'}</strong>
                {(size || color) && (
                  <span style={{ fontSize: 13, color: '#56615d' }}>
                    {[size ? `مقاس ${size}` : '', color].filter(Boolean).join(' · ')}
                  </span>
                )}
                <strong style={{ fontSize: 22, color: '#0b6b4f' }}>{priceEgp.trim() || '0'} ج.م</strong>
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

        {/* Footer */}
        <footer style={{ display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'space-between', alignItems: 'center', padding: '16px 28px', borderTop: '1px solid #e8eeeb', flex: 'none' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 44, fontSize: 14, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={isPublished}
              onChange={(e) => setIsPublished(e.target.checked)}
              style={{ width: 20, height: 20, accentColor: '#0b6b4f' }}
            />
            منشور في المتجر
          </label>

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
              disabled={createMutation.isPending || uploading}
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
                cursor: createMutation.isPending || uploading ? 'not-allowed' : 'pointer',
                opacity: createMutation.isPending || uploading ? 0.7 : 1
              }}
            >
              {createMutation.isPending ? 'جاري الحفظ...' : 'حفظ المنتج'}
            </button>
          </div>
        </footer>
      </form>
    </div>
  );
}
