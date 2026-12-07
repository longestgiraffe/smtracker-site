'use client';

// The pieces of the landing page's pictures (components/landing/landing.tsx): a print of the real app (Polaroid),
// the screen recordings on it (Recording), the stack of five analysis prints with its arrows (AnalysisStack), and
// the three cards of "From start to finish" (OverviewCards), each with a live demo from pipeline.tsx.

import { memo, useCallback, useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { animate, useInView, useMotionValue, useSpring, useTransform, type Transition } from 'motion/react';
import * as m from 'motion/react-m';
import { motionTokens } from '@/lib/motion-tokens';
import { FlipButton } from '@/components/landing/polaroid-back';
// a real recording of SMTracker 3's outline editing (macOS): the tool row, the image and the status line, cut from
// one screen recording and stacked; its first frame. The video itself is public/media/cell-outlines.mp4.
import outlinesPoster from '@/components/landing/assets/cell-outlines-poster.jpg';
import { ANALYSES as CHART_NAMES, AnalysisDemo, OUTLINE_OPS, OutlinesDemo } from '@/components/landing/pipeline';
import { KeyIcon } from '@/components/landing/key-icons';
import { SIMULATED_STEPS, SimulatedDemo, TRACKING_PAGES, TRACKING_STEPS, TrackingDemo } from '@/components/landing/instrument-demos';
import { ANALYSES, PrintBackPicture, PrintPicture, StackControls } from '@/components/landing/analysis-prints';

/* ---------- the real recordings ---------- */

/**
 * A screen recording of SMTracker 3, muted and looping (its last half second dissolves into its first, so the
 * loop has no jump): outline editing (12 s). It loads only when first needed, plays
 * only while its print is in view, and under reduced motion stays on its first frame.
 */
export function Recording({
  src,
  poster,
  label,
  playing,
}: {
  /** the file in public/media */
  src: string;
  poster: { src: string; width: number; height: number };
  label: string;
  playing: boolean;
}) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    if (playing) v.play().catch(() => {});
    else v.pause();
  }, [playing]);
  return (
    <video
      ref={video}
      src={`${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}/media/${src}`}
      poster={poster.src}
      width={poster.width}
      height={poster.height}
      muted
      loop
      playsInline
      preload="none"
      aria-label={label}
      className="block h-auto w-full dark:brightness-[0.88]"
    />
  );
}

/**
 * A print of the real app: a white frame with the deeper strip at the bottom that holds the caption, laid
 * on the page at a slight tilt (the tracker cards' tilt) with a layered shadow, a soft wide one for depth
 * and a tight one for contact. On desktop it tilts a few degrees toward the pointer and settles back when
 * the pointer leaves; touch screens and reduced motion get the plain tilted print.
 *
 * It is sized by height, since the recording is portrait: on phones it stays inside the figure, from
 * tablet width it may use most of the height under the masthead (centered on the figure, beyond its edges).
 */
// The print's shadow resting on the page, and lifted just before it lands (softer, wider, further down).
const RESTING =
  '0 1px 1px rgb(0 0 0 / 0.08), 0 2px 6px rgb(0 0 0 / 0.06), 0 14px 28px -8px rgb(0 0 0 / 0.22), 0 34px 70px -24px rgb(0 0 0 / 0.3)';
const LIFTED =
  '0 1px 1px rgb(0 0 0 / 0.02), 0 6px 14px rgb(0 0 0 / 0.04), 0 28px 48px -8px rgb(0 0 0 / 0.16), 0 60px 110px -24px rgb(0 0 0 / 0.24)';

// The settle's timing: it starts with the zoom and eases in and out, so the tilt changes gradually,
// slow at first, through the middle, and slow again as it comes to rest (no jump at the start).
const SETTLE = { delay: 0.15, duration: 1.1, ease: [0.45, 0, 0.25, 1] as const };
// ...and leaving, it lifts back just as smoothly, over the panel's own zoom-out, so nothing snaps.
const UNSETTLE = { duration: 0.7, ease: [0.45, 0, 0.25, 1] as const };

