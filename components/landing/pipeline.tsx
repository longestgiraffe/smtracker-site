'use client';

// The small live demos of chapter 1's "From start to finish" and the panels that zoom into it: track
// playback, the four outline edits (draw, split, merge, bend, each with a cursor doing it), and a loop
// through the analyses. All are drawn from the same sample tracks (lib/sample-tracks.ts) in the
// Illustrations board's style. Each loops only while `playing`; otherwise it shows its finished frame,
// which is also what reduced motion gets.

import { memo, useEffect, useState, type CSSProperties } from 'react';
import { animate, easeInOut, easeOut, useMotionValue, useTransform, type MotionValue } from 'motion/react';
import * as m from 'motion/react-m';
import { FIELD, cells, dHistogram, jumpHistogram, msdCurves, tracks } from '@/lib/sample-tracks';
import type { PhaseShape } from '@/components/landing/phase-image';
import { Still, useSec } from '@/components/landing/demo-still';

/**
 * A 0..1 clock that runs round every `seconds` while playing, and otherwise rests at `rest`: 1, the finished frame
 * (a still picture, under reduced motion), or 0, the first frame (a demo waiting to start, so it starts from where it
 * already stands, never jumping back from its end). `rounds`: how many times it goes round before it stops at 1, the
 * finished frame (Infinity: for as long as it plays).
 */
function useLoop(seconds: number, playing: boolean, offset = 0, rest = 1, rounds = Infinity) {
  // starts where it will play from, so a demo never flashes its finished frame first
  const t = useMotionValue(playing ? offset : rest);
  useEffect(() => {
    if (!playing) {
      t.set(rest);
      return;
    }
    t.set(offset);
    const first = animate(t, 1, { duration: seconds * (1 - offset), ease: 'linear' });
    let loop: ReturnType<typeof animate> | undefined;
    first.then(() => {
      if (rounds <= 1) return;
      t.set(0);
      loop = animate(t, [0, 1], { duration: seconds, ease: 'linear', repeat: rounds - 2 });
    });
    return () => {
      first.stop();
      loop?.stop();
    };
  }, [playing, seconds, offset, rest, rounds, t]);
  return t;
}

const clamp = { clamp: true } as const;
// The outline edits' motions speed up and slow down, as a hand on a mouse does, rather than starting and stopping
// at full speed: a move (the cursor, an edge it drags, a cut) eases in and out; something appearing eases out.
const move = { clamp: true, ease: easeInOut } as const;
const appear = { clamp: true, ease: easeOut } as const;

/* ---------- track playback ---------- */

function PlayTrack({ tr, t }: { tr: (typeof tracks)[number]; t: MotionValue<number> }) {
  // the track grows with the movie, its spot at the head; the last fifth of the loop holds the full tracks
  const shown = useTransform(t, [0, 0.8], [0.02, 1], clamp);
  const n = tr.pts.length - 1;
  const cx = useTransform(shown, (v) => tr.pts[Math.round(v * n)][0]);
  const cy = useTransform(shown, (v) => tr.pts[Math.round(v * n)][1]);
  return (
    <g>
      <m.path d={tr.d} fill="none" stroke="var(--ill-track)" strokeWidth="1.75" strokeLinejoin="round" strokeLinecap="round" style={{ pathLength: shown }} />
      <m.circle cx={cx} cy={cy} r="7" fill="var(--ill-grid)" />
      <m.circle cx={cx} cy={cy} r="3.5" fill="var(--ill-track)" />
    </g>
  );
}

