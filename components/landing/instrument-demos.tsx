'use client';

// The screens of two of "From start to finish"'s instruments (components/landing/chapter-analysis.tsx), drawn like
// the Analyses screen (components/landing/pipeline.tsx): a 200 × 125 figure in the screen's ink that builds up as a
// step runs, then the next step, each named by its key.
//   Tracking: the stage's three pages. Movies & crop keeps the frames worth tracking, Calibration & save enters how
//     the movies were imaged and saves it, Detect & link sets the tracker and runs it: three frames of a cell, each
//     molecule found, then joined into tracks.
//   Simulated data: what you do with it, on the app's example "A two-state binder". Recipe declares the truth,
//     Build writes the set with its truth beside it, Compare sets what was declared beside what the analysis reads
//     back. The fit's numbers are a real run's (below).

import { memo, useEffect, useState, type ComponentType } from 'react';
import { animate, useMotionValue, useTransform } from 'motion/react';
import * as m from 'motion/react-m';
import { Still, useSec, useStill } from '@/components/landing/demo-still';

const W = 200;
const H = 125;
const INK = 'var(--ill-line)';
const BRIGHT = 'var(--ill-track)';
const MONO = { fontFamily: 'var(--font-geist-mono), ui-monospace, monospace' } as const;

// coordinates from sin and exp are rounded, so the server's drawing and the browser's agree to the digit
const r2 = (v: number) => Math.round(v * 100) / 100;
/**
 * How fast the steps play: every delay and duration below is written at the original, slower pace and played at this
 * share of it, so a step keeps its rhythm and only takes less time (0.65; Track keeps its original pace, TRACK_PACE). `sec` turns a time written below into the time it plays at.
 */
const PACE = 0.65;
const sec = (t: number) => r2(t * PACE);
/** a little deterministic noise, -0.5 to 0.5 */
const jitter = (k: number) => {
  const x = Math.sin(k * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x) - 0.5;
};

/** a screen's two-line legend, top left, fading in once the step has done its work */
function Legend({ first, second, at, x = 12, pace = PACE }: { first: string; second: string; at: number; x?: number; pace?: number }) {
  const sec = useSec(pace);
  return (
    <m.g initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: sec(at), duration: sec(0.4) }} style={MONO} fontSize="6.4">
      <text x={x} y="16" fill={BRIGHT}>
        {first}
      </text>
      <text x={x} y="25" fill={INK}>
        {second}
      </text>
    </m.g>
  );
}

/* ---------- Tracking ---------- */

/** the pointer, its tip at (0, 0), as on the Cell outlines screen (components/landing/pipeline.tsx) */
function Pointer() {
  return (
    <path
      d="M0 0 L0 13 L3.6 9.8 L6.2 15 L8.4 14 L5.9 8.9 L10.5 8.6 Z"
      transform="scale(0.8)"
      fill="var(--color-fd-foreground)"
      stroke="var(--color-fd-background)"
      strokeWidth="1.2"
      strokeLinejoin="round"
    />
  );
}

// Movies & crop, drawn as the app draws its chart: the movie's mean brightness frame by frame, crowded and bright at
// the start, bleaching away to the camera's floor. The range's start and end are vertical lines with a square head
// on top, dragged into place; the dashed line is the earliest start the rule allows. Inside the range the trace is
// drawn dark, outside it faint.
const CROP_X = (f: number) => 14 + (f / 1500) * 178;
const CROP_Y = (v: number) => 104 - v * 66;
const CROP_POINTS = Array.from({ length: 76 }, (_, i) => {
  const f = i * 20;
  return [f, 0.1 + 0.88 * Math.exp(-f / 260) + jitter(i + 3) * 0.035] as const;
});
const tracePath = (pts: readonly (readonly [number, number])[]) =>
  pts.map(([f, v], k) => `${k ? 'L' : 'M'}${r2(CROP_X(f))} ${r2(CROP_Y(v))}`).join(' ');
const CROP_WHOLE = tracePath(CROP_POINTS);
const KEEP = [200, 1200];
const CROP_KEPT = tracePath(CROP_POINTS.filter(([f]) => f >= KEEP[0] && f <= KEEP[1]));
const CROP_FLOOR = 150;

function Crop() {
  const sec = useSec(PACE);
  return (
    <>
      <line x1="14" y1="104" x2="192" y2="104" stroke={INK} strokeWidth="0.8" />
      {/* the whole acquisition, faint */}
      <m.path d={CROP_WHOLE} fill="none" stroke={INK} strokeWidth="0.9" strokeLinejoin="round" opacity="0.35" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: sec(0.2), duration: sec(1) }} />
      {/* the earliest start the rule allows */}
      <m.line x1={r2(CROP_X(CROP_FLOOR))} y1="34" x2={r2(CROP_X(CROP_FLOOR))} y2="104" stroke={INK} strokeWidth="0.7" strokeDasharray="2 2" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: sec(1.1), duration: sec(0.3) }} />
      {/* the start and end, dragged in from the movie's ends */}
      {[
        { f: KEEP[0], from: 0 },
        { f: KEEP[1], from: 1500 },
      ].map((k) => (
        <m.g key={k.f} initial={{ x: r2(CROP_X(k.from) - CROP_X(k.f)), opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: sec(1.4), duration: sec(0.7), ease: [0.45, 0, 0.25, 1] }}>
          <line x1={r2(CROP_X(k.f))} y1="34" x2={r2(CROP_X(k.f))} y2="104" stroke={BRIGHT} strokeWidth="1.2" />
          <rect x={r2(CROP_X(k.f) - 2.5)} y="31" width="5" height="5" fill={BRIGHT} />
        </m.g>
      ))}
      {/* the kept range, dark */}
      <m.path d={CROP_KEPT} fill="none" stroke={BRIGHT} strokeWidth="1.3" strokeLinejoin="round" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: sec(2.15), duration: sec(0.4) }} />
      <Legend first="Movies & crop" second={`keeping ${KEEP[0]}–${KEEP[1]}`} at={2.3} />
      <m.text x="192" y="117" fill={INK} textAnchor="end" style={MONO} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: sec(0.4), duration: sec(0.4) }}>
        frame, 0–1500
      </m.text>
    </>
  );
}