// the back: turning the print over (see components/landing/polaroid-back.tsx)
const FLIP = { duration: 0.7, ease: [0.45, 0, 0.25, 1] as const };

export function Polaroid({
  caption,
  reduce,
  landed,
  children,
  back,
  flipped = false,
  onFlip,
  tilt = -2,
  landscape = false,
  backLabel = 'Also in the app',
  backBuilt = true,
  width,
  place = 'absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2',
}: {
  caption: ReactNode;
  reduce: boolean;
  /** true on its step: the print settles onto the page, once, like one tossed onto a table */
  landed: boolean;
  children: ReactNode;
  /** the back: when given, a button under the caption turns the print over to show it */
  back?: ReactNode;
  flipped?: boolean;
  onFlip?: (flipped: boolean) => void;
  /** its resting tilt in degrees: the playback print leans left (-2), the outlines print right (2), a pair */
  tilt?: number;
  /** a wider-than-tall picture (the outlines recording): sized by width as well as by height */
  landscape?: boolean;
  /** the words at the foot of the back, beside "Flip back" */
  backLabel?: string;
  /** its width, in place of the ones from the screen's height (the analysis stack sizes its prints to its own room) */
  width?: string;
  /** where it sits: centered over its box (the analysis stack), or `relative` in the page's flow */
  place?: string;
  /** whether its back is built: a print that cannot be turned over now (one under the top of the stack) leaves it
   *  out, so the browser does not keep a hidden 3D side for it; its front, flip button included, is unchanged */
  backBuilt?: boolean;
}) {
  const rx = useMotionValue(0);
  const ry = useMotionValue(0);
  const rotateX = useSpring(rx, { stiffness: 150, damping: 18 });
  const rotateY = useSpring(ry, { stiffness: 150, damping: 18 });
  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reduce || e.pointerType !== 'mouse') return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    ry.set(x * 8); // degrees: toward the pointer, at most 4 each way
    rx.set(-y * 8);
  };
  const onLeave = () => {
    rx.set(0);
    ry.set(0);
  };
  // the back: turned with the keyboard, the other side's button takes the focus (so Enter turns it back,
  // with its focus ring). Clicked or tapped, nothing is focused, so no ring appears.
  const frontButton = useRef<HTMLButtonElement>(null);
  const backButton = useRef<HTMLButtonElement>(null);
  const turn = (to: boolean, fromKeys: boolean) => {
    onFlip?.(to);
    if (fromKeys) requestAnimationFrame(() => (to ? backButton : frontButton).current?.focus({ preventScroll: true }));
  };
  const shown = flipped && back != null;
  // the back is visible only while shown (it is hidden by its back face anyway, mid-turn it switches at the
  // start or the end). Under reduced motion the print turns at once and the back fades in.
  const backFade = reduce
    ? { duration: 0.25 }
    : shown
      ? { duration: 0 }
      : { duration: 0, delay: FLIP.duration };
  const settle = reduce ? { duration: 0 } : landed ? SETTLE : UNSETTLE;
  return (
    // the pointer and the click are caught here, on the flat box around the print: WebKit's hit-testing through
    // the turned, tilted 3D layers inside can miss them (a click on the print would sometimes do nothing).
    // A button's click (mouse, Enter or Space) bubbles up to here too.
    <div
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      // a click from Enter or Space has no pointer behind it (detail 0)
      // the size of the caption strip, set here once: the front's caption and the back's footer inherit it, so the
      // strip keeps its size when the print turns over (each side's own frame is a different width)
      onClick={back != null ? (e) => turn(!shown, e.detail === 0) : undefined}
      className={`${place} text-[clamp(11px,2.1cqw,13px)] [perspective:1100px] ${width ?? (landscape ? 'w-[86%] md:w-[min(96%,calc((100svh-65px)*0.8))]' : 'w-[72%] md:w-[min(96%,calc((100svh-65px)*0.8/1.2))]')}${back != null ? ' cursor-pointer select-none' : ''}`}
    >
      {/* the settle: it arrives 4° more tilted and a little larger, then eases onto the page as its shadow
          tightens. Leaving, it lifts back the same way while the panel zooms out, ready to land again. */}
      <m.div
        initial={false}
        animate={landed ? { rotate: 0, scale: 1 } : { rotate: tilt * 2, scale: 1.04 }}
        transition={settle}
        className="[transform-style:preserve-3d]"
      >
        <m.div style={{ rotateX, rotateY, rotateZ: tilt }} className="[transform-style:preserve-3d]">
          <m.div
            initial={false}
            animate={{ rotateY: shown ? 180 : 0 }}
            transition={reduce ? { duration: 0 } : FLIP}
            className="relative [transform-style:preserve-3d]"
          >
            <figure inert={shown} className="relative m-0 rounded-[4px] bg-(--print-paper) p-[5%] pb-0 [backface-visibility:hidden]">
              {/* its shadow on the page: the resting one and the lifted one, each drawn once, crossfading as it settles
                  (fading is cheap; changing a four-layer shadow on every frame of the settle was not). A shadow falls
                  only outside its box, so these empty layers the print's size show just the shadow around it. */}
              <m.span
                aria-hidden="true"
                initial={false}
                animate={{ opacity: landed ? 1 : 0 }}
                transition={settle}
                style={{ boxShadow: RESTING }}
                className="pointer-events-none absolute inset-0 rounded-[4px]"
              />
              <m.span
                aria-hidden="true"
                initial={false}
                animate={{ opacity: landed ? 0 : 1 }}
                transition={settle}
                style={{ boxShadow: LIFTED }}
                className="pointer-events-none absolute inset-0 rounded-[4px]"
              />
              <div className="overflow-hidden rounded-[2px] ring-1 ring-black/10">{children}</div>
              {back != null ? (
                <figcaption className="@container flex items-center justify-between gap-3 py-[3.2%] font-card text-(--print-ink-soft)">
                  <span className="min-w-0 truncate">{caption}</span>
                  <FlipButton ref={frontButton} label="Flip to learn more">
                    Flip<span className="hidden @sm:inline"> to learn more</span>
                  </FlipButton>
                </figcaption>
              ) : (
                <figcaption className="@container py-[4.5%] text-center font-card text-(--print-ink-soft)">
                  {caption}
                </figcaption>
              )}
            </figure>
            {back != null && backBuilt ? (
              <m.div
                inert={!shown}
                initial={false}
                animate={{ opacity: shown ? 1 : 0 }}
                transition={backFade}
                style={{ transform: 'rotateY(180deg)', boxShadow: RESTING }}
                className="@container absolute inset-0 flex flex-col overflow-hidden rounded-[4px] bg-(--print-paper) p-[5%] pb-0 [backface-visibility:hidden]"
              >
                {back}
                <div className="flex items-center justify-between gap-3 py-[3.2%] font-card text-(--print-ink-soft)">
                  <span className="min-w-0 truncate">{backLabel}</span>
                  <FlipButton ref={backButton} label="Flip back">
                    Flip back
                  </FlipButton>
                </div>
              </m.div>
            ) : null}
          </m.div>
        </m.div>
      </m.div>
    </div>
  );
}