/** The sample movie: three cells, and the tracks playing back over it. `scrubber` adds the timeline. */
function PlaybackDemoView({ playing, scrubber = false }: { playing: boolean; scrubber?: boolean }) {
  const t = useLoop(6, playing);
  const head = useTransform(t, [0, 0.8], ['0%', '100%'], clamp);
  return (
    <div className="flex size-full flex-col gap-[3%]">
      <svg viewBox={`0 0 ${FIELD.w} ${FIELD.h}`} className="sm-redraw min-h-0 w-full flex-1" role="img" aria-label="Sample tracks drawn as they are linked in three cells">
        {cells.map((c, i) => (
          <rect
            key={i}
            x={c.cx - c.len / 2}
            y={c.cy - c.w / 2}
            width={c.len}
            height={c.w}
            rx={c.w / 2}
            transform={`rotate(${c.angDeg} ${c.cx} ${c.cy})`}
            fill="var(--ill-fill)"
            stroke="var(--ill-line)"
            strokeWidth="1.5"
          />
        ))}
        {tracks.map((tr, i) => (
          <PlayTrack key={i} tr={tr} t={t} />
        ))}
      </svg>
      {scrubber ? (
        <div className="flex items-center gap-2" aria-hidden="true">
          <svg viewBox="0 0 10 10" className="size-2.5 shrink-0 fill-(--ill-track)">
            <path d="M1 0.5 9 5 1 9.5Z" />
          </svg>
          <div className="relative h-1 flex-1 overflow-hidden rounded-full bg-(--ill-fill)">
            <m.div style={{ width: head }} className="absolute inset-y-0 left-0 rounded-full bg-(--ill-track)" />
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** The sample tracks, finished and still (the Movement card). */
export function FieldStill() {
  return (
    <svg viewBox={`0 0 ${FIELD.w} ${FIELD.h}`} className="size-full" role="img" aria-label="The sample tracks inside three cells">
      {cells.map((c, i) => (
        <rect
          key={i}
          x={c.cx - c.len / 2}
          y={c.cy - c.w / 2}
          width={c.len}
          height={c.w}
          rx={c.w / 2}
          transform={`rotate(${c.angDeg} ${c.cx} ${c.cy})`}
          fill="var(--ill-fill)"
          stroke="var(--ill-line)"
          strokeWidth="1.5"
        />
      ))}
      {tracks.map((tr, i) => (
        <path key={i} d={tr.d} fill="none" stroke="var(--ill-track)" strokeWidth="1.75" strokeLinejoin="round" strokeLinecap="round" />
      ))}
    </svg>
  );
}

/* ---------- cell outlines: four edits, each done by a cursor ---------- */

export type OutlineOp = 'draw' | 'split' | 'merge' | 'bend';
export const OUTLINE_OPS: { op: OutlineOp; name: string; key?: string }[] = [
  { op: 'draw', name: 'Draw', key: 'D' },
  { op: 'split', name: 'Split', key: 'X' },
  { op: 'merge', name: 'Merge' },
  { op: 'bend', name: 'Bend' },
];

const OUT = { fill: 'none', stroke: 'var(--ill-track)', strokeWidth: 1.75 };

// The outline in each edit is the LCD's one ink (the screen's --ill-track), as the readout of an instrument; the app
// itself draws an outline being drawn in orange and a selected one in yellow (smtracker segmentation/editor_gui.py),
// which a one-ink screen shows by its handles and dashes instead.

/** The cells under an edit, as the LCD shows them: plain shapes a shade darker than the screen, no edge of their own
 * (the outline being edited is the only line), each its center line drawn as wide as the cell with round ends. */
function Cells({ shapes }: { shapes: PhaseShape[] }) {
  return (
    <g fill="none" stroke="var(--ill-spot)" strokeOpacity="0.32" strokeLinecap="round" strokeLinejoin="round">
      {shapes.map((c, k) => (
        <path key={k} d={c.line.map(([x, y], j) => `${j ? 'L' : 'M'}${x} ${y}`).join(' ')} strokeWidth={c.w} />
      ))}
    </g>
  );
}
const ROD: PhaseShape[] = [{ line: [[40, 55], [160, 55]], w: 36 }];
const SHAPES: Record<OutlineOp, PhaseShape[]> = {
  draw: ROD,
  // two cells end to end, a dividing pair
  split: [
    { line: [[48, 55], [80, 55]], w: 36 },
    { line: [[120, 55], [152, 55]], w: 36 },
  ],
  // one cell, which the tool had cut in two by mistake
  merge: [{ line: [[40, 55], [160, 55]], w: 36 }],
  // a curved cell: its middle line rises 15 units at the center (the curved outline's edges, rod(23, 57) below)
  bend: [
    {
      line: Array.from({ length: 13 }, (_, k) => {
        const x = 40 + k * 10;
        return [x, 55 - 15 * (0.5 + 0.5 * Math.cos((Math.PI * (x - 100)) / 60))] as [number, number];
      }),
      w: 35,
    },
  ],
};

/** The pointer, its tip at (0, 0), with a ring that pulses when it clicks. */
function Cursor({ x, y, click, show }: { x: MotionValue<number>; y: MotionValue<number>; click: MotionValue<number>; show: MotionValue<number> }) {
  const ringR = useTransform(click, [0, 1], [2, 9], appear);
  const ringO = useTransform(click, [0, 0.2, 1], [0, 0.9, 0], appear);
  return (
    <m.g style={{ x, y, opacity: show }}>
      <m.circle r={ringR} fill="none" stroke="var(--ill-track)" strokeWidth="1.25" style={{ opacity: ringO }} />
      {/* the pointer, at about two thirds of a desktop pointer's size against the screen (with the edit's own 0.82), so it
          sits with the handles */}
      <path
        d="M0 0 L0 13 L3.6 9.8 L6.2 15 L8.4 14 L5.9 8.9 L10.5 8.6 Z"
        transform="scale(0.8)"
        fill="var(--color-fd-foreground)"
        stroke="var(--color-fd-background)"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </m.g>
  );
}

/** A moment in the loop when the cursor clicks: 0 → 1 over a short pulse after `at`. */
const useClick = (t: MotionValue<number>, ...at: number[]) =>
  useTransform(t, (v) => {
    for (const a of at) if (v >= a && v < a + 0.12) return (v - a) / 0.12;
    return 0;
  });

/** Walks the cursor through `stops` ([time, x, y]) and fades it out at the end of the loop. */
function usePath(t: MotionValue<number>, stops: [number, number, number][]) {
  const x = useTransform(t, stops.map((s) => s[0]), stops.map((s) => s[1]), move);
  const y = useTransform(t, stops.map((s) => s[0]), stops.map((s) => s[1 + 1]), move);
  const show = useTransform(t, [0, 0.05, 0.86, 0.95], [0, 1, 1, 0], move);
  return { x, y, show };
}

function Handle({ x, y, on }: { x: number; y: number; on: MotionValue<number> }) {
  return <m.rect x={x - 3.5} y={y - 3.5} width="7" height="7" rx="1.5" fill="var(--ill-paper)" stroke="var(--ill-track)" strokeWidth="1.25" style={{ opacity: on }} />;
}

function DrawEdit({ t }: { t: MotionValue<number> }) {
  // click one pole, drag to the other: the outline grows until it fits the faded cell
  const c = usePath(t, [[0, 150, 98], [0.15, 40, 55], [0.22, 40, 55], [0.6, 160, 55], [1, 160, 55]]);
  const click = useClick(t, 0.17, 0.6);
  // the outline's far end rides with the cursor (the same times and the same easing)
  const width = useTransform(t, [0.22, 0.6], [36, 156], move);
  const drawn = useTransform(t, [0.175, 0.215], [0, 1], appear);
  const end = useTransform(t, [0.6, 0.64], [0, 1], appear);
  return (
    <>
      <Cells shapes={SHAPES.draw} />
      <m.rect x="22" y="37" height="36" rx="18" {...OUT} style={{ width, opacity: drawn }} />
      <Handle x={40} y={55} on={drawn} />
      <Handle x={160} y={55} on={end} />
      <Cursor {...c} click={click} />
    </>
  );
}

function SplitEdit({ t }: { t: MotionValue<number> }) {
  // two cells inside one outline that hugs them both: a click at the waist cuts it in two. The two halves
  // keep the outline's own outer edges (nothing resizes or snaps); only the waist closes up.
  const c = usePath(t, [[0, 160, 98], [0.25, 100, 55], [1, 100, 55]]);
  const click = useClick(t, 0.28);
  const cut = useTransform(t, [0.3, 0.45], [0, 1], move);
  // the cut line exists only while it is being drawn (its round tip would otherwise show as a dot)
  const cutOn = useTransform(t, [0.29, 0.31, 0.48, 0.55], [0, 1, 1, 0], clamp);
  const one = useTransform(t, [0.48, 0.55], [1, 0], move);
  const two = useTransform(t, [0.48, 0.55], [0, 1], move);
  return (
    <>
      <Cells shapes={SHAPES.split} />
      <m.rect x="27" y="34" width="146" height="42" rx="21" {...OUT} style={{ opacity: one }} />
      <m.path d="M100 28 V82" {...OUT} strokeLinecap="round" style={{ pathLength: cut, opacity: cutOn }} />
      <m.g style={{ opacity: two }}>
        <rect x="27" y="34" width="72" height="42" rx="21" {...OUT} />
        <rect x="101" y="34" width="72" height="42" rx="21" {...OUT} />
      </m.g>
      <Cursor {...c} click={click} />
    </>
  );
}

function MergeEdit({ t }: { t: MotionValue<number> }) {
  // one cell cut in two by mistake: click both halves, and they become one outline
  const c = usePath(t, [[0, 100, 100], [0.18, 60, 50], [0.3, 60, 50], [0.42, 140, 50], [1, 140, 50]]);
  const click = useClick(t, 0.2, 0.44);
  const pickA = useTransform(t, [0.2, 0.24], [0, 1], appear);
  const pickB = useTransform(t, [0.44, 0.48], [0, 1], appear);
  const two = useTransform(t, [0.55, 0.62], [1, 0], move);
  const one = useTransform(t, [0.55, 0.62], [0, 1], move);
  const litA = useTransform(pickA, [0, 1], [0, 0.3]);
  const litB = useTransform(pickB, [0, 1], [0, 0.3]);
  return (
    <>
      <Cells shapes={SHAPES.merge} />
      <m.g style={{ opacity: two }}>
        <rect x="19" y="34" width="80" height="42" rx="21" {...OUT} strokeDasharray="5 4" />
        <rect x="101" y="34" width="80" height="42" rx="21" {...OUT} strokeDasharray="5 4" />
        <m.rect x="19" y="34" width="80" height="42" rx="21" fill="var(--ill-spot)" style={{ opacity: litA }} />
        <m.rect x="101" y="34" width="80" height="42" rx="21" fill="var(--ill-spot)" style={{ opacity: litB }} />
      </m.g>
      <m.rect x="19" y="34" width="162" height="42" rx="21" {...OUT} style={{ opacity: one }} />
      <Cursor {...c} click={click} />
    </>
  );
}

// A rod-shaped outline whose top and bottom edges bend on their own: each edge leaves its end caps level
// (so there is no kink) and passes through its own midpoint (`top`, `bot`: the y of each edge's middle).
const rod = (top: number, bot: number) =>
  `M40 37 C64 37 76 ${top} 100 ${top} C124 ${top} 136 37 160 37 A18 18 0 0 1 160 73 ` +
  `C136 73 124 ${bot} 100 ${bot} C76 ${bot} 64 73 40 73 A18 18 0 0 1 40 37 Z`;

function BendEdit({ t }: { t: MotionValue<number> }) {
  // A curved cell and a straight outline. The outline bends one edge at a time, as in the editor: the
  // cursor grabs the top edge's handle and pulls it up, then the bottom edge's, until the outline fits.
  const c = usePath(t, [
    [0, 165, 100],
    [0.12, 100, 37],
    [0.16, 100, 37],
    [0.38, 100, 23],
    [0.48, 100, 73],
    [0.52, 100, 73],
    [0.76, 100, 57],
    [1, 100, 57],
  ]);
  const click = useClick(t, 0.13, 0.49);
  // the edges ride with the cursor that drags them (the same times and the same easing)
  const top = useTransform(t, [0.16, 0.38], [37, 23], move);
  const bot = useTransform(t, [0.52, 0.76], [73, 57], move);
  const d = useTransform([top, bot], ([a, b]: number[]) => rod(a, b));
  const handleOn = useTransform(t, [0.05, 0.1, 0.8, 0.84], [0, 1, 1, 0], move);
  const topY = useTransform(top, (v) => v - 3.5);
  const botY = useTransform(bot, (v) => v - 3.5);
  return (
    <>
      <Cells shapes={SHAPES.bend} />
      <m.path d={d} {...OUT} strokeLinejoin="round" />
      {/* the two edge handles, riding on the edges they move */}
      <m.rect x="96.5" y={topY} width="7" height="7" rx="1.5" fill="var(--ill-paper)" stroke="var(--ill-track)" strokeWidth="1.25" style={{ opacity: handleOn }} />
      <m.rect x="96.5" y={botY} width="7" height="7" rx="1.5" fill="var(--ill-paper)" stroke="var(--ill-track)" strokeWidth="1.25" style={{ opacity: handleOn }} />
      <Cursor {...c} click={click} />
    </>
  );
}

const EDITS = { draw: DrawEdit, split: SplitEdit, merge: MergeEdit, bend: BendEdit };

/** what each edit did, for the screen's legend, and when in its loop it is done (the legend's line fades in then) */
const EDIT_RESULT: Record<OutlineOp, { text: string; done: number }> = {
  draw: { text: 'Cell 1 drawn', done: 0.62 },
  split: { text: 'Cell 2 split in two', done: 0.55 },
  merge: { text: 'Cells 3 and 4 merged', done: 0.62 },
  bend: { text: 'Cell 5 bent', done: 0.76 },
};

/* ---------- the instrument's story: one cell, edited four times ---------- */

// On the instrument's screen the four edits are one story on one cell (the curved cell of the Bend edit): the outline
// is drawn straight along it (so it does not yet fit), split at its middle, merged back into one, and bent until it
// fits. Each step starts from where the one before ended, and the pointer stays on screen from one to the next: it
// comes in at the story's first step and leaves after its last (`first`, `last`), so a key that plays one step alone
// shows it come and go.

/** the straight outline, as Draw leaves it: the rod from (40, 55) to (160, 55), 36 tall */
const STRAIGHT = { x: 22, y: 37, w: 156, h: 36, r: 18 } as const;

/** the pointer through `stops` ([time, x, y]), coming in at the start only if `first`, leaving at the end only if `last` */
function useStoryPath(t: MotionValue<number>, stops: [number, number, number][], first: boolean, last: boolean) {
  const x = useTransform(t, stops.map((s) => s[0]), stops.map((s) => s[1]), move);
  const y = useTransform(t, stops.map((s) => s[0]), stops.map((s) => s[2]), move);
  const show = useTransform(t, [0, 0.05, 0.86, 0.95], [first ? 0 : 1, 1, 1, last ? 0 : 1], move);
  return { x, y, show };
}

type StoryProps = { t: MotionValue<number>; first: boolean; last: boolean };

function StoryDraw({ t, first, last }: StoryProps) {
  // click one pole, drag to the other: a straight outline along the curved cell
  const c = useStoryPath(t, [[0, 150, 98], [0.15, 40, 55], [0.22, 40, 55], [0.6, 160, 55], [1, 160, 55]], first, last);
  const click = useClick(t, 0.17, 0.6);
  const width = useTransform(t, [0.22, 0.6], [36, STRAIGHT.w], move);
  const drawn = useTransform(t, [0.175, 0.215], [0, 1], appear);
  const end = useTransform(t, [0.6, 0.64], [0, 1], appear);
  const handles = useTransform(t, [0.7, 0.8], [1, 0], move);
  const startHandle = useTransform([drawn, handles], ([a, b]: number[]) => a * b);
  const endHandle = useTransform([end, handles], ([a, b]: number[]) => a * b);
  return (
    <>
      <m.rect x={STRAIGHT.x} y={STRAIGHT.y} height={STRAIGHT.h} rx={STRAIGHT.r} {...OUT} style={{ width, opacity: drawn }} />
      <Handle x={40} y={55} on={startHandle} />
      <Handle x={160} y={55} on={endHandle} />
      <Cursor {...c} click={click} />
    </>
  );
}

function StorySplit({ t, first, last }: StoryProps) {
  // a click at its middle cuts the outline in two; the halves keep its outer edges, only the middle closes up
  const c = useStoryPath(t, [[0, 160, 55], [0.25, 100, 55], [1, 100, 55]], first, last);
  const click = useClick(t, 0.28);
  const cut = useTransform(t, [0.3, 0.45], [0, 1], move);
  const cutOn = useTransform(t, [0.29, 0.31, 0.48, 0.55], [0, 1, 1, 0], clamp);
  const one = useTransform(t, [0.48, 0.55], [1, 0], move);
  const two = useTransform(t, [0.48, 0.55], [0, 1], move);
  const half = (STRAIGHT.w - 2) / 2;
  return (
    <>
      <m.rect x={STRAIGHT.x} y={STRAIGHT.y} width={STRAIGHT.w} height={STRAIGHT.h} rx={STRAIGHT.r} {...OUT} style={{ opacity: one }} />
      <m.path d="M100 30 V80" {...OUT} strokeLinecap="round" style={{ pathLength: cut, opacity: cutOn }} />
      <m.g style={{ opacity: two }}>
        <rect x={STRAIGHT.x} y={STRAIGHT.y} width={half} height={STRAIGHT.h} rx={STRAIGHT.r} {...OUT} />
        <rect x={STRAIGHT.x + half + 2} y={STRAIGHT.y} width={half} height={STRAIGHT.h} rx={STRAIGHT.r} {...OUT} />
      </m.g>
      <Cursor {...c} click={click} />
    </>
  );
}

function StoryMerge({ t, first, last }: StoryProps) {
  // click both halves, and they become one outline again
  const c = useStoryPath(t, [[0, 100, 55], [0.18, 60, 55], [0.3, 60, 55], [0.42, 140, 55], [1, 140, 55]], first, last);
  const click = useClick(t, 0.2, 0.44);
  const pickA = useTransform(t, [0.2, 0.24], [0, 0.3], appear);
  const pickB = useTransform(t, [0.44, 0.48], [0, 0.3], appear);
  const two = useTransform(t, [0.55, 0.62], [1, 0], move);
  const one = useTransform(t, [0.55, 0.62], [0, 1], move);
  const half = (STRAIGHT.w - 2) / 2;
  const halves = [STRAIGHT.x, STRAIGHT.x + half + 2];
  return (
    <>
      <m.g style={{ opacity: two }}>
        {halves.map((x, k) => (
          <g key={x}>
            <m.rect x={x} y={STRAIGHT.y} width={half} height={STRAIGHT.h} rx={STRAIGHT.r} fill="var(--ill-spot)" style={{ opacity: k ? pickB : pickA }} />
            <rect x={x} y={STRAIGHT.y} width={half} height={STRAIGHT.h} rx={STRAIGHT.r} {...OUT} />
          </g>
        ))}
      </m.g>
      <m.rect x={STRAIGHT.x} y={STRAIGHT.y} width={STRAIGHT.w} height={STRAIGHT.h} rx={STRAIGHT.r} {...OUT} style={{ opacity: one }} />
      <Cursor {...c} click={click} />
    </>
  );
}

function StoryBend({ t, first, last }: StoryProps) {
  // the straight outline bent one edge at a time, as in the editor, until it fits the curved cell
  const c = useStoryPath(
    t,
    [
      [0, 140, 55],
      [0.12, 100, 37],
      [0.16, 100, 37],
      [0.38, 100, 23],
      [0.48, 100, 73],
      [0.52, 100, 73],
      [0.76, 100, 57],
      [1, 100, 57],
    ],
    first,
    last,
  );
  const click = useClick(t, 0.13, 0.49);
  const top = useTransform(t, [0.16, 0.38], [37, 23], move);
  const bot = useTransform(t, [0.52, 0.76], [73, 57], move);
  const d = useTransform([top, bot], ([a, b]: number[]) => rod(a, b));
  const handleOn = useTransform(t, [0.05, 0.1, 0.8, 0.84], [0, 1, 1, 0], move);
  const topY = useTransform(top, (v) => v - 3.5);
  const botY = useTransform(bot, (v) => v - 3.5);
  return (
    <>
      <m.path d={d} {...OUT} strokeLinejoin="round" />
      <m.rect x="96.5" y={topY} width="7" height="7" rx="1.5" fill="var(--ill-paper)" stroke="var(--ill-track)" strokeWidth="1.25" style={{ opacity: handleOn }} />
      <m.rect x="96.5" y={botY} width="7" height="7" rx="1.5" fill="var(--ill-paper)" stroke="var(--ill-track)" strokeWidth="1.25" style={{ opacity: handleOn }} />
      <Cursor {...c} click={click} />
    </>
  );
}

const STORY = { draw: StoryDraw, split: StorySplit, merge: StoryMerge, bend: StoryBend };
/** what each step of the story did, and when in its time it is done */
const STORY_RESULT: Record<OutlineOp, { text: string; done: number }> = {
  draw: { text: 'Cell 1 drawn', done: 0.62 },
  split: { text: 'Cell 1 split in two', done: 0.55 },
  merge: { text: 'Cells 1 and 2 merged', done: 0.62 },
  bend: { text: 'Cell 1 bent', done: 0.76 },
};

/** the Cell outlines screen's legend: the tool at work, and what it did once it has done it */
function OutlineLegend({
  op,
  name,
  t,
  playing,
  results = EDIT_RESULT,
}: {
  op: OutlineOp;
  name: string;
  t: MotionValue<number>;
  playing: boolean;
  results?: Record<OutlineOp, { text: string; done: number }>;
}) {
  const { text, done } = results[op];
  const shown = useTransform(t, [done, done + 0.06], [0, 1], clamp);
  return <ScreenLegend first={`${name} tool`} second={text} secondOpacity={playing ? shown : undefined} />;
}

/** One outline edit, looping while `playing` (offset staggers it against its neighbors). */
function OutlineEditView({ op, playing, offset = 0 }: { op: OutlineOp; playing: boolean; offset?: number }) {
  const t = useLoop(3.4, playing, offset);
  const Edit = EDITS[op];
  return (
    <svg viewBox="0 0 200 110" className="sm-redraw size-full" role="img" aria-label={`Cell outline edit: ${op}`}>
      <g>
        <Edit t={t} />
      </g>
    </svg>
  );
}

/** each edit's time on the instrument's screen, in s (the Cell outlines section's own edits take 3.4 s) */
const OUTLINE_RUN = 2.5;

/**
 * One step of the story on the screen. Its own time is its slice of the story's clock (`clock` from `at` to `at + 1`),
 * held at 0 before it and at 1 after it, so a step that has just finished stays on its last frame until the next one
 * replaces it (never a frame back at its start).
 */
function StoryStep({
  clock,
  at,
  shown,
  first,
  last,
  playing,
  label,
}: {
  clock: MotionValue<number>;
  at: number;
  shown: number;
  first: boolean;
  last: boolean;
  playing: boolean;
  label: boolean;
}) {
  const t = useTransform(clock, (v) => Math.min(1, Math.max(0, v - at)));
  const cur = OUTLINE_OPS[shown];
  const Edit = STORY[cur.op];
  return (
    <>
      {/* the image fills the card (slice: the drawing's sides, empty ground, are trimmed to the card's shape) */}
      <svg viewBox="0 0 200 110" preserveAspectRatio="xMidYMid slice" className="sm-redraw size-full" role="img" aria-label={`Cell outline edit: ${cur.name}`}>
        {/* the edit a little smaller than the drawing it was laid out on, centered, so the cells sit with room around
            them on the screen */}
        <g transform="translate(100 55) scale(0.82) translate(-100 -55)">
          {/* the one cell the story is about, under every edit */}
          <Cells shapes={SHAPES.bend} />
          <Edit t={t} first={first} last={last} />
        </g>
      </svg>
      <OutlineLegend op={cur.op} name={cur.name} t={t} playing={playing} results={STORY_RESULT} />
      {label ? <span className="absolute top-[3%] left-[3%] font-card text-[clamp(11px,4.4cqw,14px)] text-(--ill-ink)">{cur.name}</span> : null}
    </>
  );
}

/**
 * The instrument's four edits as one story on one cell (above), one after another, each named as it plays. One clock
 * runs through the whole run, 0 to the number of edits played, each edit taking one unit of it. `from`: the edit to
 * start with (the one pressed on the instrument's keys; remount to start again from another); the others follow in
 * turn. `onShow` hears which edit is on screen. `label`: the edit's name in the corner (off when keys beside the screen
 * already name it).
 */
function OutlinesDemoView({
  playing,
  still = true,
  from = 0,
  count = Infinity,
  onShow,
  onDone,
  label = true,
}: {
  playing: boolean;
  /** how many edits to play, from `from`, before it rests on the last one finished (Infinity: the rest of the story) */
  count?: number;
  /** hears when the `count` edits have played */
  onDone?: () => void;
  /** not playing for good (reduced motion): it rests on a finished edit; otherwise it waits on its first frame */
  still?: boolean;
  from?: number;
  onShow?: (i: number) => void;
  label?: boolean;
}) {
  const n = Number.isFinite(count) ? count : OUTLINE_OPS.length - from;
  // under reduced motion with no key pressed, the story's end: the cell bent
  const restAtEnd = still && !Number.isFinite(count);
  const first0 = restAtEnd ? OUTLINE_OPS.length - 1 : from;
  const clock = useMotionValue(playing ? 0 : still ? 1 : 0);
  const [k, setK] = useState(0);
  useEffect(() => {
    if (!playing) {
      clock.set(still ? 1 : 0);
      return;
    }
    clock.set(0);
    const a = animate(clock, n, { duration: OUTLINE_RUN * n, ease: 'linear' });
    // the edit on screen is the whole units the clock has passed (the last one stays once it ends)
    const off = clock.on('change', (v) => setK(Math.min(n - 1, Math.floor(v))));
    return () => {
      a.stop();
      off();
    };
  }, [playing, still, n, clock]);
  useEffect(() => {
    if (!playing || !onDone) return;
    const id = setTimeout(onDone, OUTLINE_RUN * n * 1000);
    return () => clearTimeout(id);
  }, [playing, n, onDone]);
  const step = playing ? k : 0;
  const shown = (first0 + step) % OUTLINE_OPS.length;
  useEffect(() => onShow?.(shown), [shown, onShow]);
  return (
    <div className="@container relative size-full">
      <StoryStep
        key={step}
        clock={clock}
        at={step}
        shown={shown}
        first={step === 0}
        last={!playing || step === n - 1}
        playing={playing || !still}
        label={label}
      />
    </div>
  );
}

/* ---------- analyses: four of SMTracker's own figures, in miniature, building up ---------- */

// The analyses' screens show miniatures of the figures SMTracker itself makes (the "Built-in analysis" prints,
// components/landing/analysis-prints.tsx), drawn in the screen's ink and built up as an analysis runs: data arriving,
// then the fit, then the numbers. The SQD's and the Spatial Map's are the prints' own, from the same simulated data
// set; the HMM's and the per-spot error's are the paper's simulated sets (SynG, SynR):
//   SQD, Condition 1: three populations, D 0.0566, 0.146 and 0.525 µm²/s at 10.0, 19.5 and 70.5 %, 20 ms frames;
//   HMM, SynG with SHX: two states, slow 45.8 % and fast 54.2 %, D 0.022 and 0.591 µm²/s, binding 1.67 and leaving
//     2.00 per second;
//   Localization error per spot: the bound share, high minus low, truth +20.8 pp, error not modelled +10.4, per spot
//     +23.1;
//   Spatial map, Condition 1, all jumps: 90,041 steps, densest along the cell's middle, thinning toward its edge.
// (Until 7 Dec 2026 the second screen was the MSD print's two ensemble curves; MSD stays in the stack of prints.)

export const ANALYSES = ['Jump distances (SQD)', 'Hidden Markov model', 'Localization error per spot', 'Spatial Map'] as const;

const W = 200;
const H = 125;
const INK = 'var(--ill-line)';
const BRIGHT = 'var(--ill-track)';
const MONO = { fontFamily: 'var(--font-geist-mono), ui-monospace, monospace' } as const;

/**
 * A screen's legend, as the analyses print theirs: two short lines of mono type in the top-left corner, the first in
 * the bright ink, the second in the plain one, laid over whatever the screen shows (the same placement and size on
 * every instrument). `second` may fade in on its own (`secondOpacity`). Plain text: it changes only when its words do.
 */
export function ScreenLegend({ first, second, secondOpacity }: { first: string; second?: string; secondOpacity?: MotionValue<number> }) {
  return (
    <div role="status" className="pointer-events-none absolute inset-[4%]">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet" className="size-full overflow-visible">
        <g style={MONO} fontSize="6.4">
          <text x="12" y="16" fill={BRIGHT}>
            {first}
          </text>
          {second ? (
            <m.text x="12" y="25" fill={INK} style={secondOpacity ? { opacity: secondOpacity } : undefined}>
              {second}
            </m.text>
          ) : null}
        </g>
      </svg>
    </div>
  );
}

// coordinates computed from sin and exp are rounded to two decimals: the server and the browser may differ in the
// last digits of these functions, and React would then find the drawing it hydrates different from the server's
const r2 = (v: number) => Math.round(v * 100) / 100;

/** a little deterministic noise, so drawn data look measured without being made up anew on every render */
const jitter = (k: number) => {
  const x = Math.sin(k * 12.9898) * 43758.5453;
  return x - Math.floor(x) - 0.5;
};

// SQD: the jump-distance distribution of each population, r/(2DΔt)·exp(−r²/4DΔt), r in µm, Δt 20 ms
const SQD_POPS = [
  { d: 0.0566, f: 0.1 },
  { d: 0.146, f: 0.195 },
  { d: 0.525, f: 0.705 },
];
const DT = 0.02;
const pop = (r: number, d: number) => (r / (2 * d * DT)) * Math.exp(-(r * r) / (4 * d * DT));
const SQD_X = (nm: number) => 12 + (nm / 500) * 180;
const SQD_PEAK = Math.max(...Array.from({ length: 500 }, (_, i) => SQD_POPS.reduce((a, p) => a + p.f * pop(i / 1000, p.d), 0)));
const SQD_Y = (v: number) => 108 - (v / SQD_PEAK) * 70;
const curve = (fn: (r: number) => number) =>
  Array.from({ length: 101 }, (_, i) => {
    const nm = i * 5;
    return `${i ? 'L' : 'M'}${SQD_X(nm).toFixed(1)} ${SQD_Y(fn(nm / 1000)).toFixed(1)}`;
  }).join(' ');

/**
 * How fast the instrument's analyses build up: the charts' delays and durations are written at the original, slower
 * pace and played at this share of it (about 2.2 s an analysis, its numbers up by about 1.5 s). `sec` turns a time written below into the time it
 * plays at.
 */
const PACE = 0.55;
const sec = (t: number) => Math.round(t * PACE * 100) / 100;

function Sqd() {
  const sec = useSec(PACE);
  const bins = Array.from({ length: 40 }, (_, i) => {
    const r = (i + 0.5) * 12.5;
    const v = SQD_POPS.reduce((a, p) => a + p.f * pop(r / 1000, p.d), 0) * (1 + jitter(i + 1) * 0.12);
    return { x: r2(SQD_X(i * 12.5)), w: r2(SQD_X(12.5) - SQD_X(0) - 0.8), y: r2(SQD_Y(v)) };
  });
  return (
    <>
      {/* the jumps, falling into the histogram */}
      {/* (grown by CSS, .sm-rise in app/global.css: forty bars need no JavaScript on every frame) */}
      {bins.map((b, i) => (
        <rect
          key={i}
          className="sm-rise"
          x={b.x}
          y={b.y}
          width={b.w}
          height={r2(108 - b.y)}
          fill="var(--ill-fill)"
          stroke={INK}
          strokeWidth="0.5"
          style={{ '--at': `${r2(0.15 + i * 0.022)}s` } as CSSProperties}
        />
      ))}
      {/* then the three populations, and their sum */}
      {SQD_POPS.map((p, i) => (
        <m.path
          key={p.d}
          d={curve((r) => p.f * pop(r, p.d))}
          fill="none"
          stroke={INK}
          strokeWidth="0.9"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ delay: sec(1.15 + i * 0.18), duration: sec(0.7) }}
        />
      ))}
      <m.path
        d={curve((r) => SQD_POPS.reduce((a, p) => a + p.f * pop(r, p.d), 0))}
        fill="none"
        stroke={BRIGHT}
        strokeWidth="1.8"
        strokeLinejoin="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ delay: sec(1.75), duration: sec(0.8) }}
      />
      <line x1="12" y1="108" x2="192" y2="108" stroke={INK} strokeWidth="0.8" />
      {/* the result, as the app's legend gives it */}
      <m.g initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: sec(2.4), duration: sec(0.4) }} style={MONO} fontSize="6.4">
        <text x="12" y="16" fill={BRIGHT}>3 populations</text>
        <text x="12" y="25" fill={INK}>D 0.057 · 0.146 · 0.525 µm²/s</text>
        <text x="192" y="118" fill={INK} textAnchor="end">jump distance, 0–500 nm</text>
      </m.g>
    </>
  );
}

