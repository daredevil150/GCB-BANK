import React from 'react';

export function GcbLogo({
  variant = 'light',
  showSubtitle = false,
  className = '',
}: {
  variant?: 'light' | 'dark';
  showSubtitle?: boolean;
  className?: string;
}) {
  const textColor = variant === 'dark' ? 'text-white' : 'text-[#222222]';
  const eagleColor = variant === 'dark' ? '#F5B316' : '#E5A50A';
  const subColor = variant === 'dark' ? 'text-neutral-300' : 'text-neutral-600';

  return (
    <span className={`inline-flex items-center gap-2.5 shrink-0 ${className}`}>
      <svg
        width="38"
        height="34"
        viewBox="0 0 48 42"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <path
          d="M27.6 5.2C24.1 6.7 21.8 10.1 20.6 14.3C17.2 10.6 13.7 5.7 13.8 1.5C10.8 4.2 9.4 9.2 10.9 14.4C7.9 11.7 5.7 8.4 4.8 4.8C3.2 8.9 4.1 14.5 7.9 18.7C5.4 17.8 3.1 16.3 1.4 14.2C1.7 19.6 5.4 24.4 11.4 26.2C9.1 27.6 6.8 29.2 5.3 31.3C9.6 30.8 14.4 28.9 18.1 25.9C21.1 23.5 23.7 20.2 26.3 16.5C28.8 12.9 32.3 10.2 37.5 9.2C39.6 8.8 41.9 9.2 43.4 10.2C42.1 7.2 39.2 5.1 35.6 4.7C33.2 4.4 30.1 4.1 27.6 5.2Z"
          fill={eagleColor}
        />
        <path
          d="M12.4 29.8C15.9 28.3 20.2 26.9 23.4 27.6C21.5 29.7 18.6 31.8 15.1 32.9C13.9 33.3 12.2 31.9 12.4 29.8Z"
          fill={eagleColor}
        />
      </svg>
      <span className="flex flex-col leading-none">
        <span className={`font-display text-[22px] font-extrabold tracking-tight ${textColor}`}>
          GCB
        </span>
        {showSubtitle && (
          <span className={`text-[10px] font-medium tracking-wide mt-0.5 ${subColor}`}>
            your bank for life
          </span>
        )}
      </span>
    </span>
  );
}

export function GooglePlayBadge({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-3 ${className}`}>
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true" className="shrink-0">
        <path d="M3.6 2.3C3.2 2.7 3 3.3 3 4.1V19.9C3 20.7 3.2 21.3 3.6 21.7L3.7 21.8L12.7 12.8V12.6V12.4L3.7 3.4L3.6 2.3Z" fill="#4285F4" />
        <path d="M15.7 15.8L12.7 12.8V12.6V12.4L15.7 9.4L15.8 9.5L19.4 11.5C20.4 12.1 20.4 13 19.4 13.6L15.8 15.7L15.7 15.8Z" fill="#FBBC05" />
        <path d="M15.8 15.7L12.7 12.6L3.6 21.7C3.9 22 4.5 22.1 5.2 21.7L15.8 15.7Z" fill="#EA4335" />
        <path d="M15.8 9.5L5.2 3.5C4.5 3.1 3.9 3.2 3.6 3.5L12.7 12.6L15.8 9.5Z" fill="#34A853" />
      </svg>
      <span className="flex flex-col text-left leading-tight">
        <span className="text-[10px] font-medium opacity-80">GET IT ON</span>
        <span className="text-sm font-bold tracking-tight">Google Play</span>
      </span>
    </span>
  );
}

export function AppStoreBadge({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-3 ${className}`}>
      <svg width="22" height="24" viewBox="0 0 24 28" fill="currentColor" aria-hidden="true" className="shrink-0">
        <path d="M19.67 14.83c-.03-3.13 2.56-4.64 2.68-4.71-1.46-2.14-3.74-2.43-4.54-2.46-1.91-.2-3.77 1.14-4.74 1.14-.99 0-2.48-1.12-4.1-1.09-2.09.03-4.04 1.24-5.11 3.12-2.21 3.83-.56 9.47 1.56 12.57 1.06 1.52 2.3 3.22 3.93 3.16 1.59-.06 2.19-1.02 4.11-1.02 1.9 0 2.46 1.02 4.12.98 1.71-.03 2.78-1.53 3.81-3.06 1.22-1.76 1.71-3.49 1.73-3.58-.04-.02-3.32-1.27-3.45-5.05zM16.56 5.64c.86-1.06 1.45-2.51 1.29-3.98-1.25.05-2.79.84-3.68 1.88-.79.92-1.5 2.41-1.32 3.83 1.4.11 2.84-.68 3.71-1.73z" />
      </svg>
      <span className="flex flex-col text-left leading-tight">
        <span className="text-[10px] font-medium opacity-80">Download on the</span>
        <span className="text-sm font-bold tracking-tight">App Store</span>
      </span>
    </span>
  );
}

