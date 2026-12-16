import React, { useState } from 'react';

interface ResilientImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle: string;
  fallbackSubtitle?: string;
}

export function ResilientImage({
  src,
  alt,
  className = '',
  fallbackTitle,
  fallbackSubtitle,
}: ResilientImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#25272A] via-[#34373C] to-[#1B1D20] text-white ${className}`}
      >
        <span className="text-xs font-semibold uppercase tracking-wider text-[#F5B316]">
          GCB Bank PLC
        </span>
        <span className="mt-1 font-display text-base font-bold">{fallbackTitle}</span>
        {fallbackSubtitle && (
          <span className="mt-1 text-xs text-neutral-300">{fallbackSubtitle}</span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