// HMM: two states, as SMTracker's hidden Markov model fits them to the paper's simulated SynG with SHX (pooled over
// its replicates, the paper's Figure 4): slow 45.8 % and fast 54.2 % of the steps (D 0.022 and 0.591 µm²/s), each
// drawn with its area in proportion to its share; binding (fast to slow) 1.67 per second and leaving (slow to fast)
// 2.00 per second, as arrows as wide as their rates; and under them one track's states, step by step at 20 ms. The
// track is drawn for the picture.
type StateName = 'slow' | 'fast';
const HMM_STATES: Record<StateName, { x: number; r: number; share: number; level: number }> = {
  slow: { x: 52, r: r2(14 * Math.sqrt(45.8 / 54.2)), share: 45.8, level: 101 },
  fast: { x: 150, r: 14, share: 54.2, level: 92 },
};
const HMM_Y = 62;
const HMM_SWITCHES = [
  // binding: fast to slow, on the upper lane, pointing left
  { name: 'binding', rate: 1.67, y: 58, from: 'fast' as StateName, to: 'slow' as StateName, label: 51 },
  // leaving: slow to fast, on the lower lane, pointing right
  { name: 'leaving', rate: 2.0, y: 66, from: 'slow' as StateName, to: 'fast' as StateName, label: 78 },
];
/** an arrow between the two states, in its lane, with its head; as wide as its rate */
const HMM_ARROWS = HMM_SWITCHES.map((s) => {
  const a = HMM_STATES[s.from];
  const b = HMM_STATES[s.to];
  const dir = Math.sign(b.x - a.x);
  // where the lane meets each circle
  const edge = (st: { x: number; r: number }, side: number) => r2(st.x + side * Math.sqrt(st.r ** 2 - (s.y - HMM_Y) ** 2));
  const x1 = r2(edge(a, dir) + dir * 2);
  const x2 = r2(edge(b, -dir) - dir * 2);
  const head = 3.2;
  return {
    ...s,
    d: `M${x1} ${s.y} L${r2(x2 - dir * head * 0.8)} ${s.y}`,
    head: `${x2},${s.y} ${r2(x2 - dir * head)},${r2(s.y - head * 0.6)} ${r2(x2 - dir * head)},${r2(s.y + head * 0.6)}`,
    width: r2(0.5 + s.rate * 0.7),
  };
});
// one track's states, in steps of 20 ms: fast, bound for 200 ms, fast again
const HMM_TRACE: [StateName, number][] = [
  ['fast', 8],
  ['slow', 10],
  ['fast', 6],
];
const TRACE_X0 = 44;
const TRACE_STEPS = HMM_TRACE.reduce((a, [, n]) => a + n, 0);
const TRACE_X = (step: number) => r2(TRACE_X0 + (step / TRACE_STEPS) * (192 - TRACE_X0));
const TRACE_PATH = (() => {
  let step = 0;
  let d = '';
  for (const [state, n] of HMM_TRACE) {
    const y = HMM_STATES[state].level;
    d += `${d ? 'L' : 'M'}${TRACE_X(step)} ${y} L${TRACE_X(step + n)} ${y} `;
    step += n;
  }
  return d.trim();
})();

