import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { StatusBadge, formatDateAr, formatEgp, orderStatusLabel } from '@storology/ui';
import { api, STOREFRONT_BASE_URL } from '../../../shared/api';

function categoryBadgeStyle(category: string): { bg: string; color: string } {
  if (category.includes('صيدل')) return { bg: '#E0F2FE', color: '#0369A1' };
  if (category.includes('إكسسوار')) return { bg: '#F6E9D9', color: '#8C5628' };
  return { bg: '#DEF5EA', color: '#0B6B4F' };
}

function PaginationBar({
  page,
  totalPages,
  totalCount,
  pageSize,
  onChange
}: {
  page: number;
  totalPages: number;
  totalCount: number;
  pageSize: number;
  onChange: (next: number) => void;
}) {
  const start = totalCount === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, totalCount);

  return (
    <div className="st-dash-pagination">
      <span style={{ fontSize: 13, color: '#55645E' }}>
        عرض {start}–{end} من {totalCount}
      </span>
      <div className="st-dash-page-controls">
        <button
          type="button"
          className="st-dash-page-btn"
          disabled={page <= 1}
          onClick={() => onChange(Math.max(1, page - 1))}
        >
          السابق
        </button>
        {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
          <button
            key={p}
            type="button"
            className={`st-dash-page-num ${p === page ? 'is-active' : ''}`}
            onClick={() => onChange(p)}
          >
            {p}
          </button>
        ))}
        <button
          type="button"
          className="st-dash-page-btn"
          disabled={page >= totalPages}
          onClick={() => onChange(Math.min(totalPages, page + 1))}
        >
          التالي
        </button>
      </div>
    </div>
  );
}

