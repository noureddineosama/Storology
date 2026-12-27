import { useQuery } from '@tanstack/react-query';
import { Card, EmptyState, StatTile, StatusBadge, formatDateAr, formatEgp, formatSignedEgp } from '@storology/ui';
import { api } from '../../../shared/api';

export function WalletPage() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['wallet'],
    queryFn: () => api.getWallet()
  });

  if (isLoading) return <div>جاري تحميل المحفظة...</div>;
  if (isError || !data) return <div className="st-alert st-alert-danger">تعذر تحميل بيانات المحفظة.</div>;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div>
        <h1>محفظة التاجر والعمولات</h1>
        <p style={{ color: 'var(--st-muted)', margin: 0 }}>سجل شفاف لرصيدك التجريبي وعمولة 1% المخصومة على كل طلب مؤكد.</p>
      </div>

      <div className="st-stat-grid">
        <StatTile label="الرصيد الحالي" value={formatEgp(data.currentBalancePiasters)} accent />
        <StatTile label="إجمالي العمولات" value={formatEgp(data.totalCommissionsPiasters)} />
        <StatTile label="نسبة العمولة" value={`${data.commissionRatePercent}%`} sub="متجر عادي (بلا اشتراك شهري)" />
      </div>

      <Card>
        <h2 style={{ marginBottom: 16 }}>سجل الحركات المالية</h2>
        {data.entries.length === 0 ? (
          <EmptyState title="لا توجد حركات بعد" description="ستظهر هنا كل حركة رصيد أو عمولة 1% على طلباتك." />
        ) : (
          <div className="st-table-wrap">
            <table className="st-table">
              <thead>
                <tr>
                  <th>العملية</th>
                  <th>النوع</th>
                  <th>التاريخ</th>
                  <th>المبلغ</th>
                  <th>الرصيد بعد العملية</th>
                </tr>
              </thead>
              <tbody>
                {data.entries.map((e) => (
                  <tr key={e.entryId}>
                    <td style={{ fontWeight: 500 }}>{e.descriptionAr}</td>
                    <td>
                      <StatusBadge
                        label={e.entryType === 'SeedCredit' ? 'رصيد مبدئي' : 'عمولة طلب'}
                        variant={e.entryType === 'SeedCredit' ? 'success' : 'neutral'}
                      />
                    </td>
                    <td style={{ fontSize: 13, color: 'var(--st-muted)' }}>{formatDateAr(e.createdAtUtc)}</td>
                    <td className="ltr" style={{ fontWeight: 600, color: e.amountPiasters >= 0 ? 'var(--st-primary)' : 'var(--st-danger-fg)' }}>
                      {formatSignedEgp(e.amountPiasters)}
                    </td>
                    <td style={{ fontWeight: 600 }}>{formatEgp(e.balanceAfterPiasters)}</td>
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
