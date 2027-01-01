interface AivantaLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  className?: string;
}

export function AivantaLogo({
  size = 'md',
  showWordmark = true,
  className = '',
}: AivantaLogoProps) {
  const iconDimensions =
    size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-14 w-14' : 'h-9 w-9';
  const textClass =
    size === 'sm'
      ? 'text-[17px] tracking-[-0.02em]'
      : size === 'lg'
        ? 'text-2xl tracking-[-0.025em]'
        : 'text-[19px] tracking-[-0.02em]';

  return (
    <span className={`inline-flex items-center gap-2.5 select-none whitespace-nowrap shrink-0 ${className}`}>
      <svg
        className={`${iconDimensions} shrink-0`}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="aivanta-bg" x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#38bdf8" />
            <stop offset="55%" stopColor="#0ea5e9" />
            <stop offset="100%" stopColor="#0284c7" />
          </linearGradient>
          <linearGradient id="aivanta-wing" x1="20" y1="46" x2="46" y2="20" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#e0f2fe" />
            <stop offset="100%" stopColor="#ffffff" />
          </linearGradient>
        </defs>
        <rect width="64" height="64" rx="18" fill="url(#aivanta-bg)" />
        {/* Stylized soaring A mark with clean horizon arc */}
        <path
          d="M32 13L15.5 49h7.8l3.7-8.6h10l3.7 8.6h7.8L32 13zm-2.1 21.1L32 28.4l2.1 5.7h-4.2z"
          fill="url(#aivanta-wing)"
        />
        <path
          d="M21.5 39.2c6.2-3.4 14.8-3.4 21 0"
          stroke="#0284c7"
          strokeOpacity="0.22"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </svg>
      {showWordmark && (
        <span className={`font-bold text-slate-900 ${textClass}`}>
          AIVANTA
        </span>
      )}
    </span>
  );
}
