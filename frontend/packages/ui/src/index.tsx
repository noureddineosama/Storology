import type { ReactNode, ButtonHTMLAttributes, InputHTMLAttributes } from 'react';

export function formatEgp(piasters: number): string {
  const major = piasters / 100;
  return `${major.toLocaleString('en-US', { minimumFractionDigits: major % 1 === 0 ? 0 : 2, maximumFractionDigits: 2 })} ج.م`;
}

export function formatSignedEgp(piasters: number): string {
  const sign = piasters >= 0 ? '+' : '−';
  const abs = Math.abs(piasters) / 100;
  return `${sign}${abs.toFixed(2)} ج.م`;
}

export function formatDateAr(iso: string): string {
  try {
    return new Date(iso).toLocaleString('ar-EG', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return iso;
  }
}

export type BadgeVariant = 'success' | 'warning' | 'danger' | 'neutral';

export function orderStatusLabel(status: string): { label: string; variant: BadgeVariant } {
  switch (status) {
    case 'PendingPayment': return { label: 'في انتظار الدفع', variant: 'warning' };
    case 'Confirmed': return { label: 'مؤكد', variant: 'success' };
    case 'Processing': return { label: 'قيد التجهيز', variant: 'warning' };
    case 'Shipped': return { label: 'تم الشحن', variant: 'neutral' };
    case 'Completed': return { label: 'مكتمل', variant: 'success' };
    case 'Cancelled': return { label: 'ملغي', variant: 'danger' };
    default: return { label: status, variant: 'neutral' };
  }
}

export function paymentStatusLabel(status: string): { label: string; variant: BadgeVariant } {
  switch (status) {
    case 'Paid': return { label: 'مدفوع', variant: 'success' };
    case 'Failed': return { label: 'فشل الدفع', variant: 'danger' };
    default: return { label: 'قيد الانتظار', variant: 'warning' };
  }
}

export function shipmentStatusLabel(status: string): { label: string; variant: BadgeVariant } {
  switch (status) {
    case 'Created': return { label: 'تم إنشاء الشحنة', variant: 'neutral' };
    case 'PickedUp': return { label: 'استلمتها شركة الشحن', variant: 'warning' };
    case 'InTransit': return { label: 'في الطريق', variant: 'warning' };
    case 'OutForDelivery': return { label: 'خرجت للتسليم', variant: 'warning' };
    case 'Delivered': return { label: 'تم التسليم', variant: 'success' };
    default: return { label: status, variant: 'neutral' };
  }
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'dark' | 'mint' | 'outline' | 'danger-soft' | 'danger-solid';
  fullWidth?: boolean;
}

export function Button({ variant = 'dark', fullWidth, className = '', ...rest }: ButtonProps) {
  return (
    <button
      {...rest}
      className={`st-btn st-btn-${variant} ${fullWidth ? 'st-btn-full' : ''} ${className}`.trim()}
    />
  );
}

export interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  ltr?: boolean;
}

export function Field({ label, error, ltr, className = '', id, ...rest }: FieldProps) {
  const inputId = id ?? label;
  return (
    <div className="st-field">
      <label className="st-label" htmlFor={inputId}>{label}</label>
      <input
        id={inputId}
        {...rest}
        dir={ltr ? 'ltr' : rest.dir}
        className={`st-input ${ltr ? 'ltr' : ''} ${className}`.trim()}
      />
      {error && <span className="st-field-error" role="alert">{error}</span>}
    </div>
  );
}

export function Card({ children, dark, className = '' }: { children: ReactNode; dark?: boolean; className?: string }) {
  return <section className={`${dark ? 'st-card-dark' : 'st-card'} ${className}`.trim()}>{children}</section>;
}

export function StatusBadge({ label, variant = 'neutral' }: { label: string; variant?: BadgeVariant }) {
  return <span className={`st-badge st-badge-${variant}`}>{label}</span>;
}

export function StatTile({ label, value, sub, accent }: { label: string; value: string; sub?: string; accent?: boolean }) {
  return (
    <div className="st-stat-tile">
      <div className="st-stat-label">{label}</div>
      <div className="st-stat-value" style={accent ? { color: 'var(--st-primary)' } : undefined}>{value}</div>
      {sub && <div className="st-stat-sub">{sub}</div>}
    </div>
  );
}

export function Stepper({ steps, activeIndex }: { steps: string[]; activeIndex: number }) {
  return (
    <div className="st-stepper">
      {steps.map((label, idx) => {
        const cls = idx < activeIndex ? 'st-step st-step-done' : idx === activeIndex ? 'st-step st-step-active' : 'st-step';
        return (
          <div key={label} className={cls}>
            <div>{idx + 1}. {label}</div>
          </div>
        );
      })}
    </div>
  );
}

export interface TimelineItem {
  title: string;
  detail: string;
  occurredAtUtc: string;
}

export function Timeline({ items }: { items: TimelineItem[] }) {
  return (
    <div className="st-timeline">
      {items.map((item, idx) => (
        <div key={`${item.title}-${idx}`} className="st-timeline-row">
          <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
            <span className="st-timeline-dot" />
            <div>
              <div style={{ fontWeight: 600 }}>{item.title}</div>
              <div style={{ fontSize: 13, color: 'var(--st-muted)' }}>{item.detail}</div>
            </div>
          </div>
          <div style={{ fontSize: 13, color: 'var(--st-muted)', whiteSpace: 'nowrap' }}>
            {formatDateAr(item.occurredAtUtc)}
          </div>
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <Card>
      <div style={{ textAlign: 'center', padding: '24px 8px', display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'center' }}>
        <h2>{title}</h2>
        <p style={{ color: 'var(--st-muted)', margin: 0 }}>{description}</p>
        {action && <div style={{ marginTop: 8 }}>{action}</div>}
      </div>
    </Card>
  );
}