function Hmm() {
  const sec = useSec(PACE);
  return (
    <>
      {/* the two states, as large as their share, named inside */}
      {(Object.keys(HMM_STATES) as StateName[]).map((name, i) => {
        const s = HMM_STATES[name];
        return (
          <m.g
            key={name}
            initial={{ opacity: 0, scale: 0.4 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: sec(0.2 + i * 0.15), duration: sec(0.4) }}
          >
            <circle cx={s.x} cy={HMM_Y} r={s.r} fill={name === 'slow' ? BRIGHT : 'var(--ill-fill)'} stroke={BRIGHT} strokeWidth="0.9" />
            <text x={s.x} y={HMM_Y + 2.4} fill={name === 'slow' ? 'var(--ill-ground)' : INK} textAnchor="middle" fontSize="6.4" style={MONO}>
              {name}
            </text>
          </m.g>
        );
      })}
      {/* the switches between them, as wide as their rates */}
      {HMM_ARROWS.map((a, i) => (
        <g key={a.name}>
          <m.path
            d={a.d}
            fill="none"
            stroke={INK}
            strokeWidth={a.width}
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ delay: sec(0.75 + i * 0.25), duration: sec(0.5) }}
          />
          <m.polygon
            points={a.head}
            fill={INK}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: sec(1.2 + i * 0.25), duration: sec(0.2) }}
          />
        </g>
      ))}
      {/* one track's states over time */}
      {(Object.keys(HMM_STATES) as StateName[]).map((name) => (
        <g key={name}>
          <line x1={TRACE_X0} y1={HMM_STATES[name].level} x2="192" y2={HMM_STATES[name].level} stroke={INK} strokeWidth="0.3" strokeDasharray="1 2" />
          <text x={TRACE_X0 - 4} y={HMM_STATES[name].level + 1.9} fill={INK} fontSize="6.4" textAnchor="end" style={MONO}>
            {name}
          </text>
        </g>
      ))}
      <m.path
        d={TRACE_PATH}
        fill="none"
        stroke={BRIGHT}
        strokeWidth="1.4"
        strokeLinejoin="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ delay: sec(1.5), duration: sec(0.8), ease: 'linear' }}
      />
      <m.g initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: sec(2.4), duration: sec(0.4) }} style={MONO} fontSize="6.4">
        {HMM_ARROWS.map((a) => (
          <text key={a.name} x="101" y={a.label} fill={INK} textAnchor="middle">
            {a.name} {a.rate.toFixed(2)}/s
          </text>
        ))}
        <text x="12" y="16" fill={BRIGHT}>2 states</text>
        <text x="12" y="25" fill={INK}>D 0.022 · 0.591 µm²/s</text>
        <text x="192" y="118" fill={INK} textAnchor="end">one track, 20 ms steps</text>
      </m.g>
    </>
  );
}

