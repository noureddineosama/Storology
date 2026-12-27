import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { formatEgp } from '@storology/ui';
import { API_BASE_URL, api } from '../../../shared/api';
import { ProductAddModal } from './ProductAddModal';
import { ProductEditModal } from './ProductEditModal';

const GARMENT_TINTS: ReadonlyArray<readonly [string, string]> = [
  ['#dff0e8', '#2f8f6b'],
  ['#fbe9e7', '#b8403a'],
  ['#e6ebf6', '#253a6e'],
  ['#f4eee2', '#9b6b1d']
];

function ProductVariantsDrawer({ productId }: { productId: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ['product', productId],
    queryFn: () => api.getProduct(productId)
  });

  if (isLoading) {
    return <div style={{ padding: '0 14px 14px', fontSize: 13, color: '#56615d' }}>جاري تحميل المتغيرات...</div>;
  }

  if (!data || data.variants.length === 0) return null;

  return (
    <div className="st-list-transition" style={{ display: 'flex', flexWrap: 'wrap', gap: 10, padding: '0 14px 16px' }}>
      {data.variants.map((v) => {
        const available = Math.max(0, v.stockOnHand - v.stockReserved);
        return (
          <div
            key={v.variantId}
            style={{
              padding: '10px 16px',
              borderRadius: 14,
              background: available > 0 ? '#f3f6f5' : '#fbe9e7',
              color: available > 0 ? '#111615' : '#8c1d18',
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              fontSize: 13
            }}
          >
            <strong>
              {v.size ? `مقاس ${v.size}` : v.sku}
              {v.color ? ` · ${v.color}` : ''}
            </strong>
            <span>{available} قطعة</span>
          </div>
        );
      })}
    </div>
  );
}