/** `text`, typed in a character at a time from `at` seconds */
function useTyped(text: string, at: number, every = 0.11) {
  const sec = useSec(PACE);
  const still = useStill();
  const [n, setN] = useState(0);
  useEffect(() => {
    if (still) return;
    const ids = Array.from({ length: text.length }, (_, i) => setTimeout(() => setN(i + 1), sec(at + i * every) * 1000));
    return () => ids.forEach(clearTimeout);
  }, [text, at, every, sec, still]);
  // on its finished frame (<Still>), typed in already
  return still ? text : text.slice(0, n);
}

// Calibration & save: the condition's row of the grid, as a small form. The pixel size is always typed in; the frame
// interval and NA are read from the movie; the emission is typed. From the optics, SMTracker works out the spot
// radius Detect & link starts from, and Save writes the ranges and calibration. The values are the app's defaults.
const CAL_ROWS = [
  { label: 'Pixel size', value: '106 nm', at: 0.5 },
  { label: 'Frame interval', value: '20 ms', read: true },
  { label: 'Emission', value: '517 nm', at: 1.3 },
  { label: 'NA', value: '1.49', read: true },
];
const SAVE = { x: 140, y: 100, w: 46, h: 14 };

function CalRow({ row, y }: { row: (typeof CAL_ROWS)[number]; y: number }) {
  const typed = useTyped(row.value, row.at ?? 0);
  return (
    <g style={MONO}>
      <text x="14" y={y} fill={INK}>
        {row.label}
      </text>
      <text x="100" y={y} fill={BRIGHT}>
        {row.read ? row.value : typed}
      </text>
      {row.read ? (
        <text x="186" y={y} fill={INK} textAnchor="end" opacity="0.6">
          from movie
        </text>
      ) : null}
      <line x1="98" y1={y + 3} x2="128" y2={y + 3} stroke={INK} strokeWidth="0.5" opacity="0.5" />
    </g>
  );
}

function Calibrate() {
  const sec = useSec(PACE);
  return (
    <>
      <Legend first="Calibration & save" second="condition 1" at={0.1} />
      {CAL_ROWS.map((row, i) => (
        <CalRow key={row.label} row={row} y={44 + i * 12} />
      ))}
      {/* what the optics give: the spot radius Detect & link starts from */}
      <m.text x="14" y="104" fill={BRIGHT} style={MONO} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: sec(2.1), duration: sec(0.4) }}>
        → spot radius 2.80 px
      </m.text>
      {/* Save, pressed, then done */}
      <m.rect x={SAVE.x} y={SAVE.y} width={SAVE.w} height={SAVE.h} rx="2" stroke={BRIGHT} strokeWidth="1" initial={{ fill: 'var(--ill-ground)' }} animate={{ fill: ['var(--ill-ground)', 'var(--ill-ground)', 'var(--ill-line)'] }} transition={{ delay: sec(3.05), duration: sec(0.15) }} />
      <m.text x={SAVE.x + SAVE.w / 2} y={SAVE.y + 9.6} textAnchor="middle" fill={BRIGHT} style={MONO} initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ delay: sec(3.1), duration: sec(0.1) }}>
        Save
      </m.text>
      <m.text x={SAVE.x + SAVE.w / 2} y={SAVE.y + 9.6} textAnchor="middle" fill="var(--ill-ground)" style={MONO} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: sec(3.2), duration: sec(0.2) }}>
        Saved ✓
      </m.text>
      <m.g initial={{ x: 196, y: 128, opacity: 0 }} animate={{ x: [196, 196, 166, 166, 172], y: [128, 128, 108, 108, 124], opacity: [0, 1, 1, 1, 0] }} transition={{ duration: sec(4.2), times: [0, 0.52, 0.7, 0.86, 1] }}>
        <Pointer />
      </m.g>
    </>
  );
}

