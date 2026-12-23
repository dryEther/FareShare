import React, { useId } from 'react';

interface FareShareLogoProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

/**
 * Bespoke FareShare emblem: a faceted jewel-cut prism medallion with two
 * interlocking split-ribbon wings (teal-emerald & coral-gold) meeting at a
 * luminous diamond balance point.
 */
export const FareShareLogo: React.FC<FareShareLogoProps> = ({
  size = 'sm',
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const dim =
    size === 'lg' ? 'w-11 h-11' : size === 'md' ? 'w-9 h-9' : 'w-8 h-8';

  return (
    <span
      className={`${dim} inline-flex items-center justify-center shrink-0 select-none ${className}`}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full drop-shadow-xs"
      >
        <defs>
          {/* Deep midnight teal obsidian base */}
          <linearGradient id={`${uid}-bg`} x1="4" y1="2" x2="44" y2="46" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0f2937" />
            <stop offset="52%" stopColor="#0d383d" />
            <stop offset="100%" stopColor="#1b1530" />
          </linearGradient>

          {/* Subtle metallic edge highlight */}
          <linearGradient id={`${uid}-rim`} x1="6" y1="4" x2="42" y2="44" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#5eead4" stopOpacity="0.65" />
            <stop offset="50%" stopColor="#ffffff" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#fb7185" stopOpacity="0.6" />
          </linearGradient>

          {/* Upper-left wing: Radiant Turquoise to Emerald */}
          <linearGradient id={`${uid}-wing-a`} x1="10" y1="10" x2="32" y2="28" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#5eead4" />
            <stop offset="55%" stopColor="#14b8a6" />
            <stop offset="100%" stopColor="#059669" />
          </linearGradient>

          {/* Upper-left specular facet */}
          <linearGradient id={`${uid}-wing-a-hi`} x1="10" y1="9" x2="26" y2="21" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ccfbf1" stopOpacity="0.92" />
            <stop offset="100%" stopColor="#2dd4bf" stopOpacity="0.1" />
          </linearGradient>

          {/* Lower-right wing: Sunset Coral to Warm Marigold */}
          <linearGradient id={`${uid}-wing-b`} x1="38" y1="38" x2="17" y2="21" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#fbbf24" />
            <stop offset="50%" stopColor="#fb7185" />
            <stop offset="100%" stopColor="#db2777" />
          </linearGradient>

          {/* Lower-right warm shimmer facet */}
          <linearGradient id={`${uid}-wing-b-hi`} x1="37" y1="36" x2="23" y2="26" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#fef3c7" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#fb7185" stopOpacity="0.08" />
          </linearGradient>

          {/* Center prism jewel */}
          <linearGradient id={`${uid}-gem`} x1="19" y1="18" x2="29" y2="30" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="100%" stopColor="#e0f2fe" />
          </linearGradient>

          {/* Soft ambient inner glow */}
          <radialGradient id={`${uid}-glow`} cx="50%" cy="46%" r="48%">
            <stop offset="0%" stopColor="#2dd4bf" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#0f2937" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Squircle medallion base */}
        <rect x="2" y="2" width="44" height="44" rx="13.5" fill={`url(#${uid}-bg)`} />
        <rect x="2" y="2" width="44" height="44" rx="13.5" fill={`url(#${uid}-glow)`} />
        <rect
          x="2.6"
          y="2.6"
          width="42.8"
          height="42.8"
          rx="12.9"
          stroke={`url(#${uid}-rim)`}
          strokeWidth="1.2"
        />

        {/* Delicate geometric compass ring behind prism */}
        <circle
          cx="24"
          cy="24"
          r="15.5"
          stroke="#ffffff"
          strokeOpacity="0.09"
          strokeWidth="1"
          strokeDasharray="3 3"
        />

        {/* Upper-left interlocking split ribbon wing */}
        <path
          d="M11.5 23.5C11.5 15.8 17.5 10.5 25.2 10.5H34.2L27.2 18.2H22.8C19.6 18.2 17.6 20.1 17.6 23.2V27.6L11.5 23.5Z"
          fill={`url(#${uid}-wing-a)`}
        />
        {/* Crisp upper facet highlight */}
        <path
          d="M12.2 22.8C12.5 16.3 18 11.4 25.1 11.4H32.2L28.7 15.2H23.2C18.2 15.2 15 18 14.5 22.8H12.2Z"
          fill={`url(#${uid}-wing-a-hi)`}
        />

        {/* Lower-right interlocking split ribbon wing */}
        <path
          d="M36.5 24.5C36.5 32.2 30.5 37.5 22.8 37.5H13.8L20.8 29.8H25.2C28.4 29.8 30.4 27.9 30.4 24.8V20.4L36.5 24.5Z"
          fill={`url(#${uid}-wing-b)`}
        />
        {/* Crisp lower facet highlight */}
        <path
          d="M35.8 25.2C35.5 31.7 30 36.6 22.9 36.6H15.8L19.3 32.8H24.8C29.8 32.8 33 30 33.5 25.2H35.8Z"
          fill={`url(#${uid}-wing-b-hi)`}
        />

        {/* Center faceted balance diamond */}
        <path
          d="M24 18.3L29.6 24L24 29.7L18.4 24L24 18.3Z"
          fill={`url(#${uid}-gem)`}
        />
        {/* Inner split diagonal prism line */}
        <path
          d="M21.4 26.6L26.6 21.4"
          stroke="#0d9488"
          strokeWidth="1.75"
          strokeLinecap="round"
        />
        <circle cx="21.8" cy="21.9" r="1.2" fill="#0f766e" />
        <circle cx="26.2" cy="26.1" r="1.2" fill="#e11d48" />
      </svg>
    </span>
  );
};