// Localization error per spot: every spot's position comes from a Gaussian fit to its pixels, and a bright spot is
// placed more precisely than a dim one. The two spots are drawn for the picture (pixels of 106 nm, the PSF's sigma
// 0.93 pixel); their errors, 12 and 41 nm, are the first and last deciles of u-track's precision after calibration
// (the paper's Supplementary Table S6B, true RMS 11.6 and 41.3 nm). The bars are what the per-spot error does to a
// comparison, the paper's Supplementary Table S7, SynR (a simulated regulator): the bound share at a high minus a low
// level of its co-activator, over three replicates. The truth is +20.8 percentage points; fitted with the error not
// modelled, +10.4; with each spot's own error, +23.1.
const PX = 7; // screen units per camera pixel
const PSF = 0.93; // the PSF's sigma, in pixels
const SPOT_BASE = 68;
const GAUSS_SPOTS = [
  { x: 50, offset: 0.3, height: 30, noise: 0.04, nm: 12, seed: 3 },
  { x: 140, offset: -0.2, height: 13, noise: 0.22, nm: 41, seed: 41 },
].map((s) => {
  const g = (px: number) => Math.exp(-((px - s.offset) ** 2) / (2 * PSF * PSF));
  const bars = Array.from({ length: 9 }, (_, i) => {
    const px = i - 4;
    const v = Math.max(0, g(px) + jitter(s.seed + i) * 2 * s.noise);
    const h = r2(v * s.height);
    return { x: r2(s.x + (px - 0.5) * PX + 0.4), w: PX - 0.8, y: r2(SPOT_BASE - h), h };
  });
  const curve = Array.from({ length: 81 }, (_, i) => {
    const px = -4.5 + (i * 9) / 80;
    return `${i ? 'L' : 'M'}${r2(s.x + px * PX)} ${r2(SPOT_BASE - g(px) * s.height)}`;
  }).join(' ');
  // the fitted centre, and its error (nm to pixels to screen)
  const cx = r2(s.x + s.offset * PX);
  const err = r2((s.nm / 106) * PX);
  return { ...s, bars, curve, cx, err };
});
const BAR_X = 82;
const PP = (pp: number) => r2(pp * 4.5);
const TRUTH_PP = 20.8;
const TRUTH_X = r2(BAR_X + PP(TRUTH_PP));
const SPOT_FITS = [
  { name: 'not modelled', pp: 10.4, bright: false, y: 84 },
  { name: 'per spot', pp: 23.1, bright: true, y: 96 },
];