// Detect & link, then Track: the four TrackMate settings, each moved a little to show it can be (the slider stands
// for the app's field), settling on its default; Track is pressed; then three frames of one cell come in, each
// molecule found and ringed, the earlier frames' finds left as dots, and the dots joined into tracks.
// The threshold's default is 7.2 times each movie's noise, so it reads as a multiple of the noise; the rest are in
// the app's units.
// the tracker's settings: two of them change a little, once each (Threshold down a notch, then Linking radius up), just
// enough to show they can be set; `to` is where one moves to, and `at` when
const SLIDERS = [
  { label: 'Threshold', unit: '×noise', min: 3, max: 12, keys: [7.2, 10.5, 5, 7.2], digits: 1 },
  { label: 'Spot radius', unit: 'px', min: 1, max: 5, keys: [2.8, 2.1, 3.6, 2.8], digits: 2 },
  { label: 'Linking radius', unit: 'px', min: 1, max: 10, keys: [5, 8, 3, 5], digits: 0 },
  { label: 'Frame gap', unit: 'frames', min: 0, max: 6, keys: [3, 1, 5, 3], digits: 0 },
];
// the columns, sized for the screen's text four in a row (a character about 5.3 units wide): the labels end by 90, a
// short slider, the numbers lined up on their decimal point at DOT (whole part before it, decimals after), the units
const SL = { x: 92, w: 38 };
const DOT = 145;
const UNIT = 163;
/** the line asking for the TRACK key again, under the sliders (w: its width, for the dark box it turns over on) */
const PROMPT = { x: 14, y: 105.6, w: 116, text: 'press TRACK below to run ↓' };
// Track is two presses of the instrument's Track key. The first shows the settings: each slider is tried up and down
// and set back, and once they settle (SETTLED) the screen asks for the key again (PROMPT_AT) and waits. The second
// runs them: the ask turns over at PRESS, as the key goes down, then the frames come
const SETTLED = 0.3 + 3 * 0.12 + 1.6;
const PROMPT_AT = SETTLED + 0.2;
const PRESS = 0.1;
// the settings fade out (OUT to OUT + 0.25), the screen stays empty a moment, then the cell fades in (0.3 s) and frame
// 1 comes: one after the other, never both on screen
const OUT = PRESS + 0.6;
const FRAME0 = OUT + 0.25 + 0.15 + 0.3;
const FRAME_EVERY = 0.95;
const LINK_AT = FRAME0 + 3 * FRAME_EVERY + 0.15;
// the settings the tracks are made with: the sliders try each up and down, then set it back to these
const THRESHOLD = SLIDERS[0].keys[0];
const LINK = SLIDERS[2].keys[0];
/** a pixel of the movie, in the screen's units: the linking radius drawn round a spot is LINK of them */
const PX = 2.8;
// the heading's first line changes over once the tracks are linked
const HEAD_OUT = LINK_AT + 0.3;
/** Track plays slower than the other steps (0.85 of its original pace): its settings and frames carry text to be read */
const TRACK_PACE = 0.85;
/** Track's time on screen, given (like every step's) at the original pace of PACE: its finished frame held 1.6 s */
const TRACK_RUN = r2(((LINK_AT + 0.9 + 1.6) * TRACK_PACE) / PACE);

function Slider({ s, i, y, set = false }: { s: (typeof SLIDERS)[number]; i: number; y: number; /** already set: it rests on its value */ set?: boolean }) {
  const sec = useSec(TRACK_PACE);
  const v = useMotionValue(s.keys[0]);
  const whole = useTransform(v, (x) => x.toFixed(s.digits).split('.')[0]);
  const decimals = useTransform(v, (x) => (s.digits ? `.${x.toFixed(s.digits).split('.')[1]}` : ''));
  const knob = useTransform(v, (x) => SL.x + ((x - s.min) / (s.max - s.min)) * SL.w);
  // each setting is tried up and down and set back, one a moment after the other
  useEffect(() => {
    if (set) return;
    const a = animate(v, s.keys, { duration: sec(1.6), delay: sec(0.3 + i * 0.12), times: [0, 0.35, 0.7, 1], ease: 'easeInOut' });
    return () => a.stop();
  }, [v, s.keys, i, sec, set]);
  return (
    <g style={MONO}>
      <text x="14" y={y + 2.5} fill={INK}>
        {s.label}
      </text>
      <line x1={SL.x} y1={y} x2={SL.x + SL.w} y2={y} stroke={INK} strokeWidth="0.8" />
      <m.rect x="-1.5" y={y - 3.5} width="3" height="7" fill={BRIGHT} style={{ x: knob }} />
      <m.text x={DOT} y={y + 2.5} fill={BRIGHT} textAnchor="end">
        {whole}
      </m.text>
      <m.text x={DOT} y={y + 2.5} fill={BRIGHT}>
        {decimals}
      </m.text>
      <text x={UNIT} y={y + 2.5} fill={INK}>
        {s.unit}
      </text>
    </g>
  );
}

// one cell, its molecules in three frames: where each one is in frame 1, 2 and 3
const TRACK_CELL = { x: 24, y: 48, w: 152, h: 52 };
const MOVES = [
  [[50, 66], [58, 76], [66, 70]],
  [[86, 82], [80, 72], [90, 66]],
  [[114, 64], [122, 72], [116, 82]],
  [[148, 76], [140, 84], [152, 86]],
];
// the camera's noise, over the frame between the legend and the filmstrip
const TRACK_SPECKLE = Array.from({ length: 100 }, (_, i) => ({ x: r2(8 + (jitter(i * 2 + 1) + 0.5) * 184), y: r2(42 + (jitter(i * 2 + 2) + 0.5) * 58) }));

