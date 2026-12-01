// The SVG filters the illustrations use from CSS (app/global.css): a molecule's glow (sm-glow, and sm-glow-fine for
// the landing page's small drawings, whose units are a few screen pixels), a sheet's soft shadow (sm-lift) and each
// chapter's tinted shadow (sm-lift-<chapter>). As SVG filters, every browser draws them, Safari included. Rendered
// once, in the root layout, so the docs and the landing page share them.
export function IllustrationFilters() {
  return (
    <svg aria-hidden="true" width="0" height="0" className="absolute">
      <defs>
        <filter id="sm-glow" x="-150%" y="-150%" width="400%" height="400%" colorInterpolationFilters="sRGB">
          <feGaussianBlur in="SourceGraphic" stdDeviation="3.5" result="wide" />
          <feGaussianBlur in="SourceGraphic" stdDeviation="1.4" result="near" />
          <feMerge>
            <feMergeNode in="wide" />
            <feMergeNode in="near" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <filter id="sm-lift" x="-10%" y="-10%" width="120%" height="140%" colorInterpolationFilters="sRGB">
          <feGaussianBlur in="SourceAlpha" stdDeviation="6" />
          <feOffset dy="6" result="blur" />
          <feFlood style={{ floodColor: 'var(--ill-shadow)' }} />
          <feComposite in2="blur" operator="in" result="shadow" />
          <feMerge>
            <feMergeNode in="shadow" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        {/* Each chapter's drawings cast a shadow in the chapter's own color (--ill-shadow-<chapter>, app/global.css):
            a wide soft one and a close one where the object meets the card. */}
        {(['tracking', 'outlines', 'analysis', 'start'] as const).map((ch) => (
          <filter key={ch} id={`sm-lift-${ch}`} x="-20%" y="-20%" width="140%" height="160%" colorInterpolationFilters="sRGB">
            <feGaussianBlur in="SourceAlpha" stdDeviation="9" />
            <feOffset dy="10" result="wideBlur" />
            <feFlood style={{ floodColor: `var(--ill-shadow-${ch})` }} />
            <feComposite in2="wideBlur" operator="in" result="wide" />
            <feGaussianBlur in="SourceAlpha" stdDeviation="1.5" />
            <feOffset dy="2" result="nearBlur" />
            <feFlood style={{ floodColor: `var(--ill-shadow-${ch})` }} floodOpacity="0.6" />
            <feComposite in2="nearBlur" operator="in" result="near" />
            <feMerge>
              <feMergeNode in="wide" />
              <feMergeNode in="near" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        ))}
        <filter id="sm-glow-fine" x="-150%" y="-150%" width="400%" height="400%" colorInterpolationFilters="sRGB">
          <feGaussianBlur in="SourceGraphic" stdDeviation="1.2" result="wide" />
          <feGaussianBlur in="SourceGraphic" stdDeviation="0.5" result="near" />
          <feMerge>
            <feMergeNode in="wide" />
            <feMergeNode in="near" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        {/* printed ink: the tracker stamps' block of ink (components/landing/stamp.tsx) spreads a little into the
            paper, so its outline wanders by a fraction of a pixel instead of running dead straight; and it never
            quite covers the paper, so pinpoint specks of it show through (a pixel or so each, not a haze) */}
        <filter id="sm-ink-edge" x="-4%" y="-4%" width="108%" height="108%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="2" seed="5" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="1.2" xChannelSelector="R" yChannelSelector="G" result="edge" />
          <feTurbulence type="fractalNoise" baseFrequency="1.2" numOctaves="1" seed="9" result="fine" />
          <feColorMatrix in="fine" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -14 11.2" result="cover" />
          <feComposite in="edge" in2="cover" operator="in" />
        </filter>
      </defs>
    </svg>
  );
}
