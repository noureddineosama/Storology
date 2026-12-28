import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError } from '@storology/api-client';
import { formatEgp } from '@storology/ui';
import { api } from '../../../shared/api';

export function OwnerDashboardPage({ section }: { section: 'overview' | 'revenue' | 'admins' }) {
  const queryClient = useQueryClient();
  const [roleMsg, setRoleMsg] = useState<string | null>(null);
  const [roleErr, setRoleErr] = useState<string | null>(null);

  const { data: overview, isLoading: overviewLoading } = useQuery({
    queryKey: ['platform-overview'],
    queryFn: () => api.getPlatformOverview()
  });

  const { data: users, isLoading: usersLoading } = useQuery({
    queryKey: ['platform-users'],
    queryFn: () => api.getPlatformUsers(),
    enabled: section === 'admins' || section === 'overview'
  });

  const toggleAdminMutation = useMutation({
    mutationFn: ({ userId, isAdmin }: { userId: string; isAdmin: boolean }) =>
      api.setUserAdminRole(userId, isAdmin),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['platform-users'] });
      setRoleMsg('تم تحديث صلاحية المشرف بنجاح.');
      setRoleErr(null);
    },
    onError: (err) => {
      setRoleErr(err instanceof ApiError ? err.message : 'تعذر تعديل الصلاحية.');
      setRoleMsg(null);
    }
  });

  if (overviewLoading || !overview) {
    return <div style={{ padding: 48, textAlign: 'center', color: '#55645E' }}>جاري تحميل لوحة مالك المنصة...</div>;
  }

  const avgOrderPiasters = overview.totalOrders > 0 ? Math.round(overview.totalGmvPiasters / overview.totalOrders) : 0;
  const adminCount = users?.filter((u) => u.roles.includes('Admin') || u.roles.includes('Owner')).length ?? 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, width: '100%', minWidth: 0 }}>
      <header style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <h1 style={{ margin: 0, fontSize: 30, fontWeight: 600 }}>
              {section === 'revenue'
                ? 'إيرادات المنصة والعمولات'
                : section === 'admins'
                  ? 'إدارة المشرفين والصلاحيات'
                  : 'لوحة مالك المنصة (Owner)'}
            </h1>
            <span style={{ padding: '4px 12px', borderRadius: 99, background: '#FAF2E8', border: '1px solid #E4C9AA', color: '#8C5628', fontSize: 12.5, fontWeight: 600 }}>
              صلاحية المالك
            </span>
          </div>
          <p style={{ margin: 0, fontSize: 14, color: '#55645E' }}>
            {section === 'revenue'
              ? 'متابعة دقيقة لحجم المبيعات (GMV) وأرباح عمولة 1% من كل متجر.'
              : section === 'admins'
                ? 'ترقية أو سحب صلاحية مشرف المنصة (Admin) للحسابات المسجّلة.'
                : 'الملخص التنفيذي لأرباح المنصة، المتاجر الأعلى أداءً، وفريق الإدارة.'}
          </p>
        </div>

        <div style={{ display: 'flex', gap: 10 }}>
          {section !== 'revenue' && (
            <Link
              to="/owner/revenue"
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
              تقرير الإيرادات
            </Link>
          )}
          {section !== 'admins' && (
            <Link
              to="/owner/admins"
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
              إدارة المشرفين ({adminCount})
            </Link>
          )}
        </div>
      </header>

      {/* Executive KPI Cards */}
      {(section === 'overview' || section === 'revenue') && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
          <div style={{ background: '#F2FBF7', border: '1.5px solid #9ADCC0', borderRadius: 22, padding: '20px 24px' }}>
            <div style={{ fontSize: 13.5, color: '#0B6B4F', fontWeight: 600 }}>صافي إيرادات المنصة (عمولة {overview.commissionRatePercent}%)</div>
            <div style={{ marginTop: 8, fontSize: 30, fontWeight: 700, color: '#0B6B4F' }}>{formatEgp(overview.totalCommissionPiasters)}</div>
            <div style={{ marginTop: 4, fontSize: 12.5, color: '#55645E' }}>تُحتسب تلقائيًا عند كل طلب مكتمل</div>
          </div>
          <div style={{ background: '#FFFFFF', border: '1px solid #E3E9E6', borderRadius: 22, padding: '20px 24px' }}>
            <div style={{ fontSize: 13.5, color: '#55645E' }}>إجمالي حجم المبيعات (GMV)</div>
            <div style={{ marginTop: 8, fontSize: 30, fontWeight: 700, color: '#0C100F' }}>{formatEgp(overview.totalGmvPiasters)}</div>
            <div style={{ marginTop: 4, fontSize: 12.5, color: '#55645E' }}>من {overview.totalOrders} طلب عبر المنصة</div>
          </div>
          <div style={{ background: '#FFFFFF', border: '1px solid #E3E9E6', borderRadius: 22, padding: '20px 24px' }}>
            <div style={{ fontSize: 13.5, color: '#55645E' }}>متوسط قيمة الطلب</div>
            <div style={{ marginTop: 8, fontSize: 30, fontWeight: 700, color: '#0C100F' }}>{formatEgp(avgOrderPiasters)}</div>
            <div style={{ marginTop: 4, fontSize: 12.5, color: '#55645E' }}>عبر {overview.totalStores} متاجر نشطة</div>
          </div>
          <div style={{ background: '#FAF6F0', border: '1.5px solid #E4C9AA', borderRadius: 22, padding: '20px 24px' }}>
            <div style={{ fontSize: 13.5, color: '#8C5628', fontWeight: 600 }}>فريق الإدارة والمشرفون</div>
            <div style={{ marginTop: 8, fontSize: 30, fontWeight: 700, color: '#8C5628' }}>{adminCount}</div>
            <div style={{ marginTop: 4, fontSize: 12.5, color: '#6B574C' }}>مالك + مشرفي المنصة</div>
          </div>
        </div>
      )}

      {/* Revenue Breakdown by Store */}
      {(section === 'overview' || section === 'revenue') && (
        <section style={{ background: '#FFFFFF', border: '1px solid #E3E9E6', borderRadius: 24, padding: '22px 26px', display: 'flex', flexDirection: 'column', gap: 16 }}>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>توزيع المبيعات والعمولات حسب المتجر</h2>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
              <thead>
                <tr style={{ background: '#F4F7F5', color: '#55645E', textAlign: 'right' }}>
                  <th style={{ padding: '12px 14px', borderRadius: '0 12px 12px 0', fontWeight: 500 }}>المتجر</th>
                  <th style={{ padding: '12px 14px', fontWeight: 500 }}>النشاط</th>
                  <th style={{ padding: '12px 14px', fontWeight: 500 }}>الطلبات</th>
                  <th style={{ padding: '12px 14px', fontWeight: 500 }}>حجم المبيعات (GMV)</th>
                  <th style={{ padding: '12px 14px', borderRadius: '12px 0 0 12px', fontWeight: 500 }}>عمولة المنصة (1%)</th>
                </tr>
              </thead>
              <tbody>
                {overview.stores.map((s) => (
                  <tr key={s.storeId} style={{ borderBottom: '1px solid #EDF1EF' }}>
                    <td style={{ padding: '14px' }}>
                      <strong style={{ display: 'block', color: '#0C100F' }}>{s.name}</strong>
                      <span dir="ltr" style={{ fontSize: 12, color: '#55645E' }}>/m/{s.slug}</span>
                    </td>
                    <td style={{ padding: '14px', color: '#55645E' }}>{s.category}</td>
                    <td style={{ padding: '14px', fontWeight: 600 }}>{s.orderCount}</td>
                    <td style={{ padding: '14px', fontWeight: 600 }}>{formatEgp(s.gmvPiasters)}</td>
                    <td style={{ padding: '14px', fontWeight: 700, color: '#0B6B4F' }}>{formatEgp(s.commissionPiasters)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Owner Exclusive: Admin Role Management */}
      {section === 'admins' && (
        <section style={{ background: '#FFFFFF', border: '1px solid #E3E9E6', borderRadius: 24, padding: '22px 26px', display: 'flex', flexDirection: 'column', gap: 16 }}>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>حسابات المنصة والصلاحيات</h2>
          {roleMsg && <div className="st-alert st-alert-success">{roleMsg}</div>}
          {roleErr && <div className="st-alert st-alert-danger" role="alert">{roleErr}</div>}

          {usersLoading || !users ? (
            <div style={{ padding: 24, color: '#55645E' }}>جاري تحميل الحسابات...</div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
                <thead>
                  <tr style={{ background: '#F4F7F5', color: '#55645E', textAlign: 'right' }}>
                    <th style={{ padding: '12px 14px', borderRadius: '0 12px 12px 0', fontWeight: 500 }}>المستخدم</th>
                    <th style={{ padding: '12px 14px', fontWeight: 500 }}>المتجر المرتبط</th>
                    <th style={{ padding: '12px 14px', fontWeight: 500 }}>الصلاحيات</th>
                    <th style={{ padding: '12px 14px', borderRadius: '12px 0 0 12px', fontWeight: 500 }}>إدارة صلاحية المشرف</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => {
                    const isOwnerAccount = u.roles.includes('Owner');
                    const isAdminAccount = u.roles.includes('Admin');
                    return (
                      <tr key={u.userId} style={{ borderBottom: '1px solid #EDF1EF' }}>
                        <td style={{ padding: '14px' }}>
                          <strong style={{ display: 'block', color: '#0C100F' }}>{u.fullName}</strong>
                          <span dir="ltr" style={{ fontSize: 12.5, color: '#55645E' }}>{u.email}</span>
                        </td>
                        <td style={{ padding: '14px', color: '#55645E' }}>
                          {u.storeName ? `${u.storeName} (/s/${u.storeSlug})` : '—'}
                        </td>
                        <td style={{ padding: '14px' }}>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                            {u.roles.map((r) => (
                              <span
                                key={r}
                                style={{
                                  padding: '3px 10px',
                                  borderRadius: 99,
                                  fontSize: 12,
                                  fontWeight: 600,
                                  background: r === 'Owner' ? '#FAF2E8' : r === 'Admin' ? '#E2F6ED' : '#F1F4F3',
                                  color: r === 'Owner' ? '#8C5628' : r === 'Admin' ? '#0B6B4F' : '#46504D'
                                }}
                              >
                                {r}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td style={{ padding: '14px' }}>
                          {isOwnerAccount ? (
                            <span style={{ fontSize: 12.5, color: '#8C5628', fontWeight: 600 }}>حساب المالك الأساسي</span>
                          ) : (
                            <button
                              type="button"
                              disabled={toggleAdminMutation.isPending}
                              onClick={() => toggleAdminMutation.mutate({ userId: u.userId, isAdmin: !isAdminAccount })}
                              style={{
                                minHeight: 36,
                                padding: '0 14px',
                                borderRadius: 99,
                                border: isAdminAccount ? '1px solid #F3D4D1' : 0,
                                background: isAdminAccount ? '#FDF2F2' : '#E2F6ED',
                                color: isAdminAccount ? '#B42318' : '#0B6B4F',
                                fontFamily: 'inherit',
                                fontSize: 12.5,
                                fontWeight: 600,
                                cursor: 'pointer'
                              }}
                            >
                              {isAdminAccount ? 'إزالة صلاحية المشرف' : 'ترقية لمشرف (Admin)'}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