// The filmstrip, bottom left, as a video editor shows a movie's frames: the three frames in a row between rows of
// sprocket holes, each with its molecules as dots, and a window on the frame being shown that slides on to the next
// as the movie plays. When the tracks are drawn, it widens over all three, as linking joins finds across frames.
const STRIP = { x: 12, y: 104, fw: 16, fh: 11, gap: 2 };
const frameX = (f: number) => STRIP.x + 2 + f * (STRIP.fw + STRIP.gap);
const STRIP_W = 3 * STRIP.fw + 2 * STRIP.gap + 4;
const inFrame = (f: number, [x, y]: number[]) => [r2(frameX(f) + 1 + ((x - TRACK_CELL.x) / TRACK_CELL.w) * (STRIP.fw - 2)), r2(STRIP.y + 3 + ((y - TRACK_CELL.y) / TRACK_CELL.h) * (STRIP.fh - 2))];

function Filmstrip() {
  const sec = useSec(TRACK_PACE);
  const at = (t: number) => t - FRAME0;
  const span = at(LINK_AT) + 0.4;
  const win = (f: number) => frameX(f) - 1.5;
  return (
    <m.g initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: sec(FRAME0 - 0.3), duration: sec(0.3) }}>
      <rect x={STRIP.x} y={STRIP.y - 2} width={STRIP_W} height={STRIP.fh + 4 + 4} rx="1" fill="var(--ill-fill)" />
      {/* the sprocket holes */}
      {Array.from({ length: 13 }, (_, i) => (
        <g key={i} fill="var(--ill-ground)">
          <rect x={STRIP.x + 1.5 + i * 4.1} y={STRIP.y - 1.2} width="1.8" height="1.4" />
          <rect x={STRIP.x + 1.5 + i * 4.1} y={STRIP.y + STRIP.fh + 3.8} width="1.8" height="1.4" />
        </g>
      ))}
      {[0, 1, 2].map((f) => (
        <g key={f}>
          <rect x={frameX(f)} y={STRIP.y + 1} width={STRIP.fw} height={STRIP.fh} fill="var(--ill-ground)" stroke={INK} strokeWidth="0.4" />
          {MOVES.map((mv, i) => {
            const [x, y] = inFrame(f, mv[f]);
            return <circle key={i} cx={x} cy={y} r="0.7" fill={INK} />;
          })}
        </g>
      ))}
      {/* the window on the frame being shown */}
      <m.rect
        y={STRIP.y - 0.5}
        height={STRIP.fh + 3}
        rx="1"
        fill="none"
        stroke={BRIGHT}
        strokeWidth="1.2"
        initial={{ x: win(0), width: STRIP.fw + 3 }}
        animate={{ x: [win(0), win(0), win(1), win(1), win(2), win(2), win(0)], width: [19, 19, 19, 19, 19, 19, STRIP_W - 1] }}
        transition={{
          delay: sec(FRAME0),
          duration: sec(span),
          ease: 'easeInOut',
          times: [0, FRAME_EVERY - 0.25, FRAME_EVERY, 2 * FRAME_EVERY - 0.25, 2 * FRAME_EVERY, at(LINK_AT), span].map((t) => r2(t / span)),
        }}
      />
    </m.g>
  );
}

/** Track's first press: the settings, tried and set, then a line asking for the key again; it waits there */
function TrackSettings() {
  const sec = useSec(TRACK_PACE);
  return (
    <>
      <g style={MONO} fontSize="6.4">
        <m.text x="12" y="16" fill={BRIGHT} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: sec(0.4) }}>
          Detect & link
        </m.text>
        <m.text x="12" y="25" fill={INK} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: sec(0.4) }}>
          TrackMate · condition 1
        </m.text>
      </g>
      {SLIDERS.map((s, i) => (
        <Slider key={s.label} s={s} i={i} y={42 + i * 13} />
      ))}
      {/* the screen's ask, where the app's own button would be: the key to press is the instrument's TRACK key below,
          whose light blinks. The app's button is left out, so that TRACK names one thing */}
      <m.text x={PROMPT.x} y={PROMPT.y} fill={INK} style={MONO} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: sec(PROMPT_AT), duration: sec(0.4) }}>
        {PROMPT.text}
      </m.text>
    </>
  );
}

