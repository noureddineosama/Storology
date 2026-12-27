import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@storology/api-client';
import { Button, Card, EmptyState, Field, PageHeader, StatTile, StatusBadge, formatEgp } from '@storology/ui';
import { API_BASE_URL, api } from '../../../shared/api';
import { ProductEditModal } from './ProductEditModal';

export function ProductsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('تيشيرتات');
  const [description, setDescription] = useState('');
  const [sku, setSku] = useState('');
  const [size, setSize] = useState('L');
  const [color, setColor] = useState('أخضر');
  const [priceEgp, setPriceEgp] = useState('350');
  const [stock, setStock] = useState('25');
  const [weight, setWeight] = useState('220');
  const [isPublished, setIsPublished] = useState(true);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!showAddModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowAddModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showAddModal]);

  const { data, isLoading } = useQuery({
    queryKey: ['products', search, statusFilter, page, pageSize],
    queryFn: () =>
      api.listProducts({
        search: search || undefined,
        status: statusFilter || undefined,
        page,
        pageSize
      })
  });

  const pagination = data?.pagination;
  const totalCount = pagination?.totalCount ?? data?.items.length ?? 0;
  const totalPages = Math.max(1, pagination?.totalPages ?? 1);
  const currentPage = Math.min(page, totalPages);
  const rangeStart = totalCount === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const rangeEnd = Math.min(currentPage * pageSize, totalCount);

  const createMutation = useMutation({
    mutationFn: () =>
      api.createProduct({
        name,
        category,
        description,
        primaryImageUrl: imageUrl,
        galleryUrls: imageUrl ? [imageUrl] : [],
        isPublished,
        isFeatured: false,
        variants: [
          {
            sku,
            size,
            color,
            pricePiasters: Math.round(Number(priceEgp) * 100),
            stockOnHand: Number(stock),
            weightGrams: Number(weight || 0)
          }
        ]
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['products'] });
      setName('');
      setSku('');
      setDescription('');
      setImageUrl(null);
      setError(null);
      setShowAddModal(false);
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'تعذر إضافة المنتج.')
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
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <PageHeader
        icon={
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
            <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9" />
          </svg>
        }
        title="المنتجات والمخزون"
        subtitle="أضف منتجاتك ومتغيراتها وأسعارها وكميات المخزون."
        actions={
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <Button variant="dark" onClick={() => { setError(null); setShowAddModal(true); }}>
              + إضافة منتج جديد
            </Button>
            <Button variant="mint" onClick={() => navigate('/payments')}>التالي: وسائل الدفع ←</Button>
          </div>
        }
      />

      <div className="st-stat-grid">
        <StatTile label="إجمالي المنتجات" value={String(data?.totalProducts ?? 0)} />
        <StatTile label="منشور في المتجر" value={String(data?.publishedCount ?? 0)} accent />
        <StatTile label="إجمالي المخزون المتاح" value={`${data?.totalStockUnits ?? 0} قطعة`} />
        <StatTile label="نفد المخزون" value={String(data?.outOfStockCount ?? 0)} />
      </div>

      <Card>
        <div style={{ display: 'flex', gap: 12, marginBottom: 16, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', flex: 1 }}>
            <input
              className="st-input"
              style={{ maxWidth: 280 }}
              placeholder="ابحث بالاسم أو SKU..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
            <select
              className="st-select"
              style={{ maxWidth: 200 }}
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">كل الحالات</option>
              <option value="published">منشور</option>
              <option value="draft">مسودة</option>
              <option value="out_of_stock">نفد المخزون</option>
            </select>
          </div>

          <select
            aria-label="عدد العناصر في الصفحة"
            className="st-select"
            style={{ width: 'auto', minWidth: 120 }}
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setPage(1);
            }}
          >
            <option value={5}>5 / صفحة</option>
            <option value={10}>10 / صفحة</option>
            <option value={20}>20 / صفحة</option>
          </select>
        </div>

        {isLoading ? (
          <div>جاري تحميل المنتجات...</div>
        ) : !data || data.items.length === 0 ? (
          <EmptyState
            title="لا توجد منتجات بعد"
            description="اضغط على «إضافة منتج جديد» لإضافة أول منتج في متجرك."
            action={<Button variant="dark" onClick={() => setShowAddModal(true)}>+ إضافة منتج جديد</Button>}
          />
        ) : (
          <div className="st-table-wrap">
            <table className="st-table">
              <thead>
                <tr>
                  <th>المنتج</th>
                  <th>SKU</th>
                  <th>السعر</th>
                  <th>المخزون المتاح</th>
                  <th>الحالة</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((item) => (
                  <tr key={item.productId}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        {item.primaryImageUrl ? (
                          <img src={`${API_BASE_URL}${item.primaryImageUrl}`} alt={item.name} style={{ width: 44, height: 44, borderRadius: 12, objectFit: 'cover' }} />
                        ) : (
                          <div style={{ width: 44, height: 44, borderRadius: 12, background: 'var(--st-bg)' }} />
                        )}
                        <div>
                          <div style={{ fontWeight: 600 }}>{item.name}</div>
                          <div style={{ fontSize: 12, color: 'var(--st-muted)' }}>{item.category} · {item.variantCount} متغير</div>
                        </div>
                      </div>
                    </td>
                    <td className="ltr">{item.primarySku}</td>
                    <td>{formatEgp(item.minPricePiasters)}</td>
                    <td>{item.totalAvailableStock}</td>
                    <td>
                      {item.totalAvailableStock === 0 ? (
                        <StatusBadge label="نفد" variant="danger" />
                      ) : item.isPublished ? (
                        <StatusBadge label="منشور" variant="success" />
                      ) : (
                        <StatusBadge label="مسودة" variant="neutral" />
                      )}
                    </td>
                    <td>
                      <button
                        type="button"
                        onClick={() => setEditingProductId(item.productId)}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          padding: 0,
                          color: 'var(--st-link)',
                          fontWeight: 600,
                          fontSize: 'inherit',
                          cursor: 'pointer'
                        }}
                      >
                        تعديل
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!isLoading && data && totalCount > 0 && (
          <div className="st-dash-orders-footer" style={{ paddingTop: 14, borderTop: '1px solid #EEF1F0', marginTop: 8 }}>
            <span>
              عرض {rangeStart}–{rangeEnd} من {totalCount} منتج
            </span>
            <div className="st-dash-pagination">
              <button
                type="button"
                className="st-dash-page-btn"
                disabled={currentPage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                style={{
                  background: '#F3F5F4',
                  color: currentPage <= 1 ? '#B5C0BC' : '#0B1210',
                  cursor: currentPage <= 1 ? 'not-allowed' : 'pointer'
                }}
              >
                السابق
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
                <button
                  key={n}
                  type="button"
                  className="st-dash-page-num"
                  onClick={() => setPage(n)}
                  style={{
                    background: n === currentPage ? '#0A100F' : '#F3F5F4',
                    color: n === currentPage ? '#FFFFFF' : '#5B6964'
                  }}
                >
                  {n}
                </button>
              ))}
              <button
                type="button"
                className="st-dash-page-btn"
                disabled={currentPage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                style={{
                  background: '#F3F5F4',
                  color: currentPage >= totalPages ? '#B5C0BC' : '#0B1210',
                  cursor: currentPage >= totalPages ? 'not-allowed' : 'pointer'
                }}
              >
                التالي
              </button>
            </div>
          </div>
        )}
      </Card>

      {showAddModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-product-modal-title"
          onClick={() => setShowAddModal(false)}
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
              maxWidth: 740,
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
              <h2 id="add-product-modal-title" style={{ margin: 0, fontSize: 20, fontWeight: 600 }}>إضافة منتج جديد</h2>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setShowAddModal(false)}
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

            <form
              onSubmit={(e) => {
                e.preventDefault();
                createMutation.mutate();
              }}
              style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 14 }}
            >
              <Field label="اسم المنتج" value={name} onChange={(e) => setName(e.target.value)} required placeholder="تيشيرت قطن مصري" />
              <Field label="التصنيف" value={category} onChange={(e) => setCategory(e.target.value)} />
              <Field label="رمز SKU" ltr value={sku} onChange={(e) => setSku(e.target.value)} required placeholder="BQ-TEE-02" />
              <Field label="السعر (ج.م)" type="number" min="1" step="0.5" ltr value={priceEgp} onChange={(e) => setPriceEgp(e.target.value)} required />
              <Field label="المخزون" type="number" min="0" ltr value={stock} onChange={(e) => setStock(e.target.value)} required />
              <Field label="المقاس" value={size} onChange={(e) => setSize(e.target.value)} />
              <Field label="اللون" value={color} onChange={(e) => setColor(e.target.value)} />
              <Field label="الوزن (جم)" type="number" min="0" ltr value={weight} onChange={(e) => setWeight(e.target.value)} />

              <div className="st-field" style={{ gridColumn: '1 / -1' }}>
                <label className="st-label">صورة المنتج (PNG / JPG / WEBP)</label>
                <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleImageUpload} />
                {uploading && <span style={{ fontSize: 13 }}>جاري رفع الصورة...</span>}
                {imageUrl && <img src={`${API_BASE_URL}${imageUrl}`} alt="preview" style={{ width: 80, height: 80, borderRadius: 14, objectFit: 'cover', marginTop: 8 }} />}
              </div>

              <div className="st-field" style={{ gridColumn: '1 / -1' }}>
                <label className="st-label">الوصف</label>
                <textarea className="st-textarea" value={description} onChange={(e) => setDescription(e.target.value)} />
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: 8, gridColumn: '1 / -1', cursor: 'pointer' }}>
                <input type="checkbox" checked={isPublished} onChange={(e) => setIsPublished(e.target.checked)} />
                منشور في المتجر
              </label>

              <div style={{ gridColumn: '1 / -1', display: 'flex', alignItems: 'center', gap: 10, paddingTop: 6 }}>
                <Button type="submit" variant="dark" disabled={createMutation.isPending}>
                  {createMutation.isPending ? 'جاري الحفظ...' : 'حفظ المنتج'}
                </Button>
                <Button type="button" variant="outline" onClick={() => setShowAddModal(false)}>
                  إلغاء
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editingProductId && (
        <ProductEditModal
          productId={editingProductId}
          onClose={() => setEditingProductId(null)}
        />
      )}
    </div>
  );
}
