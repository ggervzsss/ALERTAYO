/** ALERTAYO mark: a typhoon symbol inside a signal ring, on ALERTAYO blue. */
export function LogoMark({ className = "size-9", title }: { className?: string; title?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} role={title ? "img" : undefined} aria-hidden={title ? undefined : true} focusable="false">
      {title ? <title>{title}</title> : null}
      <rect width="64" height="64" rx="15" fill="#1747c5" />
      <g transform="translate(0 -4)">
      <path d="M32 26.5 C32 16 41 11 50 13.5" fill="none" stroke="#fcd116" strokeWidth="6" strokeLinecap="round" />
      <path d="M32 45.5 C32 56 23 61 14 58.5" fill="none" stroke="#f97316" strokeWidth="6" strokeLinecap="round" />
      <circle cx="32" cy="36" r="9.5" fill="none" stroke="#ffffff" strokeWidth="5.5" />
      <circle cx="32" cy="36" r="3.6" fill="#dc2626" />
      </g>
    </svg>
  );
}

export function Wordmark({ className, light = false }: { className?: string; light?: boolean }) {
  return (
    <span className={className}>
      <span className={light ? "block text-base font-extrabold tracking-wide text-white" : "block text-base font-extrabold tracking-wide text-navy"}>
        ALERT<span className={light ? "text-yellow-300" : "text-orange-600"}>AYO</span>
      </span>
    </span>
  );
}