export function ProductsPage() {
  const navigate = useNavigate();
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [expandedProductId, setExpandedProductId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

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

  const totalProducts = data?.totalProducts ?? 0;
  const publishedCount = data?.publishedCount ?? 0;
  const outOfStockCount = data?.outOfStockCount ?? 0;
  const inStockCount = Math.max(0, totalProducts - outOfStockCount);
  const maxRowStock = Math.max(...(data?.items.map((x) => x.totalAvailableStock) ?? [1]), 1);

  const filterTabs: Array<{ id: string; label: string; count: number }> = [
    { id: '', label: 'الكل', count: totalProducts },
    { id: 'published', label: 'متوفر', count: inStockCount },
    { id: 'out_of_stock', label: 'نفد المخزون', count: outOfStockCount }
  ];

  const stats = [
    { label: 'إجمالي المنتجات', value: String(totalProducts), bg: '#fff', fg: '#0C100F', labelColor: '#55645E', border: '#e3eae7' },
    { label: 'منشور في المتجر', value: String(publishedCount), bg: '#fff', fg: '#0C100F', labelColor: '#55645E', border: '#e3eae7' },
    { label: 'إجمالي المخزون المتاح', value: `${data?.totalStockUnits ?? 0} قطعة`, bg: '#F5F7F6', fg: '#0B6B4F', labelColor: '#55645E', border: '#E3E9E6' },
    { label: 'نفد المخزون', value: String(outOfStockCount), bg: '#fbe9e7', fg: '#8c1d18', labelColor: '#8c1d18', border: '#f2cfcb' }
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18, minWidth: 0, flex: 1, minHeight: 'calc(100dvh - 4rem)' }}>
      {/* Header */}
      <header style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <h1 style={{ margin: 0, fontSize: 30, fontWeight: 600 }}>المنتجات والمخزون</h1>
          <p style={{ margin: 0, fontSize: 14, color: '#56615d' }}>
            أضف منتجاتك ومتغيراتها وأسعارها وكميات المخزون.
          </p>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            style={{
              height: 50,
              padding: '0 26px',
              border: 0,
              borderRadius: 25,
              background: '#0c100f',
              color: '#fff',
              fontSize: 14,
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            + إضافة منتج جديد
          </button>
          <button
            type="button"
            onClick={() => navigate('/payments')}
            style={{
              height: 50,
              padding: '0 24px',
              border: 0,
              borderRadius: 25,
              background: '#66e3b4',
              color: '#0c100f',
              fontSize: 14,
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            وسائل الدفع ←
          </button>
        </div>
      </header>

      {/* 4 KPI Stat Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 14 }}>
        {stats.map((st) => (
          <div
            key={st.label}
            className="st-kpi-block"
            style={{
              padding: '20px 22px',
              borderRadius: 22,
              background: st.bg,
              color: st.fg,
              border: `1px solid ${st.border}`,
              display: 'flex',
              flexDirection: 'column',
              gap: 8
            }}
          >
            <span style={{ fontSize: 13, color: st.labelColor }}>{st.label}</span>
            <strong style={{ fontSize: 30, fontWeight: 600, lineHeight: 1.2 }}>{st.value}</strong>
          </div>
        ))}
      </div>

      {/* Products Table Section */}
      <section style={{ flex: 1, padding: 20, borderRadius: 26, background: '#fff', border: '1.5px solid #d5dfdb', display: 'flex', flexDirection: 'column', gap: 14 }}>
        {/* Filter Pills + Search + Page Size */}
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <div role="group" aria-label="تصفية حسب الحالة" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {filterTabs.map((t) => {
              const active = statusFilter === t.id;
              return (
                <button
                  key={t.id || 'all'}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setStatusFilter(t.id);
                    setPage(1);
                  }}
                  style={{
                    height: 44,
                    padding: '0 18px',
                    borderRadius: 22,
                    border: `1px solid ${active ? '#0c100f' : '#d5ddda'}`,
                    background: active ? '#0c100f' : '#fff',
                    color: active ? '#fff' : '#111615',
                    fontSize: 13,
                    fontWeight: 500,
                    cursor: 'pointer',
                    transition: 'background-color 380ms ease, color 380ms ease, border-color 380ms ease'
                  }}
                >
                  {t.label} ({t.count})
                </button>
              );
            })}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: '1 1 280px', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
            <input
              type="search"
              aria-label="ابحث بالاسم أو SKU"
              placeholder="ابحث بالاسم أو SKU..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              style={{
                flex: '1 1 220px',
                maxWidth: 340,
                height: 46,
                boxSizing: 'border-box',
                padding: '0 18px',
                borderRadius: 16,
                border: '1px solid #d5ddda',
                background: '#f9fbfa',
                fontFamily: 'inherit',
                fontSize: 14,
                color: '#111615'
              }}
            />
            <select
              aria-label="عدد العناصر في الصفحة"
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              style={{
                height: 46,
                padding: '0 14px',
                borderRadius: 16,
                border: '1px solid #d5ddda',
                background: '#f9fbfa',
                fontFamily: 'inherit',
                fontSize: 13,
                color: '#111615'
              }}
            >
              <option value={5}>5 / صفحة</option>
              <option value={10}>10 / صفحة</option>
              <option value={20}>20 / صفحة</option>
            </select>
          </div>
        </div>

        {/* Rows Container */}
        <div style={{ flex: 1, overflowX: 'auto', overflowY: 'hidden', display: 'flex', flexDirection: 'column' }}>
          <div className="st-prod-row" style={{ padding: '12px 14px', borderRadius: 14, background: '#f3f6f5', fontSize: 13, color: '#56615d', fontWeight: 500 }}>
            <span>المنتج</span>
            <span>SKU</span>
            <span>السعر</span>
            <span>المخزون المتاح</span>
            <span>الحالة</span>
            <span />
          </div>

          {isLoading ? (
            <div style={{ padding: 32, textAlign: 'center', color: '#56615d', fontSize: 14 }}>جاري تحميل المنتجات...</div>
          ) : !data || data.items.length === 0 ? (
            <p style={{ margin: 0, padding: 36, textAlign: 'center', color: '#56615d', fontSize: 14 }}>
              مفيش منتجات مطابقة.
            </p>
          ) : (
            <div key={`${statusFilter}-${currentPage}-${pageSize}`} className="st-list-transition">
              {data.items.map((item, idx) => {
              const isOpen = expandedProductId === item.productId;
              const inStock = item.totalAvailableStock > 0;
              const stockPct = Math.round((item.totalAvailableStock / maxRowStock) * 100);
              const [tint, ink] = GARMENT_TINTS[idx % GARMENT_TINTS.length];
              const badgeLabel = !inStock ? 'نفد' : item.isPublished ? 'منشور' : 'مسودة';
              const badgeBg = !inStock ? '#fbe9e7' : item.isPublished ? '#dff5ec' : '#eef2f0';
              const badgeFg = !inStock ? '#a3201a' : item.isPublished ? '#0b6b4f' : '#46504d';

              return (
                <div key={item.productId} style={{ borderBottom: '1px solid #edf1ef' }}>
                  <div className="st-prod-row" style={{ padding: 14 }}>
                    {/* Product Thumbnail + Name */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                      {item.primaryImageUrl ? (
                        <img
                          src={`${API_BASE_URL}${item.primaryImageUrl}`}
                          alt={item.name}
                          style={{ flex: 'none', width: 56, height: 56, borderRadius: 16, objectFit: 'cover' }}
                        />
                      ) : (
                        <span
                          style={{
                            flex: 'none',
                            width: 56,
                            height: 56,
                            borderRadius: 16,
                            background: tint,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center'
                          }}
                        >
                          <svg aria-hidden="true" width="38" height="38" viewBox="0 0 100 100">
                            <path
                              d="M35 14L14 24L6 44L22 51L26 44V88H74V44L78 51L94 44L86 24L65 14C62 20 56 23 50 23C44 23 38 20 35 14Z"
                              fill={ink}
                            />
                          </svg>
                        </span>
                      )}
                      <span style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
                        <strong style={{ fontSize: 14, fontWeight: 600 }}>{item.name}</strong>
                        <span style={{ fontSize: 13, color: '#56615d' }}>{item.category} · {item.variantCount} متغير</span>
                      </span>
                    </div>

                    {/* SKU */}
                    <span dir="ltr" style={{ fontSize: 13, textAlign: 'right', whiteSpace: 'nowrap' }}>
                      {item.primarySku}
                    </span>

                    {/* Price */}
                    <strong style={{ fontSize: 14, fontWeight: 600, whiteSpace: 'nowrap' }}>
                      {formatEgp(item.minPricePiasters)}
                    </strong>

                    {/* Stock + Bar */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <span style={{ fontSize: 13 }}>{item.totalAvailableStock} قطعة</span>
                      <div style={{ height: 6, borderRadius: 3, background: '#e3eae7', overflow: 'hidden' }}>
                        <div style={{ height: 6, borderRadius: 3, width: `${stockPct}%`, background: '#0b6b4f' }} />
                      </div>
                    </div>

                    {/* Status Badge */}
                    <span
                      style={{
                        justifySelf: 'start',
                        padding: '5px 14px',
                        borderRadius: 14,
                        background: badgeBg,
                        color: badgeFg,
                        fontSize: 13,
                        fontWeight: 600,
                        whiteSpace: 'nowrap'
                      }}
                    >
                      {badgeLabel}
                    </span>

                    {/* Edit + Expand Variants */}
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
                      <button
                        type="button"
                        onClick={() => setEditingProductId(item.productId)}
                        style={{
                          height: 44,
                          padding: '0 18px',
                          borderRadius: 22,
                          border: '1px solid #c9d6d1',
                          background: '#fff',
                          color: '#0b6b4f',
                          fontSize: 13,
                          fontWeight: 600,
                          cursor: 'pointer'
                        }}
                      >
                        تعديل
                      </button>
                      <button
                        type="button"
                        className={`st-prod-expand-btn ${isOpen ? 'is-open' : ''}`}
                        aria-label={`متغيرات ${item.name}`}
                        aria-expanded={isOpen}
                        onClick={() => setExpandedProductId(isOpen ? null : item.productId)}
                      >
                        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M6 9l6 6 6-6" />
                        </svg>
                      </button>
                    </div>
                  </div>

                  {isOpen && <ProductVariantsDrawer productId={item.productId} />}
                </div>
              );
            })}
            </div>
          )}
        </div>

        {/* Pagination Footer */}
        {!isLoading && data && totalCount > 0 && (
          <div className="st-dash-orders-footer" style={{ paddingTop: 10 }}>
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
      </section>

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