function SpotError() {
  const sec = useSec(PACE);
  return (
    <>
      {/* two spots' pixels, then the Gaussian fitted to each, then its centre with its error */}
      {GAUSS_SPOTS.map((s, k) => (
        <g key={s.seed}>
          {s.bars.map((b, i) => (
            <rect
              key={i}
              className="sm-rise"
              x={b.x}
              y={b.y}
              width={b.w}
              height={b.h}
              fill="var(--ill-fill)"
              stroke={INK}
              strokeWidth="0.5"
              style={{ '--at': `${r2(0.15 + k * 0.25 + i * 0.03)}s` } as CSSProperties}
            />
          ))}
          <line x1={s.x - 4.5 * PX} y1={SPOT_BASE} x2={s.x + 4.5 * PX} y2={SPOT_BASE} stroke={INK} strokeWidth="0.8" />
          <m.path
            d={s.curve}
            fill="none"
            stroke={BRIGHT}
            strokeWidth="1.4"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ delay: sec(0.8 + k * 0.2), duration: sec(0.6) }}
          />
          <m.g initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: sec(1.4 + k * 0.2), duration: sec(0.3) }}>
            <line x1={s.cx} y1={SPOT_BASE - s.height - 3} x2={s.cx} y2={SPOT_BASE + 2} stroke={INK} strokeWidth="0.5" strokeDasharray="1.2 1.2" />
            <line x1={r2(s.cx - s.err)} y1={SPOT_BASE + 2.5} x2={r2(s.cx + s.err)} y2={SPOT_BASE + 2.5} stroke={BRIGHT} strokeWidth="2.2" />
          </m.g>
        </g>
      ))}
      {/* the comparison: each fit's bar from the axis, and the truth dashed across both */}
      <line x1={BAR_X} y1="82" x2={BAR_X} y2="105" stroke={INK} strokeWidth="0.8" />
      {SPOT_FITS.map((f, i) => (
        <m.rect
          key={f.name}
          x={BAR_X}
          y={f.y}
          width={PP(f.pp)}
          height="7"
          fill={f.bright ? BRIGHT : 'var(--ill-fill)'}
          stroke={f.bright ? BRIGHT : INK}
          strokeWidth="0.6"
          style={{ originX: 0 }}
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ delay: sec(1.7 + i * 0.3), duration: sec(0.6) }}
        />
      ))}
      <m.g initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: sec(1.6), duration: sec(0.3) }}>
        {SPOT_FITS.map((f) => (
          <line
            key={f.name}
            x1={TRUTH_X}
            y1={f.y - 1.5}
            x2={TRUTH_X}
            y2={f.y + 8.5}
            stroke={f.bright && f.pp > TRUTH_PP ? 'var(--ill-ground)' : INK}
            strokeWidth="0.8"
            strokeDasharray="2 1.6"
          />
        ))}
      </m.g>
      <m.g initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: sec(2.4), duration: sec(0.4) }} style={MONO} fontSize="6.4">
        {GAUSS_SPOTS.map((s) => (
          <text key={s.seed} x={s.cx} y={SPOT_BASE + 11} fill={INK} textAnchor="middle">
            ±{s.nm} nm
          </text>
        ))}
        {SPOT_FITS.map((f) => (
          <text key={f.name} x={BAR_X - 3} y={f.y + 6.3} fill={INK} textAnchor="end">
            {f.name}
          </text>
        ))}
        <text x={r2(BAR_X + PP(SPOT_FITS[0].pp) + 3)} y={SPOT_FITS[0].y + 6.3} fill={INK}>
          +{SPOT_FITS[0].pp.toFixed(1)}
        </text>
        <text x={BAR_X + 3} y={SPOT_FITS[1].y + 6.3} fill="var(--ill-ground)">
          +{SPOT_FITS[1].pp.toFixed(1)}
        </text>
        <text x={TRUTH_X} y="81" fill={INK} textAnchor="middle">
          truth
        </text>
        <text x="192" y="118" fill={INK} textAnchor="end">bound share, high minus low (pp)</text>
        <text x="12" y="16" fill={BRIGHT}>Per-spot error</text>
        <text x="12" y="25" fill={INK}>a Gaussian fit to each spot</text>
      </m.g>
    </>
  );
}

