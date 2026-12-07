// The symbols printed on the landing page's instrument keys (components/landing/chapter-analysis.tsx), in the
// Braun manner: one fine line weight, drawn on a 16-unit square, in the key's ink (currentColor). The transport
// symbols are the familiar ones; the outline edits are drawn from the app's own capsule shapes, and the analyses
// from the figures they make.

import type { ReactNode } from 'react';

function Glyph({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 16 16"
      aria-hidden="true"
      className="block size-[1.05em]"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

export const KeyIcon = {
  // transport
  stop: (
    <Glyph>
      <rect x="4.5" y="4.5" width="7" height="7" rx="0.8" fill="currentColor" stroke="none" />
    </Glyph>
  ),
  play: (
    <Glyph>
      <path d="M5.5 3.8 L12.2 8 L5.5 12.2 Z" fill="currentColor" stroke="none" />
    </Glyph>
  ),
  pause: (
    <Glyph>
      <rect x="4.3" y="4" width="2.6" height="8" rx="0.6" fill="currentColor" stroke="none" />
      <rect x="9.1" y="4" width="2.6" height="8" rx="0.6" fill="currentColor" stroke="none" />
    </Glyph>
  ),
  slower: (
    <Glyph>
      <path d="M8 4.2 L2.8 8 L8 11.8 Z M13.4 4.2 L8.2 8 L13.4 11.8 Z" fill="currentColor" stroke="none" />
    </Glyph>
  ),
  faster: (
    <Glyph>
      <path d="M2.6 4.2 L7.8 8 L2.6 11.8 Z M8 4.2 L13.2 8 L8 11.8 Z" fill="currentColor" stroke="none" />
    </Glyph>
  ),
  // outline edits
  draw: (
    <Glyph>
      {/* an outline being traced: half drawn, half still to come */}
      <path d="M8 4.5 H5.5 A3.5 3.5 0 0 0 5.5 11.5 H8" />
      <path d="M8 4.5 H10.5 A3.5 3.5 0 0 1 10.5 11.5 H8" strokeDasharray="1.3 1.5" />
    </Glyph>
  ),
  split: (
    <Glyph>
      {/* one cell, cut through its middle */}
      <rect x="1.8" y="4.5" width="12.4" height="7" rx="3.5" />
      <path d="M8 2.6 V13.4" />
    </Glyph>
  ),
  merge: (
    <Glyph>
      {/* two halves, drawn together */}
      <rect x="1.4" y="5.3" width="5.4" height="5.4" rx="2.7" />
      <rect x="9.2" y="5.3" width="5.4" height="5.4" rx="2.7" />
      <path d="M7.1 8 H8.9" />
    </Glyph>
  ),
  bend: (
    <Glyph>
      {/* a curved cell */}
      <path d="M2.4 10.6 C4.6 5.6 11.4 5.6 13.6 10.6" strokeWidth="4.6" />
      <path d="M2.4 10.6 C4.6 5.6 11.4 5.6 13.6 10.6" strokeWidth="1.8" stroke="var(--key-cap, #dcdbd5)" />
    </Glyph>
  ),
  // analyses
  sqd: (
    <Glyph>
      {/* jump distances: many short jumps, falling away to few long ones */}
      <path d="M2 13.5 H14" />
      <path d="M3.2 13.5 V5 M5.8 13.5 V8 M8.4 13.5 V10.2 M11 13.5 V11.8" strokeWidth="2" strokeLinecap="butt" />
    </Glyph>
  ),
  msd: (
    <Glyph>
      {/* MSD against lag time: two conditions' curves, one steeper than the other */}
      <path d="M2.5 2.5 V13.5 H13.5" />
      <path d="M2.5 13.5 L12.5 4" />
      <path d="M2.5 13.5 L12.5 10.8" />
    </Glyph>
  ),
  hmm: (
    <Glyph>
      {/* three states as large as their share, and the switches between them */}
      <circle cx="3.6" cy="11.6" r="1.4" />
      <circle cx="8" cy="4.2" r="2" />
      <circle cx="11.8" cy="10.8" r="2.7" />
      <path d="M4.5 10.3 L6.8 6 M9.1 6 L10.4 8.5 M5.1 11.5 H9" />
    </Glyph>
  ),
  spotError: (
    <Glyph>
      {/* spots, each with the circle of its own error */}
      <circle cx="5.4" cy="9.6" r="3.6" />
      <circle cx="11.4" cy="6" r="2.2" />
      <circle cx="5.4" cy="9.6" r="0.6" fill="currentColor" />
      <circle cx="11.4" cy="6" r="0.6" fill="currentColor" />
    </Glyph>
  ),
  spatialMap: (
    <Glyph>
      {/* the averaged cell, its jumps densest along the middle */}
      <rect x="1.6" y="4.4" width="12.8" height="7.2" rx="3.6" />
      <path d="M4.6 8 H11.4" strokeWidth="2.2" />
    </Glyph>
  ),
  // the tracking stage's pages
  crop: (
    <Glyph>
      {/* two crop corners, as on an image editor */}
      <path d="M4.5 2 V11.5 H14" />
      <path d="M2 4.5 H11.5 V14" />
    </Glyph>
  ),
  calibrate: (
    <Glyph>
      {/* a scale bar with its ticks, as a calibration sets the scale */}
      <path d="M2 10.5 H14" />
      <path d="M2 7 V10.5 M5 8.6 V10.5 M8 7 V10.5 M11 8.6 V10.5 M14 7 V10.5" />
    </Glyph>
  ),
  link: (
    <Glyph>
      {/* a spot's places, joined */}
      <path d="M2.8 11.8 L6.4 6.6 L10 9.6 L13.2 4.2" />
      <circle cx="2.8" cy="11.8" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="13.2" cy="4.2" r="1.2" fill="currentColor" stroke="none" />
    </Glyph>
  ),
  // the simulated data
  recipe: (
    <Glyph>
      {/* a recipe card: its rows */}
      <rect x="2.5" y="2" width="11" height="12" rx="1" />
      <path d="M5 5.5 H11 M5 8 H11 M5 10.5 H8.5" />
    </Glyph>
  ),
  build: (
    <Glyph>
      {/* a folder, as a build writes one */}
      <path d="M2 4.5 V12.5 H14 V6 H8 L6.6 4.5 Z" />
    </Glyph>
  ),
  truth: (
    <Glyph>
      {/* the truth's outline, the fit's bar filled inside it */}
      <rect x="2" y="4" width="12" height="3.4" rx="0.6" />
      <rect x="2" y="9.6" width="11.2" height="2.6" rx="0.6" fill="currentColor" stroke="none" />
    </Glyph>
  ),
};
