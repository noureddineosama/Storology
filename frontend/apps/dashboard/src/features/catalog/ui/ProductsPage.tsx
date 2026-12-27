import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Button, Card, EmptyState, PageHeader, StatTile, StatusBadge, formatEgp } from '@storology/ui';
import { API_BASE_URL, api } from '../../../shared/api';
import { ProductAddModal } from './ProductAddModal';
import { ProductEditModal } from './ProductEditModal';

export function ProductsPage() {
  const navigate = useNavigate();
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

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
            <Button variant="dark" onClick={() => setShowAddModal(true)}>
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
                          <div style={{ fontSize: 13, color: 'var(--st-muted)' }}>{item.category} · {item.variantCount} متغير</div>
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

      {showAddModal && <ProductAddModal onClose={() => setShowAddModal(false)} />}

      {editingProductId && (
        <ProductEditModal
          productId={editingProductId}
          onClose={() => setEditingProductId(null)}
        />
      )}
    </div>
  );
}
