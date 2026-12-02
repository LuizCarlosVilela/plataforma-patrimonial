export function OriginLogo({ size = 32, subtitle }: { size?: number; subtitle?: string }) {
  return (
    <span className="inline-flex items-center gap-3">
      <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
        <circle cx="20" cy="20" r="18" fill="none" stroke="#b08a3e" strokeWidth="2" />
        <circle cx="20" cy="20" r="12" fill="none" stroke="#cfc6b4" strokeWidth="1.5" opacity="0.5" />
        <circle cx="20" cy="20" r="5" fill="#b08a3e" />
      </svg>
      <span>
        <span className="block text-base font-semibold tracking-widest text-slate-100">ORIGIN</span>
        {subtitle && (
          <span className="block text-[10px] uppercase tracking-[0.2em] text-slate-400">{subtitle}</span>
        )}
      </span>
    </span>
  );
}