/** Track's second press: the settings as they were left, the drawn button pressed, then the frames, found and linked */
function Track() {
  const sec = useSec(TRACK_PACE);
  return (
    <>
      {/* the settings, then away */}
      <m.g initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ delay: sec(OUT), duration: sec(0.25) }}>
        <text x="12" y="25" fill={INK} style={MONO} fontSize="6.4">
          TrackMate · condition 1
        </text>
        {SLIDERS.map((s, i) => (
          <Slider key={s.label} s={s} i={i} y={42 + i * 13} set />
        ))}
        {/* the ask, answered: it turns over (light on dark) as the key is pressed */}
        <m.rect x={PROMPT.x - 2} y={PROMPT.y - 7.8} width={PROMPT.w + 4} height="10.4" fill={INK} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: sec(PRESS), duration: sec(0.1) }} />
        <m.text x={PROMPT.x} y={PROMPT.y} style={MONO} initial={{ fill: 'var(--ill-line)' }} animate={{ fill: 'var(--ill-ground)' }} transition={{ delay: sec(PRESS), duration: sec(0.1) }}>
          {PROMPT.text}
        </m.text>
      </m.g>
      {/* the movie: one cell in a noisy frame */}
      <m.g initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: sec(FRAME0 - 0.3), duration: sec(0.3) }}>
        <rect x={TRACK_CELL.x} y={TRACK_CELL.y} width={TRACK_CELL.w} height={TRACK_CELL.h} rx={TRACK_CELL.h / 2} fill="var(--ill-fill)" opacity="0.9" />
        {TRACK_SPECKLE.map((s, i) => (
          <circle key={i} cx={s.x} cy={s.y} r="0.55" fill={INK} opacity="0.35" />
        ))}
      </m.g>
      <defs>
        <radialGradient id="sm-track-spot">
          <stop offset="0" stopColor="var(--ill-line)" stopOpacity="0.95" />
          <stop offset="0.45" stopColor="var(--ill-line)" stopOpacity="0.55" />
          <stop offset="1" stopColor="var(--ill-line)" stopOpacity="0" />
        </radialGradient>
      </defs>
      {[0, 1, 2].map((f) => {
        const t0 = FRAME0 + f * FRAME_EVERY;
        const last = f === 2;
        // a frame's spots and rings stay until the next frame comes; its finds stay on as dots
        const out = last ? {} : { opacity: [0, 1, 1, 0] };
        const outT = last ? undefined : { delay: sec(t0), duration: sec(FRAME_EVERY + 0.1), times: [0, 0.15, 0.85, 1] };
        return (
          <g key={f}>
            {MOVES.map((mv, i) => {
              const [x, y] = mv[f];
              return (
                <g key={i}>
                  <m.circle cx={x} cy={y} r="5.5" fill="url(#sm-track-spot)" initial={{ opacity: 0 }} animate={last ? { opacity: 1 } : out} transition={last ? { delay: sec(t0), duration: sec(0.15) } : outT} />
                  <m.circle cx={x} cy={y} fill="none" stroke={BRIGHT} strokeWidth="1.1" initial={{ opacity: 0, r: 12 }} animate={last ? { opacity: 1, r: 6.5 } : { ...out, r: 6.5 }} transition={last ? { delay: sec(t0 + 0.15 + i * 0.06), duration: sec(0.3) } : { ...outT, r: { delay: sec(t0 + 0.15 + i * 0.06), duration: sec(0.3) } }} />
                  {/* the linking radius round each find, as the next frame comes: the spot it is joined to must
                      fall inside it */}
                  {last ? null : (
                    <m.circle
                      cx={x}
                      cy={y}
                      r={LINK * PX}
                      fill="none"
                      stroke={INK}
                      strokeWidth="0.6"
                      strokeDasharray="1.6 1.6"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: [0, 0.7, 0.7, 0] }}
                      transition={{ delay: sec(t0 + FRAME_EVERY * 0.55), duration: sec(FRAME_EVERY * 1.05), times: [0, 0.2, 0.75, 1] }}
                    />
                  )}
                  {last ? null : <m.circle cx={x} cy={y} r="1.4" fill={BRIGHT} initial={{ opacity: 0 }} animate={{ opacity: 0.85 }} transition={{ delay: sec(t0 + FRAME_EVERY), duration: sec(0.15) }} />}
                </g>
              );
            })}
            <m.text x="186" y="114" fill={INK} textAnchor="end" style={MONO} initial={{ opacity: 0 }} animate={{ opacity: [0, 1, 1, 0] }} transition={last ? { delay: sec(t0), duration: sec(LINK_AT - t0 + 0.2), times: [0, 0.1, 0.85, 1] } : outT}>
              {`frame ${f + 1} of 3`}
            </m.text>
          </g>
        );
      })}
      {/* the finds, joined from frame to frame */}
      {MOVES.map((mv, i) => (
        <m.path key={i} d={mv.map(([x, y], k) => `${k ? 'L' : 'M'}${x} ${y}`).join(' ')} fill="none" stroke={BRIGHT} strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" initial={{ pathLength: 0, opacity: 0 }} animate={{ pathLength: 1, opacity: 1 }} transition={{ delay: sec(LINK_AT + i * 0.08), duration: sec(0.6), opacity: { delay: sec(LINK_AT + i * 0.08), duration: sec(0.01) } }} />
      ))}
      <Filmstrip />
      <m.text x="186" y="114" fill={INK} textAnchor="end" style={MONO} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: sec(LINK_AT + 0.2), duration: sec(0.2) }}>
        frames 1–3
      </m.text>
      {/* the heading: the page's name while it works, then what it found. Its second line names the tracker over the
          settings, then the settings used, which rise into it as their panel goes, and stay with the tracks they made */}
      <g style={MONO} fontSize="6.4">
        <m.text x="12" y="16" fill={BRIGHT} initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ delay: sec(HEAD_OUT), duration: sec(0.3) }}>
          Detect & link
        </m.text>
        <m.text x="12" y="16" fill={BRIGHT} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: sec(HEAD_OUT + 0.3), duration: sec(0.3) }}>
          {`Track · ${MOVES.length} tracks, 3 frames`}
        </m.text>
        <m.text x="12" y="25" fill={INK} initial={{ opacity: 0, y: 22 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: sec(OUT), duration: sec(0.5), ease: [0.45, 0, 0.25, 1] }}>
          {`threshold ${THRESHOLD}× · link ${LINK} px`}
        </m.text>
      </g>
    </>
  );
}

/* ---------- Simulated data ---------- */

// The app's example "A two-state binder", condition wild type: a bound population (D 0, in the nucleoid) and a free
// one (D 1 µm²/s, anywhere in the cell), exchanging at 2 per s, 30 % bound.

