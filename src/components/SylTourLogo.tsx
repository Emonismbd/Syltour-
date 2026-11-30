import React from 'react';

interface SylTourLogoProps {
  variant?: 'dark' | 'light';
  size?: number;
  className?: string;
}

/**
 * Minimalist, professional botanical leaf emblem for SylTour.
 */
export const SylTourLogo: React.FC<SylTourLogoProps> = ({
  variant = 'dark',
  size = 34,
  className = '',
}) => {
  const isLight = variant === 'light';
  const leafFill = isLight ? '#f4fbf6' : '#0a3427';
  const veinStroke = isLight ? '#0a3427' : '#f4fbf6';
  const accentFill = isLight ? '#c1ecd9' : '#244b3d';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="SylTour Leaf Logo"
      className={`shrink-0 ${className}`}
    >
      {/* Graceful secondary lower-right stipule leaf for subtle depth */}
      <path
        d="M17.5 31.5C24.5 31.5 31.5 27 33.5 19.5C27.5 20.5 21 24.5 17.5 31.5Z"
        fill={accentFill}
        opacity="0.32"
      />

      {/* Primary sculptural botanical leaf */}
      <path
        d="M9.5 31.5C7.2 21.5 12.8 9.8 31.5 6.5C32.2 22.8 22.8 32.5 9.5 31.5Z"
        fill={leafFill}
      />

      {/* Crisp negative-space central stem & midrib */}
      <path
        d="M7 34C12.8 27.6 19.2 19.8 26.8 11.8"
        stroke={veinStroke}
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <path
        d="M7 34L10.2 30.6"
        stroke={leafFill}
        strokeWidth="2.1"
        strokeLinecap="round"
      />

      {/* Minimalist paired leaf veins */}
      <path
        d="M15.8 24.2C14.8 20.6 15.2 17.6 16.5 15.2"
        stroke={veinStroke}
        strokeWidth="1.45"
        strokeLinecap="round"
      />
      <path
        d="M15.8 24.2C19.2 24.4 22.2 23.6 24.5 22.1"
        stroke={veinStroke}
        strokeWidth="1.45"
        strokeLinecap="round"
      />
      <path
        d="M21.1 18.2C20.4 15.5 20.8 13.3 21.8 11.5"
        stroke={veinStroke}
        strokeWidth="1.35"
        strokeLinecap="round"
      />
    </svg>
  );
};