// Spatial map: the averaged cell, 3 : 1, its jumps binned; densest along its middle, thinning toward the edge, even
// along its length (the print's Condition 1, all jumps). Each bin's light comes in as its jumps land.
const MAP = { x: 22, y: 30, w: 156, h: 52, cols: 39, rows: 13 };
const MAP_LUT = [0, 20, 40, 60, 80, 100].map((k) => (k ? `color-mix(in srgb, var(--ill-line) ${k}%, var(--ill-fill))` : 'var(--ill-fill)'));
const MAP_BINS = (() => {
  const out: { x: number; y: number; k: number; at: number }[] = [];
  const bw = MAP.w / MAP.cols;
  const bh = MAP.h / MAP.rows;
  const r = MAP.h / 2;
  let n = 0;
  for (let j = 0; j < MAP.rows; j++) {
    for (let i = 0; i < MAP.cols; i++) {
      const cx = MAP.x + (i + 0.5) * bw;
      const cy = MAP.y + (j + 0.5) * bh;
      // inside the capsule only
      const dx = Math.max(Math.abs(cx - (MAP.x + MAP.w / 2)) - (MAP.w / 2 - r), 0);
      const dy = cy - (MAP.y + r);
      if (dx * dx + dy * dy > r * r) continue;
      const across = Math.abs(dy) / r; // 0 on the middle line, 1 at the edge
      const ends = dx / r; // 0 along the body, rising in the caps
      const v = Math.exp(-((across / 0.62) ** 2)) * (1 - 0.55 * ends) * (1 + jitter(++n) * 0.35);
      const k = Math.max(0, Math.min(MAP_LUT.length - 1, Math.round(v * (MAP_LUT.length - 1))));
      out.push({ x: r2(MAP.x + i * bw), y: r2(MAP.y + j * bh), k, at: (jitter(n + 500) + 0.5) * 1.6 });
    }
  }
  return out;
})();

