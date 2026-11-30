import React, { useEffect, useState } from 'react';
import { Leaf } from 'lucide-react';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export const SafeImage: React.FC<SafeImageProps> = ({
  src,
  alt,
  className = '',
  fallbackLabel,
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const isCompactAvatar =
    className.includes('rounded-full') ||
    /\bw-(?:8|10|12|14|16)\b/.test(className);

  if (failed || !src) {
    if (isCompactAvatar) {
      const label = (fallbackLabel || alt || 'ST').trim();
      const initials = label
        .split(/\s+/)
        .map((part) => part[0])
        .join('')
        .slice(0, 2)
        .toUpperCase();
      return (
        <div
          className={`flex items-center justify-center bg-gradient-to-br from-primary-container via-surface-tint to-primary text-primary-fixed font-semibold text-xs overflow-hidden select-none ${className}`}
          role="img"
          aria-label={alt}
        >
          <span>{initials || 'ST'}</span>
        </div>
      );
    }

    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-primary-container via-surface-tint to-primary text-primary-fixed p-4 text-center overflow-hidden ${className}`}
        role="img"
        aria-label={alt}
      >
        <Leaf className="w-8 h-8 mb-2 opacity-80 shrink-0" />
        <span className="font-headline-sm text-sm font-semibold line-clamp-2 max-w-[180px]">
          {fallbackLabel || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`overflow-hidden ${className}`}
    />
  );
};
