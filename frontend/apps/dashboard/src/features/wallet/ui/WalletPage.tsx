import { useQuery } from '@tanstack/react-query';
import { Card, EmptyState, PageHeader, StatTile, formatDateAr, formatEgpValue, formatSignedEgp } from '@storology/ui';
import { api } from '../../../shared/api';

export function WalletPage() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['wallet'],
    queryFn: () => api.getWallet()
  });

  if (isLoading) return <div style={{ color: '#5B6964' }}>جاري تحميل المحفظة...</div>;
  if (isError || !data) return <div className="st-alert st-alert-danger">تعذر تحميل بيانات المحفظة.</div>;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <PageHeader
        icon={
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
            <path d="M3 7h16v12H3zM3 7l13-3v3M15 13h4" />
          </svg>
        }
        title="المحفظة"
        subtitle="عمولة المنصة بتتخصم من هنا مع كل طلب."
      />

      <div className="st-stat-grid">
        <StatTile label="الرصيد الحالي" value={formatEgpValue(data.currentBalancePiasters)} sub="ج.م" />
        <StatTile label="إجمالي العمولات" value={formatEgpValue(data.totalCommissionsPiasters)} sub="ج.م" />
        <StatTile label="نسبة العمولة" value={`${data.commissionRatePercent}%`} sub="متجر عادي" />
      </div>

      <Card>
        <div><h2 style={{ fontSize: 20 }}>حركة المحفظة</h2></div>
        {data.entries.length === 0 ? (
          <EmptyState title="لا توجد حركات بعد" description="ستظهر هنا كل حركة رصيد أو عمولة 1% على طلباتك." />
        ) : (
          <div className="st-table-wrap">
            <table className="st-table" style={{ minWidth: 520 }}>
              <thead>
                <tr>
                  <th scope="col" style={{ width: '40%' }}>العملية</th>
                  <th scope="col" style={{ width: '20%' }}>التاريخ</th>
                  <th scope="col" style={{ width: '20%' }}>المبلغ</th>
                  <th scope="col" style={{ width: '20%' }}>الرصيد</th>
                </tr>
              </thead>
              <tbody>
                {data.entries.map((e) => (
                  <tr key={e.entryId}>
                    <th scope="row">{e.descriptionAr}</th>
                    <td style={{ color: '#5B6964' }}>{formatDateAr(e.createdAtUtc)}</td>
                    <td>
                      <span dir="ltr" style={{ fontWeight: 600, color: e.amountPiasters >= 0 ? '#0B6B53' : '#8C2317' }}>
                        {formatSignedEgp(e.amountPiasters)}
                      </span>
                    </td>
                    <td>{formatEgpValue(e.balanceAfterPiasters)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