/* ---------- every analysis: a stack of prints ---------- */

/** where a print lies in the stack, by its depth (0 on top): each further back a little off, turned and smaller */
// (the ones behind rise and shrink, so only their top edges show above the top print, never their captions)
const STACK_POSE = [
  { x: 0, y: 0, rotate: 0, scale: 1 },
  { x: 4, y: -6, rotate: 3, scale: 0.95 },
  { x: -4, y: -10, rotate: -3, scale: 0.9 },
  { x: 5, y: -13, rotate: 4, scale: 0.85 },
  { x: -5, y: -18, rotate: -4.5, scale: 0.8 },
];
/**
 * Leafing through the stack, one way each time, so a print never crosses the pile half seen. Next: the top print
 * slides out to the left (the way a swipe to the left sends it), whole and over the pile, uncovering the one under
 * it; out at the side it fades away, and it fades back in at the back of the pile (where only its top edge shows)
 * while the others rise a place. Previous:
 * the thin edge of the print at the back fades, and that print comes in from the left, over the pile from the start,
 * fading in while it is still mostly out at the side, and lands on top while the others step back a place.
 */
const LEAF = {
  /** the whole move of the print that changes place, in seconds: previous, which slows into place on top */
  duration: 0.65,
  /** ...and next, an exit, a touch quicker */
  exit: 0.55,
  /** next: when it is out at the side and gone, as a share of the move (it goes to the back then, unseen). Next
   *  is an exit, with nowhere to land in sight: it sets off gently, speeds away and fades as it goes, so it never
   *  lingers at the side. (Previous has a place to land, the top of the pile, so it slows into it.) */
  away: 0.7,
  /** previous: when it has left the back, unseen, and starts in from the side */
  enter: 0.14,
  /** how far out to the side it goes, as a share of the stack's width */
  out: 64,
};