// Recipe: the truth declared, a row at a time, and the cell filling with what each row says: the bound molecules
// pinned in the nucleoid, the free ones wandering the cell; then switching, one molecule binding and one letting go.
const RECIPE = [
  { cols: ['bound', 'D 0 µm²/s', '30 %', 'nucleoid'], at: 0.4 },
  { cols: ['free', 'D 1 µm²/s', '70 %', 'whole cell'], at: 1.3 },
];
const RECIPE_X = [12, 44, 96, 124];
const SWITCH_AT = 2.3;
const R_CELL = { x: 30, y: 72, w: 140, h: 40 };
const R_NUC = { cx: 100, cy: 92, rx: 34, ry: 10 };
const R_BOUND = [
  [80, 90],
  [100, 95],
  [118, 89],
];
// each free molecule's wander: three places it drifts between
const R_FREE = [
  [[42, 84], [48, 92], [44, 98]],
  [[60, 100], [66, 94], [58, 90]],
  [[126, 102], [132, 96], [124, 98]],
  [[140, 82], [148, 88], [144, 94]],
  [[156, 96], [150, 100], [158, 90]],
  [[110, 80], [118, 78], [124, 80]],
];

// switching: a free molecule drifts into the nucleoid and is held (hollow, then filled), and the third bound one lets
// go and leaves it (filled, then hollow)
const BINDS = { from: [74, 80], to: [92, 90] };
const LEAVES = { from: R_BOUND[2], to: [140, 77] };
const MOVE = { delay: SWITCH_AT + 0.3, duration: 1.2 };

function Recipe() {
  const sec = useSec(PACE);
  return (
    <>
      <Legend first="Recipe" second="a two-state binder · wild type" at={0} />
      {RECIPE.map((row, j) =>
        row.cols.map((c, i) => (
          <m.text key={`${j}${i}`} x={RECIPE_X[i]} y={40 + j * 11} fill={i ? BRIGHT : INK} style={MONO} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: sec(row.at + i * 0.14), duration: sec(0.15) }}>
            {c}
          </m.text>
        )),
      )}
      <m.text x="12" y="62" fill={BRIGHT} style={MONO} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: sec(SWITCH_AT), duration: sec(0.2) }}>
        exchanging at 2 per s
      </m.text>
      {/* the cell, and its molecules as the rows declare them */}
      <rect x={R_CELL.x} y={R_CELL.y} width={R_CELL.w} height={R_CELL.h} rx={R_CELL.h / 2} fill="var(--ill-fill)" stroke={INK} strokeWidth="1" />
      <ellipse cx={R_NUC.cx} cy={R_NUC.cy} rx={R_NUC.rx} ry={R_NUC.ry} fill="none" stroke={INK} strokeWidth="0.6" strokeDasharray="2 2" />
      {R_BOUND.slice(0, 2).map(([x, y], i) => (
        <m.circle key={i} cx={x} cy={y} r="2" fill={BRIGHT} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: sec(RECIPE[0].at + 0.5 + i * 0.1), duration: sec(0.3) }} />
      ))}
      {/* the one that lets go: held, then out of the nucleoid, free */}
      <m.circle r="2" fill={BRIGHT} initial={{ opacity: 0, cx: LEAVES.from[0], cy: LEAVES.from[1] }} animate={{ opacity: [0, 1, 1, 0], cx: [LEAVES.from[0], LEAVES.from[0], LEAVES.to[0], LEAVES.to[0]], cy: [LEAVES.from[1], LEAVES.from[1], LEAVES.to[1], LEAVES.to[1]] }} transition={{ delay: sec(RECIPE[0].at + 0.7), duration: sec(MOVE.delay + MOVE.duration - RECIPE[0].at - 0.7), times: [0, 0.1, 0.9, 1] }} />
      <m.circle cx={LEAVES.to[0]} cy={LEAVES.to[1]} r="2" fill="var(--ill-ground)" stroke={INK} strokeWidth="1" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: sec(MOVE.delay + MOVE.duration - 0.1), duration: sec(0.15) }} />
      {R_FREE.map((pts, i) => (
        <m.circle
          key={i}
          r="2"
          fill="var(--ill-ground)"
          stroke={INK}
          strokeWidth="1"
          initial={{ opacity: 0, cx: pts[0][0], cy: pts[0][1] }}
          animate={{ opacity: 1, cx: [...pts.map((p) => p[0]), pts[0][0]], cy: [...pts.map((p) => p[1]), pts[0][1]] }}
          transition={{ opacity: { delay: sec(RECIPE[1].at + 0.5 + i * 0.07), duration: sec(0.25) }, cx: { delay: sec(RECIPE[1].at + 0.6), duration: sec(3), ease: 'easeInOut' }, cy: { delay: sec(RECIPE[1].at + 0.6), duration: sec(3), ease: 'easeInOut' } }}
        />
      ))}
      {/* the one that binds: free, then into the nucleoid, held */}
      <m.circle r="2" fill="var(--ill-ground)" stroke={INK} strokeWidth="1" initial={{ opacity: 0, cx: BINDS.from[0], cy: BINDS.from[1] }} animate={{ opacity: [0, 1, 1, 0], cx: [BINDS.from[0], BINDS.from[0], BINDS.to[0], BINDS.to[0]], cy: [BINDS.from[1], BINDS.from[1], BINDS.to[1], BINDS.to[1]] }} transition={{ delay: sec(RECIPE[1].at + 0.6), duration: sec(MOVE.delay + MOVE.duration - RECIPE[1].at - 0.6), times: [0, 0.1, 0.9, 1] }} />
      <m.circle cx={BINDS.to[0]} cy={BINDS.to[1]} r="2" fill={BRIGHT} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: sec(MOVE.delay + MOVE.duration - 0.1), duration: sec(0.15) }} />
    </>
  );
}

