import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type ButtonHTMLAttributes, type InputHTMLAttributes } from 'react';

export function formatEgp(piasters: number): string {
  const major = piasters / 100;
  return `${major.toLocaleString('en-US', { minimumFractionDigits: major % 1 === 0 ? 0 : 2, maximumFractionDigits: 2 })} ج.م`;
}

export function formatEgpValue(piasters: number): string {
  const major = piasters / 100;
  return major.toLocaleString('en-US', { minimumFractionDigits: major % 1 === 0 ? 0 : 2, maximumFractionDigits: 2 });
}

export function formatSignedEgp(piasters: number): string {
  const sign = piasters >= 0 ? '+' : '−';
  const abs = Math.abs(piasters) / 100;
  return `${sign}${abs.toFixed(2)}`;
}

export function formatDateAr(iso: string): string {
  try {
    return new Date(iso).toLocaleString('ar-EG', {
      day: '2-digit',
      month: '2-digit',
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
    case 'Shipped': return { label: 'قيد الشحن', variant: 'neutral' };
    case 'Completed': return { label: 'مكتمل', variant: 'success' };
    case 'Cancelled': return { label: 'ملغي', variant: 'danger' };
    default: return { label: status, variant: 'neutral' };
  }
}

export function paymentStatusLabel(status: string): { label: string; variant: BadgeVariant } {
  switch (status) {
    case 'Paid': return { label: 'مدفوع', variant: 'success' };
    case 'Failed': return { label: 'فشل الدفع', variant: 'danger' };
    default: return { label: 'في انتظار الدفع', variant: 'warning' };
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

export type ArtVariant = 'tee-green' | 'hoodie-navy' | 'tee-terra';

export function pickArtVariant(hint?: string | null): ArtVariant {
  const s = (hint ?? '').toLowerCase();
  if (s.includes('hoodie') || s.includes('هودي') || s.includes('hd') || s.includes('كحلي') || s.includes('backpack') || s.includes('شنطة')) {
    return 'hoodie-navy';
  }
  if (s.includes('kids') || s.includes('أطفال') || s.includes('kd') || s.includes('mug') || s.includes('مج')) {
    return 'tee-terra';
  }
  return 'tee-green';
}

export function ProductArtwork({
  imageUrl,
  alt,
  hint,
  height = 320,
  radius = 20
}: {
  imageUrl?: string | null;
  alt: string;
  hint?: string | null;
  height?: number;
  radius?: number;
}) {
  if (imageUrl) {
    return (
      <div style={{ height, borderRadius: radius, overflow: 'hidden', background: '#E3EEEA' }}>
        <img src={imageUrl} alt={alt} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
      </div>
    );
  }

  const variant = pickArtVariant(hint ?? alt);
  const bg = variant === 'hoodie-navy' ? '#E6E9F0' : variant === 'tee-terra' ? '#F3E9E2' : '#E3EEEA';
  const fill = variant === 'hoodie-navy' ? '#1D2B45' : variant === 'tee-terra' ? '#B4531F' : '#0B5D56';
  const svgSize = Math.round(height * 0.82);

  return (
    <div
      style={{
        height,
        borderRadius: radius,
        background: bg,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
      }}
    >
      <svg aria-hidden="true" width={svgSize} height={svgSize} style={{ maxWidth: '100%', height: 'auto' }} viewBox="0 0 100 104">
        <ellipse cx="50" cy="97" rx="30" ry="3" fill="#0A100F" opacity=".12" />
        <path
          d="M33 13 L42 11 Q50 19 58 11 L67 13 Q80 18 92 33 L80 46 L73 40 Q71 62 74 91 Q50 95 26 91 Q29 62 27 40 L20 46 L8 33 Q20 18 33 13 Z"
          fill={fill}
        />
        <path
          d="M42 11 Q50 19 58 11 M27 40 L31 27 M73 40 L69 27 M28 87 Q50 91 72 87"
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity=".22"
          strokeWidth=".8"
        />
        {variant === 'hoodie-navy' && (
          <>
            <path d="M38 17 Q50 -1 62 17 Q56 27 50 27 Q44 27 38 17 Z" fill="#141F33" />
            <path d="M36 62 L64 62 L69 78 L31 78 Z" fill="none" stroke="#FFFFFF" strokeOpacity=".18" />
          </>
        )}
      </svg>
    </div>
  );
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'dark' | 'mint' | 'white' | 'outline' | 'ghost-dark' | 'danger-soft' | 'danger-solid';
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
      <p className="st-stat-label">{label}</p>
      <strong className="st-stat-value" style={accent ? { color: 'var(--st-primary)' } : undefined}>{value}</strong>
      {sub && <p className="st-stat-sub">{sub}</p>}
    </div>
  );
}

export function Stepper({ steps, activeIndex }: { steps: string[]; activeIndex: number }) {
  return (
    <ol className="st-stepper">
      {steps.map((label, idx) => {
        const cls = idx < activeIndex ? 'st-step st-step-done' : idx === activeIndex ? 'st-step st-step-active' : 'st-step';
        return (
          <li key={label} className={cls}>
            {idx + 1}. {label}
          </li>
        );
      })}
    </ol>
  );
}

export interface TimelineItem {
  title: string;
  detail: string;
  occurredAtUtc: string;
}

export function Timeline({ items }: { items: TimelineItem[] }) {
  return (
    <ul className="st-timeline">
      {items.map((item, idx) => (
        <li key={`${item.title}-${idx}`} className="st-timeline-row">
          <span aria-hidden="true" className="st-timeline-dot" />
          <div style={{ flex: 1 }}>
            <strong>{item.title}</strong>
            <p style={{ color: 'var(--st-muted)', fontSize: 14 }}>{item.detail}</p>
          </div>
          <span style={{ color: 'var(--st-muted)', fontSize: 13, whiteSpace: 'nowrap' }}>
            {formatDateAr(item.occurredAtUtc)}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function PageHeader({
  icon,
  title,
  subtitle,
  actions
}: {
  icon: ReactNode;
  title: ReactNode;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <span
          aria-hidden="true"
          style={{
            width: 44,
            height: 44,
            borderRadius: 14,
            background: '#0A100F',
            color: '#57E3B5',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            flex: 'none'
          }}
        >
          {icon}
        </span>
        <div>
          <h1 style={{ fontSize: 32, fontWeight: 500, lineHeight: 1.25 }}>{title}</h1>
          {subtitle && <p style={{ color: '#5B6964', fontSize: 15, marginTop: 2 }}>{subtitle}</p>}
        </div>
      </div>
      {actions && <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>{actions}</div>}
    </header>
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
      <div style={{ textAlign: 'center', padding: '24px 8px', display: 'flex', flexDirection: 'column', gap: 14, alignItems: 'center' }}>
        <h2 style={{ fontSize: 22 }}>{title}</h2>
        <p style={{ color: 'var(--st-muted)' }}>{description}</p>
        {action && <div style={{ marginTop: 6 }}>{action}</div>}
      </div>
    </Card>
  );
}

export interface SelectOption {
  value: string;
  label: string;
}

export interface CustomSelectProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  options: ReadonlyArray<SelectOption | string>;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  ariaLabel?: string;
  pill?: boolean;
  style?: CSSProperties;
  triggerStyle?: CSSProperties;
  className?: string;
}

export function CustomSelect({
  id,
  value,
  onChange,
  options,
  placeholder,
  disabled = false,
  required = false,
  ariaLabel,
  pill = false,
  style,
  triggerStyle,
  className
}: CustomSelectProps) {
  const normalized: SelectOption[] = options.map((opt) =>
    typeof opt === 'string' ? { value: opt, label: opt } : opt
  );
  const selected = normalized.find((o) => o.value === value);

  const [open, setOpen] = useState(false);
  const [openUp, setOpenUp] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const toggleOpen = () => {
    if (disabled) return;
    if (!open && triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      setOpenUp(spaceBelow < 240 && rect.top > spaceBelow);
      const currentIdx = normalized.findIndex((o) => o.value === value);
      setHighlightedIndex(currentIdx >= 0 ? currentIdx : 0);
    }
    setOpen((prev) => !prev);
  };

  const handleSelect = (optValue: string) => {
    onChange(optValue);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleTriggerKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) {
        toggleOpen();
        return;
      }
      setHighlightedIndex((prev) => {
        if (normalized.length === 0) return -1;
        const delta = e.key === 'ArrowDown' ? 1 : -1;
        return (prev + delta + normalized.length) % normalized.length;
      });
    } else if ((e.key === 'Enter' || e.key === ' ') && open) {
      e.preventDefault();
      const target = normalized[highlightedIndex];
      if (target) handleSelect(target.value);
    }
  };

  return (
    <div ref={rootRef} className={`st-cselect${className ? ` ${className}` : ''}`} style={style}>
      {required && (
        <input
          tabIndex={-1}
          aria-hidden="true"
          required
          value={value}
          onChange={() => {}}
          style={{
            position: 'absolute',
            inset: 0,
            opacity: 0,
            pointerEvents: 'none',
            width: '100%',
            height: '100%'
          }}
        />
      )}
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={toggleOpen}
        onKeyDown={handleTriggerKeyDown}
        className={`st-cselect-trigger${pill ? ' is-pill' : ''}${open ? ' is-open' : ''}`}
        style={triggerStyle}
      >
        <span className={`st-cselect-value${!selected ? ' is-placeholder' : ''}`}>
          {selected ? selected.label : placeholder ?? 'اختر'}
        </span>
        <svg
          className="st-cselect-chevron"
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {open && (
        <div role="listbox" className={`st-cselect-menu${openUp ? ' is-up' : ''}`}>
          {normalized.map((opt, idx) => {
            const isSelected = opt.value === value;
            const isHighlighted = idx === highlightedIndex;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                onMouseEnter={() => setHighlightedIndex(idx)}
                onClick={() => handleSelect(opt.value)}
                className={`st-cselect-option${isSelected ? ' is-selected' : ''}${isHighlighted ? ' is-highlighted' : ''}`}
              >
                <span>{opt.label}</span>
                {isSelected && (
                  <svg
                    className="st-cselect-check"
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
