import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError, type PlatformUserDto } from '@storology/api-client';
import { formatEgp } from '@storology/ui';
import { api } from '../../../shared/api';

export function OwnerDashboardPage({ section }: { section: 'overview' | 'revenue' | 'admins' }) {
  const queryClient = useQueryClient();
  const [roleMsg, setRoleMsg] = useState<string | null>(null);
  const [roleErr, setRoleErr] = useState<string | null>(null);
  const [confirmBlockUser, setConfirmBlockUser] = useState<PlatformUserDto | null>(null);
  const [revPage, setRevPage] = useState(1);
  const [usersPage, setUsersPage] = useState(1);
  const pageSize = 5;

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

  const blockUserMutation = useMutation({
    mutationFn: ({ userId, isBlocked }: { userId: string; isBlocked: boolean }) =>
      api.setUserBlocked(userId, isBlocked),
    onSuccess: async (_, vars) => {
      await queryClient.invalidateQueries({ queryKey: ['platform-users'] });
      setConfirmBlockUser(null);
      setRoleMsg(vars.isBlocked ? 'تم حظر الحساب بنجاح ولن يتمكن من تسجيل الدخول.' : 'تم فك الحظر عن الحساب بنجاح.');
      setRoleErr(null);
    },
    onError: (err) => {
      setConfirmBlockUser(null);
      setRoleErr(err instanceof ApiError ? err.message : 'تعذر تحديث حالة الحساب.');
      setRoleMsg(null);
    }
  });

  if (overviewLoading || !overview) {
    return <div style={{ padding: 48, textAlign: 'center', color: '#55645E' }}>جاري تحميل لوحة مالك المنصة...</div>;
  }

  const avgOrderPiasters = overview.totalOrders > 0 ? Math.round(overview.totalGmvPiasters / overview.totalOrders) : 0;
  const adminCount = users?.filter((u) => u.roles.includes('Admin')).length ?? 0;

  const revTotalPages = Math.max(1, Math.ceil(overview.stores.length / pageSize));
  const safeRevPage = Math.min(revPage, revTotalPages);
  const pagedRevStores = overview.stores.slice((safeRevPage - 1) * pageSize, safeRevPage * pageSize);

  const usersList = users ?? [];
  const usersTotalPages = Math.max(1, Math.ceil(usersList.length / pageSize));
  const safeUsersPage = Math.min(usersPage, usersTotalPages);
  const pagedUsers = usersList.slice((safeUsersPage - 1) * pageSize, safeUsersPage * pageSize);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, width: '100%', minWidth: 0 }}>
      <header style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
            <h1 style={{ margin: 0, fontSize: 30, fontWeight: 600 }}>
              {section === 'revenue'
                ? 'إيرادات المنصة والعمولات'
                : section === 'admins'
                  ? 'إدارة المشرفين والصلاحيات'
                  : 'لوحة إدارة المنصة'}
            </h1>
            <span style={{ padding: '4px 12px', borderRadius: 99, background: '#E2F6ED', border: '1px solid #B7E4D1', color: '#0B6B4F', fontSize: 12.5, fontWeight: 600, whiteSpace: 'nowrap', flexShrink: 0 }}>
              إدارة المنصة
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
              to="/admin/revenue"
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
              to="/admin/admins"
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
              <tbody key={`rev-${safeRevPage}`} className="st-list-transition">
                {pagedRevStores.map((s) => (
                  <tr key={s.storeId} style={{ borderBottom: '1px solid #EDF1EF' }}>
                    <td style={{ padding: '14px' }}>
                      <strong style={{ display: 'block', color: '#0C100F' }}>{s.name}</strong>
                      <span dir="ltr" style={{ fontSize: 12, color: '#55645E' }}>/merchant/{s.slug}</span>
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
          <div className="st-dash-pagination">
            <span style={{ fontSize: 13, color: '#55645E' }}>
              عرض {overview.stores.length === 0 ? 0 : (safeRevPage - 1) * pageSize + 1}–{Math.min(safeRevPage * pageSize, overview.stores.length)} من {overview.stores.length}
            </span>
            <div className="st-dash-page-controls">
              <button type="button" className="st-dash-page-btn" disabled={safeRevPage <= 1} onClick={() => setRevPage((p) => Math.max(1, p - 1))}>السابق</button>
              {Array.from({ length: revTotalPages }, (_, i) => i + 1).map((p) => (
                <button key={p} type="button" className={`st-dash-page-num ${p === safeRevPage ? 'is-active' : ''}`} onClick={() => setRevPage(p)}>{p}</button>
              ))}
              <button type="button" className="st-dash-page-btn" disabled={safeRevPage >= revTotalPages} onClick={() => setRevPage((p) => Math.min(revTotalPages, p + 1))}>التالي</button>
            </div>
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
                    <th style={{ padding: '12px 14px', fontWeight: 500 }}>الحالة</th>
                    <th style={{ padding: '12px 14px', fontWeight: 500 }}>الصلاحيات</th>
                    <th style={{ padding: '12px 14px', borderRadius: '12px 0 0 12px', fontWeight: 500 }}>الإجراءات</th>
                  </tr>
                </thead>
                <tbody key={`users-${safeUsersPage}`} className="st-list-transition">
                  {pagedUsers.map((u) => {
                    const isAdminAccount = u.roles.includes('Admin');
                    return (
                      <tr key={u.userId} style={{ borderBottom: '1px solid #EDF1EF' }}>
                        <td style={{ padding: '14px' }}>
                          <strong style={{ display: 'block', color: '#0C100F' }}>{u.fullName}</strong>
                          <span dir="ltr" style={{ fontSize: 12.5, color: '#55645E' }}>{u.email}</span>
                        </td>
                        <td style={{ padding: '14px', color: '#55645E', whiteSpace: 'nowrap' }}>
                          {u.storeName ? (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                              <span style={{ color: '#0C100F', fontWeight: 500 }}>{u.storeName}</span>
                              <span dir="ltr" style={{ fontSize: 12, color: '#55645E', textAlign: 'right' }}>
                                /store/{u.storeSlug}
                              </span>
                            </div>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td style={{ padding: '14px', whiteSpace: 'nowrap' }}>
                          <span
                            style={{
                              padding: '3px 10px',
                              borderRadius: 99,
                              fontSize: 12,
                              fontWeight: 600,
                              whiteSpace: 'nowrap',
                              background: u.isBlocked ? '#FDF2F2' : '#E2F6ED',
                              color: u.isBlocked ? '#B42318' : '#0B6B4F'
                            }}
                          >
                            {u.isBlocked ? 'محظور' : 'نشط'}
                          </span>
                        </td>
                        <td style={{ padding: '14px', whiteSpace: 'nowrap' }}>
                          <div style={{ display: 'flex', flexWrap: 'nowrap', gap: 6 }}>
                            {u.roles.map((r) => (
                              <span
                                key={r}
                                style={{
                                  padding: '3px 10px',
                                  borderRadius: 99,
                                  fontSize: 12,
                                  fontWeight: 600,
                                  whiteSpace: 'nowrap',
                                  background: r === 'Admin' ? '#E2F6ED' : '#F1F4F3',
                                  color: r === 'Admin' ? '#0B6B4F' : '#46504D'
                                }}
                              >
                                {r}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td style={{ padding: '14px', whiteSpace: 'nowrap' }}>
                          <div style={{ display: 'flex', flexWrap: 'nowrap', alignItems: 'center', gap: 8 }}>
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
                                whiteSpace: 'nowrap',
                                flexShrink: 0,
                                cursor: 'pointer'
                              }}
                            >
                              {isAdminAccount ? 'إزالة صلاحية المشرف' : 'ترقية لمشرف (Admin)'}
                            </button>
                            <button
                              type="button"
                              disabled={blockUserMutation.isPending}
                              onClick={() => setConfirmBlockUser(u)}
                              style={{
                                minHeight: 36,
                                padding: '0 14px',
                                borderRadius: 99,
                                border: u.isBlocked ? '1px solid #B7E4D1' : '1px solid #F3D4D1',
                                background: u.isBlocked ? '#F1FAF5' : '#FFFFFF',
                                color: u.isBlocked ? '#0B6B4F' : '#B42318',
                                fontFamily: 'inherit',
                                fontSize: 12.5,
                                fontWeight: 600,
                                whiteSpace: 'nowrap',
                                flexShrink: 0,
                                cursor: 'pointer'
                              }}
                            >
                              {u.isBlocked ? 'فك الحظر' : 'حظر الحساب'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          {!usersLoading && usersList.length > 0 && (
            <div className="st-dash-pagination">
              <span style={{ fontSize: 13, color: '#55645E' }}>
                عرض {(safeUsersPage - 1) * pageSize + 1}–{Math.min(safeUsersPage * pageSize, usersList.length)} من {usersList.length}
              </span>
              <div className="st-dash-page-controls">
                <button type="button" className="st-dash-page-btn" disabled={safeUsersPage <= 1} onClick={() => setUsersPage((p) => Math.max(1, p - 1))}>السابق</button>
                {Array.from({ length: usersTotalPages }, (_, i) => i + 1).map((p) => (
                  <button key={p} type="button" className={`st-dash-page-num ${p === safeUsersPage ? 'is-active' : ''}`} onClick={() => setUsersPage(p)}>{p}</button>
                ))}
                <button type="button" className="st-dash-page-btn" disabled={safeUsersPage >= usersTotalPages} onClick={() => setUsersPage((p) => Math.min(usersTotalPages, p + 1))}>التالي</button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Block / Unblock Confirmation Modal */}
      {confirmBlockUser && (
        <div
          role="dialog"
          aria-modal="true"
          className="st-modal-backdrop"
          onClick={() => !blockUserMutation.isPending && setConfirmBlockUser(null)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 250,
            background: 'rgba(12, 16, 15, 0.42)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20
          }}
        >
          <div
            className="st-modal-panel"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: 440,
              background: '#FFFFFF',
              border: '1px solid #DDE7E2',
              borderRadius: 26,
              padding: '28px 28px 24px',
              display: 'flex',
              flexDirection: 'column',
              gap: 16,
              boxShadow: '0 24px 60px -24px rgba(12, 16, 15, 0.28)'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 14,
                  flex: 'none',
                  background: confirmBlockUser.isBlocked ? '#E2F6ED' : '#FDF2F2',
                  color: confirmBlockUser.isBlocked ? '#0B6B4F' : '#B42318',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 20,
                  fontWeight: 700
                }}
              >
                {confirmBlockUser.isBlocked ? '✓' : '!'}
              </span>
              <h2 style={{ margin: 0, fontSize: 19, fontWeight: 700, color: '#0C100F' }}>
                {confirmBlockUser.isBlocked ? 'تأكيد فك الحظر' : 'تأكيد حظر الحساب'}
              </h2>
            </div>

            <p style={{ margin: 0, fontSize: 14.5, color: '#55645E', lineHeight: 1.7 }}>
              {confirmBlockUser.isBlocked ? (
                <>
                  هل تريد فك الحظر عن حساب <strong>{confirmBlockUser.fullName}</strong> (<span dir="ltr">{confirmBlockUser.email}</span>) والسماح له بتسجيل الدخول مرة أخرى؟
                </>
              ) : (
                <>
                  هل أنت متأكد من حظر حساب <strong>{confirmBlockUser.fullName}</strong> (<span dir="ltr">{confirmBlockUser.email}</span>)؟ لن يتمكن المستخدم من تسجيل الدخول حتى يتم فك الحظر.
                </>
              )}
            </p>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 4 }}>
              <button
                type="button"
                disabled={blockUserMutation.isPending}
                onClick={() => setConfirmBlockUser(null)}
                style={{
                  minHeight: 42,
                  padding: '0 20px',
                  borderRadius: 99,
                  border: '1px solid #D5DEDB',
                  background: '#FFFFFF',
                  color: '#0C100F',
                  fontFamily: 'inherit',
                  fontSize: 14,
                  fontWeight: 500,
                  cursor: 'pointer'
                }}
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={blockUserMutation.isPending}
                onClick={() =>
                  blockUserMutation.mutate({
                    userId: confirmBlockUser.userId,
                    isBlocked: !confirmBlockUser.isBlocked
                  })
                }
                style={{
                  minHeight: 42,
                  padding: '0 22px',
                  borderRadius: 99,
                  border: 0,
                  background: confirmBlockUser.isBlocked ? '#0B6B4F' : '#B42318',
                  color: '#FFFFFF',
                  fontFamily: 'inherit',
                  fontSize: 14,
                  fontWeight: 600,
                  cursor: blockUserMutation.isPending ? 'wait' : 'pointer'
                }}
              >
                {blockUserMutation.isPending
                  ? 'جاري التنفيذ...'
                  : confirmBlockUser.isBlocked
                    ? 'تأكيد فك الحظر'
                    : 'تأكيد الحظر'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