export function QrCodeGraphic({ valueLabel }: { valueLabel: string }) {
  // Deterministic crisp SVG QR-style matrix graphic for visual scan preview
  const cells = [
    1,1,1,1,1,1,1,0,1,0,1,1,0,1,1,1,1,1,1,1,1,
    1,0,0,0,0,0,1,0,0,1,1,0,1,0,1,0,0,0,0,0,1,
    1,0,1,1,1,0,1,0,1,0,0,1,0,0,1,0,1,1,1,0,1,
    1,0,1,1,1,0,1,0,1,1,0,1,1,0,1,0,1,1,1,0,1,
    1,0,1,1,1,0,1,0,0,0,1,0,1,0,1,0,1,1,1,0,1,
    1,0,0,0,0,0,1,0,1,0,1,1,0,0,1,0,0,0,0,0,1,
    1,1,1,1,1,1,1,0,1,0,1,0,1,0,1,1,1,1,1,1,1,
    0,0,0,0,0,0,0,0,1,1,0,1,0,0,0,0,0,0,0,0,0,
    1,0,1,1,0,1,1,1,0,1,1,0,1,1,1,0,1,0,1,1,0,
    0,1,0,0,1,0,0,1,1,0,0,1,0,1,0,1,0,1,0,0,1,
    1,1,0,1,1,1,1,0,1,1,1,0,1,0,1,1,0,1,1,0,1,
    0,0,1,0,0,1,0,1,0,0,1,1,0,1,0,0,1,0,1,1,0,
    1,0,1,1,1,0,1,1,1,0,0,1,1,0,1,1,1,0,0,1,1,
    0,0,0,0,0,0,0,0,1,0,1,0,1,1,0,0,1,0,1,0,0,
    1,1,1,1,1,1,1,0,0,1,1,0,0,1,1,0,1,1,0,1,1,
    1,0,0,0,0,0,1,0,1,0,0,1,1,0,0,1,0,0,1,0,0,
    1,0,1,1,1,0,1,0,1,1,1,0,1,1,1,0,1,1,1,0,1,
    1,0,1,1,1,0,1,0,0,1,0,1,0,0,1,0,1,0,0,1,0,
    1,0,1,1,1,0,1,0,1,0,1,1,1,0,0,1,1,1,0,1,1,
    1,0,0,0,0,0,1,0,1,1,0,0,1,1,0,0,0,1,1,0,0,
    1,1,1,1,1,1,1,0,0,1,1,1,0,1,1,1,0,0,1,1,1,
  ];
  const size = 21;

  return (
    <div className="inline-flex flex-col items-center p-3 bg-white border border-neutral-200 rounded-xl">
      <svg
        width="126"
        height="126"
        viewBox={`0 0 ${size} ${size}`}
        shapeRendering="crispEdges"
        role="img"
        aria-label={`QR preview for ${valueLabel}`}
      >
        <rect width={size} height={size} fill="#FFFFFF" />
        {cells.map((filled, idx) =>
          filled ? (
            <rect
              key={idx}
              x={idx % size}
              y={Math.floor(idx / size)}
              width={1}
              height={1}
              fill="#1E1E1E"
            />
          ) : null
        )}
      </svg>
      <span className="mt-2 text-[11px] font-mono text-neutral-600">{valueLabel}</span>
    </div>
  );
}