// Build: the progress card counts the replicates as the set's folder fills: the recipe, the condition's track files
// (3 replicates of 10 movies: series001 to series030), and last the truth, written beside them.
const BUILD_FILES = 30;
const BUILD_FROM = 0.4;
const BUILD_FOR = 2.4;
const TREE = [
  { text: 'two-state binder/', indent: 0, at: 0.2 },
  { text: 'recipe.json', indent: 1, at: 0.3 },
  { text: 'wild type/', indent: 1, at: 0.4 },
  { text: 'trackmate/', indent: 2, at: 0.45 },
];

function Build() {
  const sec = useSec(PACE);
  const n = useMotionValue(0);
  const files = useTransform(n, (v) => {
    const k = Math.max(1, Math.round(v));
    return k === 1 ? 'series001.xml' : `series001–${String(k).padStart(3, '0')}.xml`;
  });
  const replicate = useTransform(n, (v) => `replicate ${Math.min(3, Math.max(1, Math.ceil(v / 10)))} of 3`);
  const bar = useTransform(n, (v) => r2((v / BUILD_FILES) * 176));
  useEffect(() => {
    const a = animate(n, BUILD_FILES, { delay: sec(BUILD_FROM), duration: sec(BUILD_FOR), ease: 'linear' });
    return () => a.stop();
  }, [n, sec]);
  const done = BUILD_FROM + BUILD_FOR;
  return (
    <>
      <g style={MONO}>
        <text x="12" y="16" fill={BRIGHT}>
          Building the set
        </text>
        <m.text x="12" y="25" fill={INK} animate={{ opacity: [1, 1, 0] }} transition={{ duration: sec(done + 0.1), times: [0, 0.97, 1] }}>
          {replicate}
        </m.text>
        <m.text x="12" y="25" fill={INK} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: sec(done + 0.1), duration: sec(0.2) }}>
          3 of 3 replicates
        </m.text>
      </g>
      {/* the progress bar */}
      <rect x="12" y="31" width="176" height="5" fill="none" stroke={INK} strokeWidth="0.7" />
      <m.rect x="12" y="31" height="5" fill={BRIGHT} style={{ width: bar }} />
      {/* the set's folder */}
      <g style={MONO}>
        {TREE.map((t, i) => (
          <m.text key={t.text} x={12 + t.indent * 8} y={50 + i * 10} fill={t.indent ? INK : BRIGHT} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: sec(t.at), duration: sec(0.2) }}>
            {t.text}
          </m.text>
        ))}
        <m.text x={12 + 3 * 8} y="90" fill={BRIGHT} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: sec(BUILD_FROM), duration: sec(0.15) }}>
          {files}
        </m.text>
        <m.text x={12 + 8} y="100" fill={BRIGHT} initial={{ opacity: 0, x: -4 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: sec(done + 0.15), duration: sec(0.3) }}>
          truth/
        </m.text>
        <m.text x="188" y="117" fill={BRIGHT} textAnchor="end" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: sec(done + 0.5), duration: sec(0.3) }}>
          Built: two-state binder
        </m.text>
      </g>
    </>
  );
}

// Compare: what was declared (an outline) and what the analysis reads back (filled), for each population's share and
// the free population's D. A real run (7 Dec 2026, SMTracker 3.0.2): the example built as tracks with the generator's
// defaults, then fitted as the SQD section's Run does by default (two populations, step weighting, one D shared by the
// condition's replicates, lag 1); the shares are the three replicates' mean (32.5, 34.2 and 31.2 % bound; the truth
// counted 32.0 % of the steps bound). The free D reads 0.56 for a declared 1.0, as a free molecule's apparent D does in
// a cell about 1 µm wide at 20 ms frames: the shares are the readout, the D is apparent. (Until 7 Dec the numbers here
// were made up: 29.4, 70.6 and 0.98.)
const COMPARE = [
  { name: 'bound', truth: 30, fit: 32.6, of: 100, text: (v: number) => `${v.toFixed(1)} %` },
  { name: 'free', truth: 70, fit: 67.4, of: 100, text: (v: number) => `${v.toFixed(1)} %` },
  { name: 'free D', truth: 1, fit: 0.56, of: 1.8, text: (v: number) => `${v.toFixed(2)} µm²/s` },
];
const BAR_X = 52;
const BAR_W = 128;

