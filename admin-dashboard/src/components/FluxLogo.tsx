interface FluxLogoProps {
  size?: number;
  className?: string;
}

export default function FluxLogo({ size = 40, className = '' }: FluxLogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      role="img"
      aria-label="Flux"
      className={className}
    >
      <defs>
        <linearGradient id="fluxLogoBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#161922" />
          <stop offset="100%" stopColor="#0a0b10" />
        </linearGradient>
      </defs>
      <rect
        x="0.75"
        y="0.75"
        width="62.5"
        height="62.5"
        rx="14.5"
        fill="url(#fluxLogoBg)"
        stroke="rgba(255,255,255,0.18)"
        strokeWidth="1.25"
      />
      <g transform="translate(32 32.3) scale(0.60) translate(-50 -50)">
        <path d="M35 20h45l-7 14H45.5l-3 12H66l-7 14H39l-5 20H20z" fill="#f8fafc" />
        <path d="M71 46h9l-7 14h-9z" fill="#94a3b8" />
      </g>
    </svg>
  );
}
