'use client';

// The tracker cards of "Tracks from any tracker", as postage stamps: a perforated paper edge (.sm-stamp in
// app/global.css), a thin margin of white paper, and the design printed in one ink almost to the perforations, as
// a stamp's is: an engraved picture, the stamp's number large in the top-left corner (as a stamp's value) and
// the maker up its right edge; and under the ink, on a wider strip of bare paper, the tracker's name in the
// stamp's own ink, as the West German definitives of the 1970s carry their captions. On the page each lies
// tilted and floats slowly (CARD_LAYOUT; still under reduced motion).

import { memo, useSyncExternalStore, type CSSProperties } from 'react';
import { CARD_LAYOUT, Picture, type Source } from '@/components/landing/source-cards';
import face0 from '@/components/landing/assets/stamps/stamp-0.webp';
import face1 from '@/components/landing/assets/stamps/stamp-1.webp';
import face2 from '@/components/landing/assets/stamps/stamp-2.webp';
import face3 from '@/components/landing/assets/stamps/stamp-3.webp';
import face4 from '@/components/landing/assets/stamps/stamp-4.webp';
import face5 from '@/components/landing/assets/stamps/stamp-5.webp';
import face6 from '@/components/landing/assets/stamps/stamp-6.webp';
import face7 from '@/components/landing/assets/stamps/stamp-7.webp';

// Each stamp's picture, printed once into an image by scripts/bake-stamps.mjs (run it again after changing a
// stamp's drawing, ink or print). The page shows these; with ?stamps=live in its address it draws the pictures
// live instead, with their print filters, which is what the script captures.
const FACES = [face0, face1, face2, face3, face4, face5, face6, face7];
const live = () => typeof window !== 'undefined' && window.location.search.includes('stamps=live');
const useLive = () => useSyncExternalStore(() => () => {}, live, () => false);

// The series' inks, one a stamp, in the order the stamps lie (two rows of four, so no ink sits beside or above its
// own): indigo, brick red, green and plum along the top; mustard, teal, brown and violet along the bottom. Muted and
// a little warm, as ink is once it has soaked into the paper and aged, not a screen's clean colors.
const STAMP_INKS = ['#34496a', '#b0503a', '#3a5a4b', '#6a4459', '#a3803a', '#3a6869', '#77513a', '#55496f'];

function StampFaceView({ s, i, float = false }: { s: Source; i: number; float?: boolean }) {
  const l = CARD_LAYOUT[i];
  const drawLive = useLive();
  return (
    <div
      className={`sm-stamp-shadow size-full ${float ? 'sm-stamp-float' : ''}`}
      style={
        float
          ? ({
              '--r': `${l.r}deg`,
              '--fx': `${l.fx}px`,
              '--fy': `${l.fy}px`,
              '--fr': `${l.fr}deg`,
              '--t': `${l.t}s`,
              '--d': `${l.d}s`,
            } as CSSProperties)
          : undefined
      }
    >
      <div
        className="sm-stamp stamp-blue @container size-full"
        style={{ '--stamp-ink': STAMP_INKS[i % STAMP_INKS.length] } as CSSProperties}
      >
        {/* the white margin, then the design in the stamp's ink, and under it a wider strip of bare paper with the
            stamp's caption, as the definitive series of the 1970s print theirs */}
        <div className="flex size-full flex-col px-[4%] pt-[4%]">
          <div className="ill-ink ill-stamp relative isolate min-h-0 flex-1">
            {/* the block of ink, its edge a little soft where it spread into the paper */}
            <span aria-hidden="true" className="sm-ink-block absolute inset-0 -z-10" />
            {/* under 48 px inside (the smallest phones) the block keeps no picture: it would be a speck */}
            {/* (set in from the right, where the maker runs up the edge, and below the number, as those stamps keep
                their pictures clear of their lettering) */}
            <div className="stamp-picture size-full overflow-hidden pt-[13%] pr-[14%] pb-[3%] pl-[3%] @max-[6.5rem]:p-[4%] @max-[3rem]:hidden">
              <Picture kind={s.kind} i={i} baked={drawLive ? undefined : FACES[i].src} />
            </div>
            {/* the number, large in the top-left corner as a stamp's value, reversed out of the ink (from 104 px wide) */}
            <span
              aria-hidden="true"
              className="absolute top-[4%] left-[7%] font-display text-[clamp(11.5px,calc(12cqw-0.5px),25.5px)] leading-none tracking-[-0.06em] text-(--stamp-paper) tabular-nums @max-[6.5rem]:hidden"
            >
              {String(i + 1).padStart(2, '0')}
            </span>
            {/* the maker, up the right edge in small capitals, reversed out of the ink (from 104 px wide) */}
            <span
              aria-hidden="true"
              className="absolute right-[5%] bottom-[5%] font-label text-[clamp(9px,6.2cqw,13px)] leading-none font-medium tracking-[0.08em] text-(--stamp-paper) uppercase [writing-mode:vertical-rl] rotate-180 @max-[6.5rem]:hidden"
            >
              SMTracker 3
            </span>
          </div>
          {/* the caption, on a thin strip of bare paper under the ink, set from its left edge as those stamps set theirs, in
              the stamp's own ink, in a condensed face set tight, as old
              stamps' lettering is (Oswald, which the footer's labels use too); the full name where it fits, the short
              one for the longest name and on phones */}
          <div className="flex items-center justify-start pt-[2.5%] pb-[3.5%] text-left text-(--print-ink) @max-[6.5rem]:py-[5%]">
            <span className="font-label text-[clamp(11px,calc(10cqw+0.5px),22px)] leading-[1.1] font-medium tracking-[-0.005em] @max-[6.5rem]:hidden">
              {s.tag && s.name.length > 18 ? s.tag : s.name}
            </span>
            <span className="hidden font-label text-[clamp(10px,calc(14.5cqw+0.5px),13.5px)] leading-[1.1] font-medium tracking-[-0.005em] @max-[6.5rem]:inline @max-[3rem]:text-[clamp(8.5px,16cqw,10px)] @max-[3rem]:whitespace-nowrap">
              {s.tag ?? s.name}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

// Drawn again only when their own props change, not whenever the page around them re-renders (a section scrolling
// into view, a key's light, a print turning), so a page-level update never redoes their work.
export const StampFace = memo(StampFaceView);