/**
 * The five analysis prints (ANALYSES), stacked on the page, with previous and next under them. The one on top is
 * whole: its caption, its tilt to the pointer and its back. Next: the top print slides out to the left and tucks
 * in at the back while the others move up a place. Previous: the print at the back slides out from behind and
 * lands on top. On touch screens a sideways swipe on the stack does the same (a tap still turns a print over).
 */
export function AnalysisStack({
  top,
  onTop,
  landed,
  reduce,
  flipped,
  onFlip,
}: {
  top: number;
  /** bring another print to the top (a person did: the stack stops turning on its own) */
  onTop: (i: number) => void;
  landed: boolean;
  reduce: boolean;
  flipped: boolean;
  onFlip: (flipped: boolean) => void;
}) {
  const n = ANALYSES.length;
  const next = () => onTop((top + 1) % n);
  const prev = () => onTop((top + n - 1) % n);
  // which print moved last, and which way: the one that went to the back (next), or came from it (previous)
  // `turned`: the moving print has gone unseen and changed layer (over the pile to behind it, or the other way)
  const [shown, setShown] = useState({ top, moved: -1, way: 1, turned: true });
  if (shown.top !== top) {
    const way = (top - shown.top + n) % n === n - 1 ? -1 : 1;
    setShown({ top, moved: way === 1 ? shown.top : top, way, turned: reduce });
  }
  // a sideways swipe on a touch screen (vertical movement stays the page's scroll)
  const swipe = useRef<{ x: number; y: number } | null>(null);
  return (
    <div className="absolute inset-0 flex flex-col">
      <div
        className="relative min-h-0 flex-1 touch-pan-y [container-type:size]"
        onPointerDown={(e) => {
          if (e.pointerType !== 'mouse') swipe.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerUp={(e) => {
          const from = swipe.current;
          swipe.current = null;
          if (!from) return;
          const dx = e.clientX - from.x;
          if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(e.clientY - from.y)) {
            if (dx < 0) next();
            else prev();
          }
        }}
        onPointerCancel={() => {
          swipe.current = null;
        }}
      >
        {ANALYSES.map((a, i) => {
          const depth = (i - top + n) % n;
          const pose = STACK_POSE[depth];
          const to = { x: `${pose.x}%`, y: `${pose.y}%`, rotate: pose.rotate, scale: pose.scale, opacity: 1 };
          const back = STACK_POSE[n - 1];
          const moving = !reduce && i === shown.moved;
          const P = (q: { x: number; y: number }) => [`${q.x}%`, `${q.y}%`];
          const [toX, toY] = P(pose);
          const [backX, backY] = P(back);
          const animate = !moving
            ? to
            : shown.way === 1
              ? // next: out to the left, whole, as a swipe to the left sends it; then, unseen, to the back, and in sight
                // again there
                {
                  x: ['0%', `${-LEAF.out}%`, backX, backX],
                  y: ['0%', '-2%', backY, backY],
                  rotate: [0, -7, back.rotate, back.rotate],
                  scale: [1, 0.97, back.scale, back.scale],
                  opacity: [1, 1, 0, 0, 1],
                }
              : // previous: the edge at the back fades; then, unseen, out to the left, and in on top from there
                {
                  x: [backX, backX, `${-LEAF.out}%`, toX],
                  y: [backY, backY, '-2%', toY],
                  rotate: [back.rotate, back.rotate, -7, pose.rotate],
                  scale: [back.scale, back.scale, 0.97, pose.scale],
                  opacity: [1, 0, 0, 1, 1],
                };
          const out = [0.3, 0, 0.2, 1] as const;
          const transition: Transition = reduce
            ? { duration: 0 }
            : moving
              ? shown.way === 1
                ? {
                    duration: LEAF.exit,
                    times: [0, LEAF.away, LEAF.away + 0.02, 1],
                    // an exit's curve: a gentle start, then away quickly (no slowing down at the side)
                    ease: [motionTokens.easing.exit, 'linear', 'linear'],
                    // whole while it starts to uncover the next print, then fading as it speeds away, gone as it
                    // reaches the side; then a quick fade in at the back, where only its top edge shows
                    opacity: {
                      duration: LEAF.exit,
                      times: [0, 0.3, LEAF.away, LEAF.away + 0.04, 1],
                      ease: 'linear',
                    },
                  }
                : {
                    duration: LEAF.duration,
                    times: [0, LEAF.enter - 0.02, LEAF.enter, 1],
                    ease: ['linear', 'linear', out],
                    // (whole again within a tenth of a second: it is half seen only out at the edge of the pile)
                    opacity: { duration: LEAF.duration, times: [0, LEAF.enter - 0.04, LEAF.enter, 0.26, 1], ease: 'linear' },
                  }
              : // the rest move a place as the top print slides off (next), or as the new one comes in
                shown.way === 1
                ? { duration: 0.45, delay: LEAF.exit * 0.05, ease: out }
                : { duration: 0.4, delay: LEAF.duration * 0.1, ease: out };
          // its layer: the moving print stays over the pile (next) or behind it (previous) until it is unseen
          const z = moving && !shown.turned ? (shown.way === 1 ? n + 1 : 0) : n - depth;
          return (
            <m.div
              key={a.label}
              inert={depth !== 0}
              initial={false}
              animate={animate}
              transition={transition}
              style={{ zIndex: z }}
              // the layer changes on the move's own clock, in the frame its print is first unseen (a timer beside the
              // animation could fire a frame late, once the fade back in had begun, and show it over the pile)
              onUpdate={
                moving && !shown.turned
                  ? (latest) => {
                      if (Number(latest.opacity) < 0.01) setShown((s) => (s.turned ? s : { ...s, turned: true }));
                    }
                  : undefined
              }
              aria-hidden={depth !== 0}
              className="absolute inset-0"
            >
              <Polaroid
                reduce={reduce}
                landed={landed}
                tilt={a.tilt}
                // as wide as the room under the masthead and over the arrows lets it be, caption and all
                width="w-[min(86cqw,calc((100cqh-32px)*1.3))] md:w-[min(96cqw,calc((100cqh-48px)*1.25))]"
                caption={
                  <>
                    {a.label}
                    <span className="hidden @[17rem]:inline"> · {a.detail}</span>
                  </>
                }
                back={<PrintBackPicture print={a} />}
                backLabel={a.backLabel}
                flipped={depth === 0 && flipped}
                onFlip={onFlip}
                // only the top print can be turned over (and one leaving the top keeps its back while it moves)
                backBuilt={depth === 0 || moving}
              >
                <PrintPicture src={a.front} alt={a.frontAlt} />
              </Polaroid>
            </m.div>
          );
        })}
      </div>
      <div className="relative z-10 shrink-0 pt-3">
        <StackControls top={top} onPrev={prev} onNext={next} />
      </div>
    </div>
  );
}

/* ---------- "From start to finish": four instruments ---------- */

const OVERVIEW = [
  {
    title: 'Tracking',
    line: 'Crop and calibrate your movies, then detect and link their spots with TrackMate or u-track.',
  },
  {
    title: 'Cell outlines',
    line: 'Unhappy with an outline? Draw, split, merge or bend it.',
  },
  {
    title: 'Analyses',
    line: 'Jump distances, switching between states, each spot’s own error and maps of the cell, from the same tracks.',
  },
  {
    title: 'Simulated data',
    line: 'Declare a truth, build tracks or movies from it, and check that the analysis gets it back.',
  },
];


/**
 * A key on an instrument, in the Braun manner: a small indicator light, a matte cap set into the case, and the key's
 * name printed on the case below it. All three are one button, so the whole column is what you press. `main`: the
 * instrument's main key, in the orange.
 */
function Key({
  children,
  on = false,
  blink = false,
  onClick,
  label,
  disabled = false,
  main = false,
  icon,
  joined,
}: {
  children: ReactNode;
  on?: boolean;
  /** its light blinks slowly: the screen waits for this key */
  blink?: boolean;
  onClick: () => void;
  label?: string;
  disabled?: boolean;
  main?: boolean;
  /** the symbol printed on the cap (components/landing/key-icons.tsx) */
  icon?: ReactNode;
  /** a key in a joined strip, like a cassette player's transport keys: its place in the strip */
  joined?: 'start' | 'mid' | 'end';
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      data-on={on || undefined}
      data-blink={blink || undefined}
      className="sm-key flex min-h-11 min-w-0 flex-1 flex-col items-center gap-[0.45em] pt-[0.15em] pb-[0.1em]"
    >
      <span aria-hidden="true" className="sm-light" />
      <span aria-hidden="true" className={`sm-cap ${main ? 'sm-cap-main' : ''} ${joined ? `sm-cap-joined sm-cap-${joined}` : ''}`}>
        {icon}
      </span>
      <span className="sm-label max-w-full text-center leading-[1.2] text-balance break-words">{children}</span>
    </button>
  );
}

/**
 * An instrument: a body with its screen (the demo) and a row of keys under it, its name and line printed on the page
 * beneath. Switched off (`power` false), the screen is a dark, unlit LCD. `onView`: hears whether most of its screen is in view, each time that changes.
 */
function Instrument({
  title,
  line,
  palette,
  screen,
  keys,
  keysLabel,
  power,
  onView,
}: {
  title: string;
  line: string;
  palette: string;
  screen: ReactNode;
  keys: ReactNode;
  keysLabel: string;
  power: boolean;
  onView?: (inView: boolean) => void;
}) {
  const screenRef = useRef<HTMLDivElement>(null);
  const inView = useInView(screenRef, { amount: 0.6 });
  useEffect(() => {
    onView?.(inView);
  }, [inView, onView]);
  return (
    // two rows of the grid, the case in one and its caption in the next, so a case made taller by a key's name in two
    // lines (Spatial Map, four in a row) makes the others in its row as tall, and the captions stay in line
    <figure className="row-span-2 m-0 grid grid-rows-subgrid gap-y-0">
      {/* upright, as devices stand (the page's loose prints and stamps are the ones tilted), which also keeps the
          small printed names crisp */}
      <div className="sm-instrument @container relative rounded-[14px] px-[3.5%] pt-[5%] pb-[3%]">
        {/* the maker's mark, printed small in the band of case above the screen, centered in it and lined up with the
            screen's left edge, as Braun printed its name. The case's padding is of its full width (5% on top, 3.5%
            at the sides), but cqw is of its content box (93% of it), so the top band is 100cqw*5/93 and the side
            100cqw*3.5/93. The screen's 4px bezel ring (.sm-screen) covers the bottom of the band, so the band's
            visible middle is (100cqw*5/93 - 4px) / 2 */}
        <span
          aria-hidden="true"
          className="sm-mark absolute top-[calc(100cqw*5/186-2px)] left-[calc(100cqw*7/186)] -translate-y-1/2"
        >
          SMTracker
        </span>
        <div ref={screenRef} className={`${palette} sm-screen relative aspect-[16/10] w-full overflow-hidden rounded-[7px] bg-(--ill-ground)`}>
          {screen}
          {/* switched off: the LCD unlit, a dark olive over whatever the screen holds; it fades away as it
              switches on */}
          <span aria-hidden="true" data-on={power || undefined} className="sm-screen-off pointer-events-none absolute inset-0" />
          {/* the LCD's print grain, one fixed texture over the whole screen (.sm-screen-grain in app/global.css) */}
          <span aria-hidden="true" className="sm-screen-grain pointer-events-none absolute inset-0" />
        </div>
        {/* the keys, sized in em from this row's 13px: small beside the screen, so the screen is what the eye reads */}
        <div role="group" aria-label={keysLabel} className="mt-[3%] flex gap-[2%] text-[13px]">
          {keys}
        </div>
      </div>
      <figcaption className="flex flex-col gap-2 px-1 pt-6 pb-2 lg:pt-7">
        <span className="font-display text-[18px] leading-tight lg:text-[20px]">{title}</span>
        <span className="text-[13px] leading-snug font-[425] text-(--landing-body) lg:text-[14px]">{line}</span>
      </figcaption>
    </figure>
  );
}

/** how many steps each instrument has: Tracking's pages, the outline edits, the analyses, the simulated data's steps */
const STEPS = [TRACKING_STEPS.length, OUTLINE_OPS.length, CHART_NAMES.length, SIMULATED_STEPS.length];
/** what a screen shows: `count` steps from `from`, played, or (`play` false) drawn at once on their finished frame.
 *  `press` counts the presses, so each one starts its screen again */
type Run = { from: number; count: number; play: boolean; press: number };
/** how far apart instruments that come into view together switch on, in ms: a row of lights coming on, not one flash */
const SWITCH_GAP = 180;
/** Tracking's Track key, pressed once to show the settings and again to run them */
const TRACK_KEY = TRACKING_STEPS.length - 1;

/**
 * "From start to finish": four instruments, one per stage, each with a screen and real keys that drive it (Tracking:
 * crop, calibrate, track; Cell outlines: the four edits; Analyses: the four analyses; Simulated data: recipe, build,
 * compare). The section's message is that SMTracker does many things, which a glance takes in, so nothing makes the
 * visitor wait for it: each instrument switches on as its screen comes into view (several at once come on one after
 * another, a moment apart) and shows its last step finished, with no build-up: the tracks linked, the cell bent, the
 * Spatial Map, the truth beside the fit. The steps themselves are there for whoever wants them: a key plays its step,
 * then the screen rests on it, finished. Under reduced motion all four start on and a key shows its step finished. Two by two from tablet width, four in a row on wide
 * screens.
 */
function OverviewCardsView({ playing, still = false }: { playing: boolean; still?: boolean }) {
  const [power, setPower] = useState<boolean[]>(() => STEPS.map(() => still));
  const [runs, setRuns] = useState<Run[]>(() => STEPS.map((n) => ({ from: n - 1, count: 1, play: false, press: 0 })));
  const [shown, setShown] = useState<number[]>(() => STEPS.map((n) => n - 1));
  // play `count` steps from `from`, then rest on the last (under reduced motion: show the step `from` finished)
  const play = useCallback(
    (i: number, from: number, count: number) => {
      setPower((p) => p.map((v, j) => (j === i ? true : v)));
      setRuns((r) => r.map((v, j) => (j === i ? { from, count, play: !still, press: v.press + 1 } : v)));
    },
    [still],
  );
  // stable callbacks for the memoized screens, one set per instrument
  const [onShow] = useState(() => STEPS.map((_, i) => (k: number) => setShown((s) => (s[i] === k ? s : s.map((v, j) => (j === i ? k : v))))));
  const [inView, setInView] = useState<boolean[]>(() => STEPS.map(() => false));
  const [onView] = useState(() => STEPS.map((_, i) => (v: boolean) => setInView((s) => (s[i] === v ? s : s.map((x, j) => (j === i ? v : x))))));

  // each switches on once its screen is in view, a moment after the one before it
  const armed = useRef(STEPS.map(() => false));
  const nextAt = useRef(0);
  useEffect(() => {
    if (!playing) return;
    inView.forEach((v, i) => {
      if (!v || armed.current[i]) return;
      armed.current[i] = true;
      const now = performance.now();
      const at = Math.max(now, nextAt.current);
      nextAt.current = at + SWITCH_GAP;
      // not cleared with the effect: the switch-on is already promised (the next in the row)
      setTimeout(() => setPower((p) => (p[i] ? p : p.map((x, j) => (j === i ? true : x)))), at - now);
    });
  }, [playing, inView]);

  const demo = (i: number) => ({
    playing: power[i] && runs[i].play,
    still: true,
    from: runs[i].from,
    count: runs[i].count,
    onShow: onShow[i],
  });
  // Tracking's Track key is pressed twice: the first shows the settings and waits, the second runs them (under reduced
  // motion it shows the tracks at once)
  const [trackWaiting, setTrackWaiting] = useState(false);
  const key = (i: number, k: number) => () => {
    if (i === 0) setTrackWaiting(k === TRACK_KEY && !still && !trackWaiting);
    play(i, k, 1);
  };
  const lit = (i: number, k: number) => power[i] && shown[i] === k;
  const blink = (i: number, k: number) => i === 0 && k === TRACK_KEY && trackWaiting && power[0];
  const screenProps = (i: number) => ({ power: power[i], onView: onView[i] });
  return (
    <div className="relative grid gap-x-6 gap-y-10 pt-2 md:grid-cols-2 lg:gap-x-8 xl:grid-cols-4 xl:gap-x-6">
      <Instrument
        title={OVERVIEW[0].title}
        line={OVERVIEW[0].line}
        palette="ink-lcd"
        keysLabel="Tracking steps"
        {...screenProps(0)}
        screen={<TrackingDemo key={runs[0].press} {...demo(0)} waiting={trackWaiting} />}
        keys={TRACKING_STEPS.map((name, k) => (
          <Key
            key={name}
            icon={[KeyIcon.crop, KeyIcon.calibrate, KeyIcon.link][k]}
            label={TRACKING_PAGES[k]}
            on={lit(0, k) && !blink(0, k)}
            blink={blink(0, k)}
            onClick={key(0, k)}
          >
            {name}
          </Key>
        ))}
      />
      <Instrument
        title={OVERVIEW[1].title}
        line={OVERVIEW[1].line}
        palette="ink-lcd"
        keysLabel="Outline edits"
        {...screenProps(1)}
        screen={<OutlinesDemo key={runs[1].press} {...demo(1)} label={false} />}
        keys={OUTLINE_OPS.map((o, k) => (
          <Key key={o.op} icon={KeyIcon[o.op]} on={lit(1, k)} onClick={key(1, k)}>
            {o.name}
          </Key>
        ))}
      />
      <Instrument
        title={OVERVIEW[2].title}
        line={OVERVIEW[2].line}
        palette="ink-lcd"
        keysLabel="Analyses"
        {...screenProps(2)}
        screen={<AnalysisDemo key={runs[2].press} {...demo(2)} label={false} />}
        keys={(['SQD', 'HMM', 'Spot error', 'Spatial Map'] as const).map((name, k) => (
          <Key key={name} icon={[KeyIcon.sqd, KeyIcon.hmm, KeyIcon.spotError, KeyIcon.spatialMap][k]} on={lit(2, k)} onClick={key(2, k)} label={CHART_NAMES[k]}>
            {name}
          </Key>
        ))}
      />
      <Instrument
        title={OVERVIEW[3].title}
        line={OVERVIEW[3].line}
        palette="ink-lcd"
        keysLabel="Simulated data"
        {...screenProps(3)}
        screen={<SimulatedDemo key={runs[3].press} {...demo(3)} />}
        keys={SIMULATED_STEPS.map((name, k) => (
          <Key key={name} icon={[KeyIcon.recipe, KeyIcon.build, KeyIcon.truth][k]} on={lit(3, k)} onClick={key(3, k)}>
            {name}
          </Key>
        ))}
      />
    </div>
  );
}

// Drawn again only when their own props change, not whenever the page around them re-renders (a section scrolling
// into view, a key's light, a print turning), so a page-level update never redoes their work.
export const OverviewCards = memo(OverviewCardsView);
