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
          <stop offset="0%" stopColor="#161a26" />
          <stop offset="100%" stopColor="#06070b" />
        </linearGradient>
        <linearGradient id="fluxLogoWash" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f5b700" stopOpacity="0.2" />
          <stop offset="75%" stopColor="#f5b700" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="fluxLogoRim" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f5b700" stopOpacity="0.6" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0.12" />
        </linearGradient>
        <linearGradient id="fluxLogoBolt" x1="0.2" y1="0.2" x2="0.8" y2="0.8">
          <stop offset="0%" stopColor="#ffe066" />
          <stop offset="100%" stopColor="#f5a600" />
        </linearGradient>
        <linearGradient id="fluxLogoWing" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fffbeb" />
          <stop offset="100%" stopColor="#fde047" />
        </linearGradient>
      </defs>
      <rect x="0.75" y="0.75" width="62.5" height="62.5" rx="14.5" fill="url(#fluxLogoBg)" />
      <rect x="0.75" y="0.75" width="62.5" height="62.5" rx="14.5" fill="url(#fluxLogoWash)" />
      <rect
        x="0.75"
        y="0.75"
        width="62.5"
        height="62.5"
        rx="14.5"
        fill="none"
        stroke="url(#fluxLogoRim)"
        strokeWidth="1.5"
      />
      <g transform="translate(32 32.5) scale(0.62) translate(-50 -50)">
        <path d="M35 20h45l-7 14H45.5l-3 12H66l-7 14H39l-5 20H20z" fill="url(#fluxLogoBolt)" />
        <path d="M71 46h9l-7 14h-9z" fill="url(#fluxLogoWing)" />
      </g>
    </svg>
  );
}
