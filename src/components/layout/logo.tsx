export function LogoMark({ className = "size-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden focusable="false">
      <rect width="64" height="64" rx="14" fill="#1747c5" />
      <path d="M32 11 L54 50 H10 Z" fill="#fcd116" stroke="#0b1f3a" strokeWidth="3" strokeLinejoin="round" />
      <rect x="29.5" y="24" width="5" height="14" rx="2.5" fill="#b91c1c" />
      <circle cx="32" cy="43.5" r="3" fill="#b91c1c" />
    </svg>
  );
}