function Compare() {
  const sec = useSec(PACE);
  return (
    <>
      {COMPARE.map((s, i) => {
        const y = 37 + i * 24;
        const w = (v: number) => r2((v / s.of) * BAR_W);
        return (
          <g key={s.name} style={MONO}>
            <text x="12" y={y + 9} fill={INK}>
              {s.name}
            </text>
            <m.rect x={BAR_X} y={y} height="6" fill="none" stroke={INK} strokeWidth="0.8" initial={{ width: 0 }} animate={{ width: w(s.truth) }} transition={{ delay: sec(0.3 + i * 0.15), duration: sec(0.7) }} />
            <m.rect x={BAR_X} y={y + 9} height="6" fill={BRIGHT} initial={{ width: 0 }} animate={{ width: w(s.fit) }} transition={{ delay: sec(1.2 + i * 0.15), duration: sec(0.7) }} />
            <m.text x={r2(BAR_X + w(s.truth) + 4)} y={y + 6} fill={INK} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: sec(1 + i * 0.15), duration: sec(0.3) }}>
              {s.text(s.truth)}
            </m.text>
            <m.text x={r2(BAR_X + w(s.fit) + 4)} y={y + 15} fill={BRIGHT} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: sec(1.9 + i * 0.15), duration: sec(0.3) }}>
              {s.text(s.fit)}
            </m.text>
          </g>
        );
      })}
      <Legend first="Compare" second="the analysis against the truth" at={2.3} />
      {/* the key to the bars, beneath them: the truth declared in the recipe, outlined; what the analysis reads back
          from the built set, filled */}
      <m.g style={MONO} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: sec(2.3), duration: sec(0.4) }}>
        <rect x="12.4" y="109.4" width="8" height="5" fill="none" stroke={INK} strokeWidth="0.8" />
        <text x="24" y="114.5" fill={INK}>
          declared truth
        </text>
        <rect x="110" y="109" width="8" height="5.8" fill={BRIGHT} />
        <text x="121.6" y="114.5" fill={BRIGHT}>
          analysis fit
        </text>
      </m.g>
    </>
  );
}

/* ---------- the steps, one after another ---------- */

/** how long a step runs before the next, unless its instrument gives its own */
const RUN = 3.8;

/**
 * Steps on an instrument's screen, each building up as it runs, then the next. `from`: the one to start with (the one
 * pressed on the instrument's keys; remount to start again from another). `onShow` hears which is on screen.
 */
function StepsDemo({
  steps,
  names,
  runs,
  playing,
  still = true,
  from = 0,
  count = Infinity,
  onShow,
  onDone,
}: {
  steps: ComponentType[];
  names: readonly string[];
  /** each step's time on screen, in s at the original pace (default RUN; played at PACE) */
  runs?: readonly number[];
  playing: boolean;
  /** not playing for good (reduced motion): it shows the finished step; otherwise the screen waits empty */
  still?: boolean;
  from?: number;
  /** how many steps to play, from `from`, before it rests on the last one finished (Infinity: for as long as it plays) */
  count?: number;
  onShow?: (i: number) => void;
  /** hears when the `count` steps have played */
  onDone?: () => void;
}) {
  const [n, setN] = useState(0);
  const k = (from + (playing ? n : 0)) % steps.length;
  // the next step comes when this one's time is up, until `count` have played; then it says it is done
  const run = runs?.[k] ?? RUN;
  useEffect(() => {
    if (!playing) return;
    const last = n >= count - 1;
    if (last && !onDone) return;
    const id = setTimeout(() => (last ? onDone?.() : setN((x) => x + 1)), sec(run) * 1000);
    return () => clearTimeout(id);
  }, [playing, n, run, count, onDone]);
  useEffect(() => onShow?.(k), [k, onShow]);
  const Step = steps[k];
  return (
    <div className="relative size-full">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet" className="sm-redraw absolute inset-[4%] h-[92%] w-[92%] overflow-visible" role="img" aria-label={names[k]}>
        <g>
          {playing ? (
            <Step key={n} />
          ) : still ? (
            <Still>
              <Step key="still" />
            </Still>
          ) : null}
        </g>
      </svg>
    </div>
  );
}

export const TRACKING_STEPS = ['Crop', 'Calibrate', 'Track'] as const;
/** the pages of Image preparation + Tracking the keys stand for, for screen readers */
export const TRACKING_PAGES = ['Movies & crop', 'Calibration & save', 'Detect & link, then Track'] as const;
export const SIMULATED_STEPS = ['Recipe', 'Build', 'Compare'] as const;
const TRACKING_NAMES = ['Movies & crop: the frames worth tracking kept', 'Calibration & save: the pixel size, frame interval and optics entered and saved', 'Detect & link: the tracker set, then three frames of a cell tracked'];
const SIMULATED_NAMES = ['Recipe: a bound and a free population declared, and the cell filling with them', 'Build: the set written, replicate by replicate, with its truth beside it', 'Compare: each share and the free D as declared and as the analysis reads them back'];

type DemoProps = { playing: boolean; still?: boolean; from?: number; count?: number; onShow?: (i: number) => void; onDone?: () => void };

/** `waiting`: Track shows its settings and waits for the key again (its first press); otherwise it runs them */
export const TrackingDemo = memo(function TrackingDemo({ waiting = false, ...p }: DemoProps & { waiting?: boolean }) {
  return <StepsDemo steps={[Crop, Calibrate, waiting ? TrackSettings : Track]} names={TRACKING_NAMES} runs={[3.3, 4.4, TRACK_RUN]} {...p} />;
});
export const SimulatedDemo = memo(function SimulatedDemo(p: DemoProps) {
  return <StepsDemo steps={[Recipe, Build, Compare]} names={SIMULATED_NAMES} runs={[4.6, 4.4, 4.4]} {...p} />;
});
