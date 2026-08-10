import { useEffect, useRef, useState, useId } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './Icons.jsx';
import { initials, scoreColor } from '../lib/format.js';

// ---------------------------------------------------------------------------
// Layout primitives
// ---------------------------------------------------------------------------

export function Card({ className = '', hover = false, as: Tag = 'div', ...rest }) {
  return <Tag className={`card ${hover ? 'card-hover' : ''} ${className}`} {...rest} />;
}

export function PageHeader({ title, subtitle, children, icon }) {
  return (
    <header className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <div className="flex items-center gap-2.5">
          {icon && (
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand/12 text-brand ring-1 ring-brand/25">
              <Icon name={icon} className="h-[18px] w-[18px]" />
            </span>
          )}
          <h1 className="truncate text-2xl font-bold tracking-tight sm:text-[1.7rem]">{title}</h1>
        </div>
        {subtitle && <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted">{subtitle}</p>}
      </div>
      {children && <div className="flex shrink-0 flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}

export function Section({ title, subtitle, action, children, className = '' }) {
  return (
    <section className={className}>
      {(title || action) && (
        <div className="mb-3.5 flex items-end justify-between gap-3">
          <div>
            {title && <h2 className="text-base font-semibold tracking-tight">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Form controls
// ---------------------------------------------------------------------------

export function Field({ label, hint, error, children, className = '' }) {
  return (
    <label className={`block ${className}`}>
      {label && <span className="label">{label}</span>}
      {children}
      {error
        ? <span className="mt-1.5 block text-xs text-danger">{error}</span>
        : hint && <span className="mt-1.5 block text-xs text-faint">{hint}</span>}
    </label>
  );
}

export function Input(props) {
  return <input className="input" {...props} />;
}

export function Textarea({ rows = 4, ...props }) {
  return <textarea rows={rows} className="input resize-y leading-relaxed" {...props} />;
}

export function Select({ options = [], placeholder, children, ...props }) {
  return (
    <select className="input" {...props}>
      {placeholder && <option value="">{placeholder}</option>}
      {options.map((option) => (
        <option key={option.value} value={option.value}>{option.label}</option>
      ))}
      {children}
    </select>
  );
}

/** Range input with a gradient track that fills to the current value. */
export function Slider({ value, onChange, min = 0, max = 10, step = 1, label, accent }) {
  const percent = ((value - min) / (max - min)) * 100;
  const color = accent || scoreColor(value);
  return (
    <div className="flex items-center gap-3">
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        aria-label={label}
        className="h-1.5 w-full cursor-pointer appearance-none rounded-full outline-none
          [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:appearance-none
          [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-white
          [&::-webkit-slider-thumb]:shadow-[0_1px_6px_rgba(0,0,0,.45)] [&::-webkit-slider-thumb]:ring-2
          [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:rounded-full
          [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-white"
        style={{
          background: `linear-gradient(90deg, ${color} ${percent}%, rgb(var(--line) / 0.14) ${percent}%)`,
          '--tw-ring-color': color
        }}
      />
      <span className="w-9 shrink-0 text-right font-mono text-sm font-semibold" style={{ color }}>
        {value}
      </span>
    </div>
  );
}

export function Toggle({ checked, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors duration-200 ${
        checked ? 'bg-brand' : 'bg-[rgb(var(--line)/0.18)]'
      }`}
    >
      <span
        className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform duration-200 ${
          checked ? 'translate-x-[1.4rem]' : 'translate-x-0.5'
        }`}
      />
    </button>
  );
}

// ---------------------------------------------------------------------------
// Display
// ---------------------------------------------------------------------------

export function Badge({ tone = 'badge-neutral', children, className = '', title }) {
  return <span className={`badge ${tone} ${className}`} title={title}>{children}</span>;
}

export function Avatar({ name = '', color = '#6366f1', size = 40, className = '' }) {
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-xl font-bold text-white ${className}`}
      style={{
        width: size,
        height: size,
        fontSize: size * 0.36,
        background: `linear-gradient(135deg, ${color}, ${color}99)`,
        boxShadow: `0 6px 20px -8px ${color}`
      }}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  );
}

/** Circular 0-10 or 0-100 gauge used for skill and readiness scores. */
export function ScoreRing({ value, max = 10, size = 92, stroke = 8, label, sublabel, color }) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const pct = Math.max(0, Math.min(1, value / max));
  const ringColor = color || scoreColor(max === 100 ? value / 10 : value);
  const gradientId = useId();

  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={ringColor} />
            <stop offset="100%" stopColor={ringColor} stopOpacity="0.55" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none"
          stroke="rgb(var(--line) / 0.1)" strokeWidth={stroke} />
        <circle
          cx={size / 2} cy={size / 2} r={radius} fill="none"
          stroke={`url(#${gradientId})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - pct)}
          style={{ transition: 'stroke-dashoffset .9s cubic-bezier(.16,1,.3,1)' }}
        />
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center leading-none">
        <span className="font-bold tabular-nums" style={{ fontSize: size * 0.28, color: ringColor }}>
          {label ?? value}
        </span>
        {sublabel && <span className="mt-1 text-[10px] font-medium uppercase tracking-wider text-faint">{sublabel}</span>}
      </div>
    </div>
  );
}

/** Horizontal skill bar - the primary way scores are read across the app. */
export function SkillMeter({ name, score, max = 10, accent, confidence, compact = false, onClick }) {
  const color = accent || scoreColor(score);
  const percent = Math.max(2, (score / max) * 100);

  return (
    <div
      className={`group ${onClick ? 'cursor-pointer' : ''}`}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (e) => e.key === 'Enter' && onClick() : undefined}
    >
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <span className={`truncate font-medium ${compact ? 'text-xs' : 'text-sm'}`}>{name}</span>
        <span className="flex shrink-0 items-center gap-1.5">
          {confidence === 'low' && !compact && (
            <span className="text-[10px] font-medium uppercase tracking-wide text-danger">unverified</span>
          )}
          <span className={`font-mono font-bold tabular-nums ${compact ? 'text-xs' : 'text-sm'}`} style={{ color }}>
            {score.toFixed(1)}
            <span className="text-faint">/{max}</span>
          </span>
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[rgb(var(--line)/0.1)]">
        <div
          className="h-full rounded-full transition-[width] duration-700 ease-out"
          style={{
            width: `${percent}%`,
            background: `linear-gradient(90deg, ${color}bb, ${color})`,
            boxShadow: `0 0 12px -2px ${color}`
          }}
        />
      </div>
    </div>
  );
}

export function Stat({ label, value, sublabel, icon, accent = 'rgb(var(--brand))', className = '' }) {
  return (
    <Card className={`p-4 ${className}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-faint">{label}</p>
          <p className="mt-1.5 text-2xl font-bold tabular-nums tracking-tight">{value}</p>
          {sublabel && <p className="mt-0.5 truncate text-xs text-muted">{sublabel}</p>}
        </div>
        {icon && (
          <span
            className="grid h-9 w-9 shrink-0 place-items-center rounded-xl"
            style={{ background: `color-mix(in srgb, ${accent} 14%, transparent)`, color: accent }}
          >
            <Icon name={icon} className="h-[18px] w-[18px]" />
          </span>
        )}
      </div>
    </Card>
  );
}

export function EmptyState({ icon = 'spark', title, body, action }) {
  return (
    <Card className="grid place-items-center px-6 py-14 text-center">
      <span className="grid h-14 w-14 place-items-center rounded-2xl bg-brand/10 text-brand ring-1 ring-brand/20">
        <Icon name={icon} className="h-6 w-6" />
      </span>
      <h3 className="mt-4 text-base font-semibold">{title}</h3>
      {body && <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-muted">{body}</p>}
      {action && <div className="mt-5">{action}</div>}
    </Card>
  );
}

export function Spinner({ className = 'h-5 w-5' }) {
  return (
    <svg className={`animate-spin ${className}`} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2.5" opacity="0.2" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

export function LoadingBlock({ label = 'Loading' }) {
  return (
    <div className="grid place-items-center py-20 text-muted">
      <Spinner className="h-7 w-7 text-brand" />
      <p className="mt-3 text-sm">{label}…</p>
    </div>
  );
}

export function SkeletonCard({ lines = 3 }) {
  return (
    <Card className="space-y-3 p-5">
      <div className="skeleton h-4 w-1/3" />
      {Array.from({ length: lines }).map((_, index) => (
        <div key={index} className="skeleton h-3" style={{ width: `${90 - index * 12}%` }} />
      ))}
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Overlays & navigation
// ---------------------------------------------------------------------------

export function Modal({ open, onClose, title, subtitle, children, footer, size = 'md' }) {
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => event.key === 'Escape' && onClose?.();
    document.addEventListener('keydown', onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    ref.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  const widths = { sm: 'max-w-md', md: 'max-w-xl', lg: 'max-w-3xl', xl: 'max-w-5xl' };

  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-start justify-center overflow-y-auto p-4 sm:p-6">
      <div
        className="fixed inset-0 animate-fade-in bg-black/55 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`card animate-pop-in relative my-auto w-full ${widths[size]} outline-none`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[rgb(var(--line)/0.1)] px-6 py-5">
          <div className="min-w-0">
            <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
            {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="-mr-1.5 -mt-1 rounded-lg p-1.5 text-faint transition-colors hover:bg-[rgb(var(--line)/0.08)] hover:text-ink"
            aria-label="Close dialog"
          >
            <Icon name="x" className="h-5 w-5" />
          </button>
        </div>
        <div className="max-h-[70vh] overflow-y-auto px-6 py-5">{children}</div>
        {footer && (
          <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[rgb(var(--line)/0.1)] px-6 py-4">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}

export function Tabs({ tabs, value, onChange, className = '' }) {
  return (
    <div className={`no-scrollbar flex gap-1 overflow-x-auto rounded-xl border border-[rgb(var(--line)/0.1)] bg-[rgb(var(--line)/0.04)] p-1 ${className}`}>
      {tabs.map((tab) => (
        <button
          key={tab.value}
          onClick={() => onChange(tab.value)}
          className={`flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-all duration-200 ${
            value === tab.value
              ? 'bg-[rgb(var(--surface))] text-ink shadow-sm ring-1 ring-[rgb(var(--line)/0.1)]'
              : 'text-muted hover:text-ink'
          }`}
        >
          {tab.icon && <Icon name={tab.icon} className="h-4 w-4" />}
          {tab.label}
          {tab.count !== undefined && (
            <span className="rounded-full bg-[rgb(var(--line)/0.1)] px-1.5 text-[10px] font-semibold tabular-nums">
              {tab.count}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

/** Confirmation dialog for destructive actions. */
export function ConfirmDialog({ open, onClose, onConfirm, title, body, confirmLabel = 'Delete', danger = true }) {
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setBusy(true);
    try {
      await onConfirm();
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <button className="btn-ghost" onClick={onClose} disabled={busy}>Cancel</button>
          <button className={danger ? 'btn-danger' : 'btn-primary'} onClick={run} disabled={busy}>
            {busy ? <Spinner className="h-4 w-4" /> : null}
            {confirmLabel}
          </button>
        </>
      }
    >
      <p className="text-sm leading-relaxed text-muted">{body}</p>
    </Modal>
  );
}