export function AdminDashboardPage({ section }: { section: 'overview' | 'stores' | 'orders' }) {
  const [search, setSearch] = useState('');
  const [storesPage, setStoresPage] = useState(1);
  const [ordersPage, setOrdersPage] = useState(1);

  const storesPageSize = section === 'overview' ? 4 : 5;
  const ordersPageSize = 6;

  useEffect(() => {
    setStoresPage(1);
    setOrdersPage(1);
  }, [section, search]);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['platform-overview'],
    queryFn: () => api.getPlatformOverview()
  });

  const filteredStores = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    if (!q) return data.stores;
    return data.stores.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.slug.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        s.ownerName.toLowerCase().includes(q)
    );
  }, [data, search]);

  if (isLoading) {
    return <div style={{ padding: 48, textAlign: 'center', color: '#55645E' }}>جاري تحميل بيانات المنصة...</div>;
  }

  if (isError || !data) {
    return <div className="st-alert st-alert-danger">تعذر تحميل بيانات لوحة المشرف.</div>;
  }

  const storesTotalPages = Math.max(1, Math.ceil(filteredStores.length / storesPageSize));
  const safeStoresPage = Math.min(storesPage, storesTotalPages);
  const pagedStores = filteredStores.slice((safeStoresPage - 1) * storesPageSize, safeStoresPage * storesPageSize);

  const ordersTotalPages = Math.max(1, Math.ceil(data.recentOrders.length / ordersPageSize));
  const safeOrdersPage = Math.min(ordersPage, ordersTotalPages);
  const pagedOrders = data.recentOrders.slice((safeOrdersPage - 1) * ordersPageSize, safeOrdersPage * ordersPageSize);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, width: '100%', minWidth: 0 }}>
      {/* Header */}
      <header style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <h1 style={{ margin: 0, fontSize: 30, fontWeight: 600 }}>
            {section === 'stores'
              ? 'المتاجر والتجار'
              : section === 'orders'
                ? 'طلبات المنصة'
                : 'لوحة إدارة المنصة (Admin)'}
          </h1>
          <p style={{ margin: 0, fontSize: 14, color: '#55645E' }}>
            {section === 'stores'
              ? 'متابعة جميع المتاجر المسجّلة ونشاطها ومبيعاتها في مكان واحد.'
              : section === 'orders'
                ? 'مراقبة فورية لجميع الطلبات الصادرة عبر متاجر Storology.'
                : 'نظرة شاملة على المتاجر، التجار، الطلبات، وتوزيع أنواع الأنشطة.'}
          </p>
        </div>

        <div style={{ display: 'flex', gap: 10 }}>
          {section !== 'stores' && (
            <Link
              to="/admin/stores"
              style={{
                minHeight: 42,
                padding: '0 18px',
                borderRadius: 99,
                border: '1px solid #D5DEDB',
                background: '#FFFFFF',
                color: '#0C100F',
                fontSize: 13.5,
                fontWeight: 600,
                display: 'inline-flex',
                alignItems: 'center',
                textDecoration: 'none'
              }}
            >
              كل المتاجر ({data.totalStores})
            </Link>
          )}
          {section !== 'orders' && (
            <Link
              to="/admin/orders"
              style={{
                minHeight: 42,
                padding: '0 18px',
                borderRadius: 99,
                background: '#E2F6ED',
                color: '#0B6B4F',
                fontSize: 13.5,
                fontWeight: 600,
                display: 'inline-flex',
                alignItems: 'center',
                textDecoration: 'none'
              }}
            >
              كل الطلبات ({data.totalOrders})
            </Link>
          )}
        </div>
      </header>

      {/* OVERVIEW SECTION */}
      {section === 'overview' && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 14 }}>
            <div style={{ background: '#FFFFFF', border: '1px solid #E3E9E6', borderRadius: 22, padding: '20px 24px' }}>
              <div style={{ fontSize: 13.5, color: '#55645E' }}>إجمالي المتاجر</div>
              <div style={{ marginTop: 8, fontSize: 30, fontWeight: 700, color: '#0C100F' }}>{data.totalStores}</div>
              <div style={{ marginTop: 4, fontSize: 12.5, color: '#0B6B4F' }}>{data.totalMerchants} حساب مسجّل</div>
            </div>
            <div style={{ background: '#FFFFFF', border: '1px solid #E3E9E6', borderRadius: 22, padding: '20px 24px' }}>
              <div style={{ fontSize: 13.5, color: '#55645E' }}>إجمالي المنتجات</div>
              <div style={{ marginTop: 8, fontSize: 30, fontWeight: 700, color: '#0C100F' }}>{data.totalProducts}</div>
              <div style={{ marginTop: 4, fontSize: 12.5, color: '#55645E' }}>عبر كل المتاجر النشطة</div>
            </div>
            <div style={{ background: '#FFFFFF', border: '1px solid #E3E9E6', borderRadius: 22, padding: '20px 24px' }}>
              <div style={{ fontSize: 13.5, color: '#55645E' }}>إجمالي الطلبات</div>
              <div style={{ marginTop: 8, fontSize: 30, fontWeight: 700, color: '#0C100F' }}>{data.totalOrders}</div>
              <div style={{ marginTop: 4, fontSize: 12.5, color: '#55645E' }}>دورة طلب ودفع وشحن كاملة</div>
            </div>
            <div style={{ background: '#F4FBF8', border: '1.5px solid #B7E4D1', borderRadius: 22, padding: '20px 24px' }}>
              <div style={{ fontSize: 13.5, color: '#0B6B4F', fontWeight: 600 }}>حجم مبيعات المنصة (GMV)</div>
              <div style={{ marginTop: 8, fontSize: 28, fontWeight: 700, color: '#0B6B4F' }}>{formatEgp(data.totalGmvPiasters)}</div>
              <div style={{ marginTop: 4, fontSize: 12.5, color: '#55645E' }}>عمولات المنصة: {formatEgp(data.totalCommissionPiasters)}</div>
            </div>
          </div>

          {/* Store Types Breakdown */}
          <section style={{ background: '#FFFFFF', border: '1px solid #E3E9E6', borderRadius: 24, padding: '22px 26px', display: 'flex', flexDirection: 'column', gap: 14 }}>
            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>توزيع المتاجر حسب النشاط والثيم</h2>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
              {data.categoryBreakdown.map((item) => {
                const badge = categoryBadgeStyle(item.category);
                return (
                  <div
                    key={item.category}
                    style={{
                      flex: '1 1 180px',
                      padding: '14px 18px',
                      borderRadius: 18,
                      background: badge.bg,
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center'
                    }}
                  >
                    <strong style={{ fontSize: 15, color: badge.color }}>{item.category}</strong>
                    <span style={{ fontSize: 20, fontWeight: 700, color: badge.color }}>{item.count}</span>
                  </div>
                );
              })}
            </div>
          </section>
        </>
      )}

      {/* STORES TABLE (paginated) */}
      {(section === 'overview' || section === 'stores') && (
        <section style={{ background: '#FFFFFF', border: '1px solid #E3E9E6', borderRadius: 24, padding: '22px 26px', display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>المتاجر المسجّلة ({filteredStores.length})</h2>
            {section === 'stores' && (
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ابحث باسم المتجر أو الرابط أو التاجر..."
                style={{
                  minWidth: 260,
                  height: 44,
                  padding: '0 16px',
                  borderRadius: 14,
                  border: '1px solid #D5DEDB',
                  background: '#F9FBFA',
                  fontFamily: 'inherit',
                  fontSize: 14
                }}
              />
            )}
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
              <thead>
                <tr style={{ background: '#F4F7F5', color: '#55645E', textAlign: 'right' }}>
                  <th style={{ padding: '12px 14px', borderRadius: '0 12px 12px 0', fontWeight: 500 }}>المتجر</th>
                  <th style={{ padding: '12px 14px', fontWeight: 500 }}>النشاط / الثيم</th>
                  <th style={{ padding: '12px 14px', fontWeight: 500 }}>التاجر</th>
                  <th style={{ padding: '12px 14px', fontWeight: 500 }}>المنتجات</th>
                  <th style={{ padding: '12px 14px', fontWeight: 500 }}>الطلبات</th>
                  <th style={{ padding: '12px 14px', fontWeight: 500 }}>المبيعات</th>
                  <th style={{ padding: '12px 14px', borderRadius: '12px 0 0 12px', fontWeight: 500 }}>الرابط</th>
                </tr>
              </thead>
              <tbody key={`stores-${safeStoresPage}-${search}`} className="st-list-transition">
                {pagedStores.map((s) => {
                  const badge = categoryBadgeStyle(s.category);
                  return (
                    <tr key={s.storeId} style={{ borderBottom: '1px solid #EDF1EF' }}>
                      <td style={{ padding: '14px' }}>
                        <strong style={{ display: 'block', color: '#0C100F' }}>{s.name}</strong>
                        <span dir="ltr" style={{ fontSize: 12, color: '#55645E' }}>/store/{s.slug}</span>
                      </td>
                      <td style={{ padding: '14px' }}>
                        <span style={{ padding: '4px 12px', borderRadius: 99, background: badge.bg, color: badge.color, fontSize: 12.5, fontWeight: 600 }}>
                          {s.category}
                        </span>
                      </td>
                      <td style={{ padding: '14px' }}>
                        <div>{s.ownerName}</div>
                        <div dir="ltr" style={{ fontSize: 12, color: '#55645E', textAlign: 'right' }}>{s.contactEmail}</div>
                      </td>
                      <td style={{ padding: '14px', fontWeight: 600 }}>{s.productCount}</td>
                      <td style={{ padding: '14px', fontWeight: 600 }}>{s.orderCount}</td>
                      <td style={{ padding: '14px', fontWeight: 600, color: '#0B6B4F' }}>{formatEgp(s.gmvPiasters)}</td>
                      <td style={{ padding: '14px' }}>
                        <a
                          href={`${STOREFRONT_BASE_URL}/store/${s.slug}`}
                          target="_blank"
                          rel="noreferrer"
                          style={{
                            padding: '6px 14px',
                            borderRadius: 99,
                            background: '#E2F6ED',
                            color: '#0B6B4F',
                            fontSize: 12.5,
                            fontWeight: 600,
                            textDecoration: 'none',
                            whiteSpace: 'nowrap'
                          }}
                        >
                          فتح المتجر ↗
                        </a>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <PaginationBar
            page={safeStoresPage}
            totalPages={storesTotalPages}
            totalCount={filteredStores.length}
            pageSize={storesPageSize}
            onChange={setStoresPage}
          />
        </section>
      )}

      {/* ORDERS TABLE (paginated, shown only in orders section) */}
      {section === 'orders' && (
        <section style={{ background: '#FFFFFF', border: '1px solid #E3E9E6', borderRadius: 24, padding: '22px 26px', display: 'flex', flexDirection: 'column', gap: 16 }}>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>أحدث الطلبات على المنصة ({data.recentOrders.length})</h2>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
              <thead>
                <tr style={{ background: '#F4F7F5', color: '#55645E', textAlign: 'right' }}>
                  <th style={{ padding: '12px 14px', borderRadius: '0 12px 12px 0', fontWeight: 500 }}>رقم الطلب</th>
                  <th style={{ padding: '12px 14px', fontWeight: 500 }}>المتجر</th>
                  <th style={{ padding: '12px 14px', fontWeight: 500 }}>العميل</th>
                  <th style={{ padding: '12px 14px', fontWeight: 500 }}>الإجمالي</th>
                  <th style={{ padding: '12px 14px', fontWeight: 500 }}>الحالة</th>
                  <th style={{ padding: '12px 14px', borderRadius: '12px 0 0 12px', fontWeight: 500 }}>التوقيت</th>
                </tr>
              </thead>
              <tbody key={`orders-${safeOrdersPage}`} className="st-list-transition">
                {pagedOrders.map((ord) => {
                  const st = orderStatusLabel(ord.status);
                  return (
                    <tr key={ord.orderId} style={{ borderBottom: '1px solid #EDF1EF' }}>
                      <td style={{ padding: '14px' }}>
                        <span dir="ltr" style={{ padding: '4px 10px', borderRadius: 10, background: '#E2F6ED', color: '#0B6B4F', fontWeight: 600, fontSize: 13 }}>
                          {ord.orderNumber}
                        </span>
                      </td>
                      <td style={{ padding: '14px', fontWeight: 600 }}>{ord.storeName}</td>
                      <td style={{ padding: '14px' }}>
                        <div>{ord.customerName}</div>
                        <div dir="ltr" style={{ fontSize: 12, color: '#55645E', textAlign: 'right' }}>{ord.customerPhone}</div>
                      </td>
                      <td style={{ padding: '14px', fontWeight: 600 }}>{formatEgp(ord.totalPiasters)}</td>
                      <td style={{ padding: '14px' }}><StatusBadge label={st.label} variant={st.variant} /></td>
                      <td style={{ padding: '14px', fontSize: 13, color: '#55645E' }}>{formatDateAr(ord.createdAtUtc)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <PaginationBar
            page={safeOrdersPage}
            totalPages={ordersTotalPages}
            totalCount={data.recentOrders.length}
            pageSize={ordersPageSize}
            onChange={setOrdersPage}
          />
        </section>
      )}
    </div>
  );
}