// the bins grouped by when they land, in steps of MAP_STEP seconds
const MAP_STEP = 0.14;
const MAP_STEPS = MAP_BINS.reduce<(typeof MAP_BINS)[]>((groups, b) => {
  const k = Math.floor(b.at / MAP_STEP);
  (groups[k] ||= []).push(b);
  return groups;
}, []).filter(Boolean);

function SpatialMap() {
  const sec = useSec(PACE);
  const bw = MAP.w / MAP.cols;
  const bh = MAP.h / MAP.rows;
  return (
    <>
      {/* the bins come in by the tenth of a second they land in: a dozen groups fading in (CSS, .sm-fade in
          app/global.css), not hundreds of separately animated squares */}
      {MAP_STEPS.map((bins, step) => (
        <g key={step} className="sm-fade" style={{ '--at': `${r2(0.2 + step * MAP_STEP)}s` } as CSSProperties}>
          {bins.map((b, i) => (
            <rect key={i} x={b.x} y={b.y} width={r2(bw + 0.15)} height={r2(bh + 0.15)} fill={MAP_LUT[b.k]} />
          ))}
        </g>
      ))}
      <rect x={MAP.x} y={MAP.y} width={MAP.w} height={MAP.h} rx={MAP.h / 2} fill="none" stroke={INK} strokeWidth="1" />
      <m.g initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: sec(2.1), duration: sec(0.4) }} style={MONO} fontSize="6.4">
        <text x="22" y="16" fill={BRIGHT}>All jumps</text>
        <text x="22" y="25" fill={INK}>90,041 steps · Condition 1</text>
        {/* the color scale, low to high */}
        {MAP_LUT.map((c, i) => (
          <rect key={c} x={22 + i * 9} y="98" width="9" height="4" fill={c} stroke={INK} strokeWidth="0.3" />
        ))}
        <text x="22" y="112" fill={INK}>density</text>
        <text x="178" y="112" fill={INK} textAnchor="end">averaged cell</text>
      </m.g>
    </>
  );
}

const CHARTS = [Sqd, Hmm, SpotError, SpatialMap];
/** how long each analysis runs before the next, at the original pace (played at PACE): its numbers are up by 2.8, and
 *  stay a moment to be read */
const RUN = 4;

/**
 * The four analyses on the instrument's screen, each building up as it runs, then the next. `from`: the one to start
 * with (the one pressed on the instrument's keys; remount to start again from another). `onShow` hears which is on
 * screen. `label`: its name in the corner (off when keys beside the screen already name it).
 */
function AnalysisDemoView({
  playing,
  still = true,
  from = 0,
  count = Infinity,
  onShow,
  onDone,
  label = true,
}: {
  playing: boolean;
  /** how many analyses to play, from `from`, before it rests on the last one finished (Infinity: for as long as it
   *  plays) */
  count?: number;
  /** hears when the `count` analyses have played */
  onDone?: () => void;
  /** not playing for good (reduced motion): it shows the finished figure; otherwise the screen waits empty, and the
   *  figure builds up from nothing once it plays */
  still?: boolean;
  from?: number;
  onShow?: (i: number) => void;
  label?: boolean;
}) {
  const [n, setN] = useState(0);
  // the next analysis comes when this one's time is up, until `count` have played; then it says it is done
  useEffect(() => {
    if (!playing) return;
    const last = n >= count - 1;
    if (last && !onDone) return;
    const id = setTimeout(() => (last ? onDone?.() : setN((k) => k + 1)), sec(RUN) * 1000);
    return () => clearTimeout(id);
  }, [playing, n, count, onDone]);
  const k = (from + (playing ? n : 0)) % CHARTS.length;
  useEffect(() => onShow?.(k), [k, onShow]);
  const Chart = CHARTS[k];
  return (
    <div className="@container relative size-full">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="xMidYMid meet"
        className="sm-redraw absolute inset-[4%] h-[92%] w-[92%] overflow-visible"
        role="img"
        aria-label={ANALYSES[k]}
      >
        {/* under reduced motion the finished figure; waiting to play, nothing yet */}
        <g>
          {playing ? (
            <Chart key={n} />
          ) : still ? (
            <Still>
              <Chart key="still" />
            </Still>
          ) : null}
        </g>
      </svg>
      {label ? (
        <span className="absolute top-[3%] left-[3%] font-card text-[clamp(11px,4.4cqw,14px)] text-(--ill-ink)">{ANALYSES[k]}</span>
      ) : null}
    </div>
  );
}

// Drawn again only when their own props change, not whenever the page around them re-renders (a section scrolling
// into view, a key's light, a print turning), so a page-level update never redoes their work.
export const PlaybackDemo = memo(PlaybackDemoView);
export const OutlineEdit = memo(OutlineEditView);
export const OutlinesDemo = memo(OutlinesDemoView);
export const AnalysisDemo = memo(AnalysisDemoView);
