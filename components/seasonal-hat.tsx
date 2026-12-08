'use client';

import { useSyncExternalStore } from 'react';
import { cn } from '@/lib/cn';

/** 1 December to 6 January, by the visitor's own clock. */
function inSeason() {
  const now = new Date();
  const month = now.getMonth();
  return month === 11 || (month === 0 && now.getDate() <= 6);
}

/** A Santa hat on the logo tile's top-left corner, from 1 December to 6 January. The site is static, so the date is
 * read in the browser (as stamp.tsx reads its own): nothing to take down in January, and the page as built carries no
 * hat. */
export function SeasonalHat({ className }: { className?: string }) {
  const shown = useSyncExternalStore(() => () => {}, inSeason, () => false);
  if (!shown) return null;
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={cn('pointer-events-none absolute -rotate-[24deg]', className)}>
      {/* the hat, its tip hanging to the right */}
      <path
        d="M3.5 18.5 Q5.5 6.5 13.5 4.8 Q20 3.6 21.6 11.2 L19.2 11.6 Q18.3 8.6 15.9 8.9 Q18.7 13.2 20.4 18.5 Z"
        fill="#d63a32"
        stroke="#171717"
        strokeWidth="1"
        strokeLinejoin="round"
      />
      {/* the fur brim and the pompom */}
      <rect x="1.8" y="17" width="20.4" height="5" rx="2.5" fill="#fafafa" stroke="#171717" strokeWidth="1" />
      <circle cx="20.6" cy="12.6" r="2.4" fill="#fafafa" stroke="#171717" strokeWidth="1" />
    </svg>
  );
}
