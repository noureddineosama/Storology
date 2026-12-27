import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@storology/api-client';
import { Button, Card, EmptyState, Field, PageHeader, StatTile, StatusBadge, formatEgp } from '@storology/ui';
import { API_BASE_URL, api } from '../../../shared/api';

export function ProductsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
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

  const { data, isLoading } = useQuery({
    queryKey: ['products', search, statusFilter],
    queryFn: () => api.listProducts({ search: search || undefined, status: statusFilter || undefined })
  });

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
        actions={<Button variant="mint" onClick={() => navigate('/payments')}>التالي: وسائل الدفع ←</Button>}
      />

      <div className="st-stat-grid">
        <StatTile label="إجمالي المنتجات" value={String(data?.totalProducts ?? 0)} />
        <StatTile label="منشور في المتجر" value={String(data?.publishedCount ?? 0)} accent />
        <StatTile label="إجمالي المخزون المتاح" value={`${data?.totalStockUnits ?? 0} قطعة`} />
        <StatTile label="نفد المخزون" value={String(data?.outOfStockCount ?? 0)} />
      </div>

      <Card>
        <div style={{ display: 'flex', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
          <input className="st-input" style={{ maxWidth: 280 }} placeholder="ابحث بالاسم أو SKU..." value={search} onChange={(e) => setSearch(e.target.value)} />
          <select className="st-select" style={{ maxWidth: 200 }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">كل الحالات</option>
            <option value="published">منشور</option>
            <option value="draft">مسودة</option>
            <option value="out_of_stock">نفد المخزون</option>
          </select>
        </div>

        {isLoading ? (
          <div>جاري تحميل المنتجات...</div>
        ) : !data || data.items.length === 0 ? (
          <EmptyState title="لا توجد منتجات بعد" description="أضف أول منتج من النموذج بالأسفل ليظهر في متجرك." />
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
                      <Link to={`/products/${item.productId}`} style={{ fontWeight: 600 }}>تعديل</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card>
        <h2 style={{ marginBottom: 16 }}>إضافة منتج جديد</h2>
        {error && <div className="st-alert st-alert-danger" role="alert" style={{ marginBottom: 12 }}>{error}</div>}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
          style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}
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

          <label style={{ display: 'flex', alignItems: 'center', gap: 8, gridColumn: '1 / -1' }}>
            <input type="checkbox" checked={isPublished} onChange={(e) => setIsPublished(e.target.checked)} />
            منشور في المتجر
          </label>

          <div style={{ gridColumn: '1 / -1' }}>
            <Button type="submit" variant="dark" disabled={createMutation.isPending}>
              {createMutation.isPending ? 'جاري الحفظ...' : 'حفظ المنتج'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
