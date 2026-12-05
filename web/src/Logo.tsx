/**
 * The Tidewatch mark: a scope with the tide running through it, and one flare pixel on the crest
 * (Syra's pixel motif). Uses currentColor so it follows the text colour.
 */
export function Mark({ size = 32, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" className={className} aria-hidden="true">
      <defs>
        <clipPath id="tw-scope">
          <circle cx="16" cy="16" r="12.25" />
        </clipPath>
      </defs>
      <circle cx="16" cy="16" r="13" fill="none" stroke="currentColor" strokeWidth="2" />
      <g clipPath="url(#tw-scope)" fill="none" strokeLinecap="round" strokeWidth="2.2">
        <path d="M1 15.5c3.4-4.2 6.8-4.2 10.2 0s6.8 4.2 10.2 0 6.8-4.2 10.2 0" stroke="currentColor" />
        <path d="M1 21.5c3.4-4.2 6.8-4.2 10.2 0s6.8 4.2 10.2 0 6.8-4.2 10.2 0" stroke="currentColor" opacity="0.45" />
      </g>
      <rect x="19.6" y="8.6" width="3.8" height="3.8" fill="var(--color-accent)" />
    </svg>
  );
}

/** Mark plus wordmark, with the Syra credit under it. */
export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <Mark size={compact ? 30 : 34} className="text-ink" />
      <span className="leading-tight">
        <span className="block text-[17px] font-medium tracking-tight">tidewatch</span>
        <span className="note block !text-[11px]">/* by syra */</span>
      </span>
    </span>
  );
}
