import { source } from '@/lib/source';
import { DocsLayout } from 'fumadocs-ui/layouts/notebook';
import { Logo } from '@/components/logo';

// Docs board: one bar across the top (logo + version, search, Changelog, theme), the chapter list below it on the
// left: one list, each chapter a collapsible group with its icon (content/docs, meta.json). The sidebar has no
// collapse button: on narrow windows it folds into the menu by itself.
export default function Layout({ children }: LayoutProps<'/docs'>) {
  return (
    <DocsLayout
      tree={source.getPageTree()}
      nav={{
        mode: 'top',
        url: '/',
        title: (
          <span className="inline-flex items-center gap-2.5">
            <Logo size="sm" />
            <span className="rounded-md border border-fd-border px-1.5 py-px text-xs font-normal text-fd-muted-foreground">
              v3
            </span>
          </span>
        ),
      }}
      themeSwitch={{ mode: 'light-dark' }}
      sidebar={{ collapsible: false }}
      links={[{ text: 'Changelog', url: '/docs/changelog', active: 'url' }]}
    >
      {/* Filters the diagrams use from CSS (app/global.css): a molecule's glow and a sheet's soft shadow. As SVG
          filters, every browser draws them, Safari included. */}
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
        </defs>
      </svg>
      {children}
    </DocsLayout>
  );
}
