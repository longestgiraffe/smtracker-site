'use client';

// The title page's drawing: three cells as a camera sees them. A fixed grid of camera pixels (not drawn;
// the ground stays the page's own), three rod-shaped cells drifting very slightly across it, and in each
// cell two molecules drawn as small spots of lit pixels (asked 26 Nov 2026: two per cell, as sparse as a real
// single-molecule movie). The slow one hovers near one place, like the bound population, and the fast one
// roams. Each keeps to its own half of the cell, with a gap between the halves, so the two never overlap
// (asked the same day). Each leaves a short track that fades: a tight knot for the slow one, an open path
// for the fast one.
// Pixels are the camera data, the smooth outline is the cell SMTracker found, the line is its track.
// To the eye the cells are a phase-contrast image, gray, as the app shows them, with each molecule a small point
// of light and its track overlaid in orange, as the app overlays them; a loupe glides over them,
// following one molecule and then another, and under it, magnified, is the camera's fluorescence view: a black
// field where the molecules are white light and their tracks are drawn in the site's orange, the hero's only
// color. Looking closer is what reveals the motion, which is what SMTracker does.
//
// Canvas, drawn only in the browser (the server renders an empty canvas, so nothing can mismatch).
// 15 camera frames per second; pauses off-screen and in background tabs; one still frame under reduced motion.

import { memo, useEffect, useRef } from 'react';
import { useReducedMotion } from 'motion/react';

const FPS = 15;
const TAIL = 14; // positions in each molecule's track (about a second)
const PSF = 0.75; // spot width, in camera pixels
const LOUPE_R = 8.6; // the loupe's outer radius (its bezel included), in drawing units
const ZOOM = 2.2; // how much it magnifies
const DWELL = 4.5; // seconds the loupe follows one molecule before moving to another
/** engraved on the bezel, as on a real loupe: what it shows, and how much it magnifies */
const ENGRAVING = 'FLUORESZENZ · 2,2×'; // in German, as the lab's name and old German optics are (a decimal comma)
const MAKER = 'AG GRAUMANN'; // the lab that makes SMTracker, engraved along the loupe's top
const LOUPE_MARGIN = 0.6; // room around the loupe's prepared pictures for its shadow, in loupe radii
/** the canvases' pixels per CSS pixel: the screen's, at most 2 (a phone's 3 costs more than twice the pixels and
 * looks the same at this size) */
const density = () => Math.min(window.devicePixelRatio || 1, 2);

export type Cell = { cx: number; cy: number; len: number; w: number; ang: number; phase: number; pace: number };
/**
 * A drawing: its size in the units the cells and molecules move in (a cell is about 8.7 units wide), its cells,
 * how many camera pixels a unit is drawn as (`sub`), and how far each cell drifts (`drift`, units).
 */
export type Field = { cols: number; rows: number; cells: Cell[]; sub: number; drift: number };
type Mol = { cell: number; u: number; v: number; vu: number; vv: number; au: number; av: number; fast: boolean; side: number; tail: [number, number][] };

// in drawing units; three cells packed close, like a small colony. Each drifts and turns on its own (DRIFT,
// TURN), at its own pace: through it the nearest gap between two outlines stays at least 0.42 units, and every cell stays at least
// 0.5 units inside the drawing (checked over ten minutes of movie).
// The hero's drawing, 44 × 40 units, three camera pixels a unit (a cell ~28 pixels wide).
const HERO_FIELD: Field = {
  cols: 44,
  rows: 40,
  sub: 3,
  drift: 0.6, // units each cell moves at most, each on its own slow rhythm
  cells: [
    { cx: 16.9, cy: 10.2, len: 27, w: 8.7, ang: -0.3, phase: 0, pace: 1 },
    { cx: 27.4, cy: 23.2, len: 28, w: 8.7, ang: 0.22, phase: 2.1, pace: 0.83 },
    { cx: 16.2, cy: 33.9, len: 25, w: 8.2, ang: -0.08, phase: 4.2, pace: 1.17 },
  ],
};
const TURN = 0.02; // radians each cell turns at most (about 1°)
const SWAY = 3.6; // how quickly the cells drift: a cycle of about 5 to 9 seconds, at each cell's own pace
/** camera pixels kept clear across the middle of a cell: each molecule stays on its own side of it */
const GAP = 6;
/** a molecule's own half of its cell (`side` -1 or 1 along the cell's long axis), the middle band left clear */
const onSide = (side: number, u: number, room = 0) => u * side >= GAP / 2 + room;

function inside(c: Cell, u: number, v: number, pad = 1.6) {
  const r = c.w / 2 - pad;
  const half = c.len / 2 - c.w / 2;
  const du = Math.max(Math.abs(u) - half, 0);
  return du * du + v * v < r * r;
}

const gauss = () => {
  const a = Math.max(Math.random(), 1e-9);
  return Math.sqrt(-2 * Math.log(a)) * Math.cos(2 * Math.PI * Math.random());
};

function spawn(cells: Cell[], cell: number, fast: boolean, side: number): Mol {
  const c = cells[cell];
  let u = 0;
  let v = 0;
  // the slow one's place sits a little further from the middle, so its knot stays on its side too
  do {
    u = (Math.random() - 0.5) * c.len;
    v = (Math.random() - 0.5) * c.w;
  } while (!inside(c, u, v) || !onSide(side, u, fast ? 0 : 1.5));
  return { cell, u, v, vu: 0, vv: 0, au: u, av: v, fast, side, tail: [] };
}

function hexRgb(h: string): [number, number, number] {
  const s = h.trim().replace('#', '');
  const full = s.length === 3 ? s.split('').map((x) => x + x).join('') : s;
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** the colors, read where the canvas sits (so a wrapper that sets its own --ill-* palette is followed) */
function palette(el?: Element | null) {
  const cs = getComputedStyle(el ?? document.documentElement);
  const v = (name: string, fallback: string) => cs.getPropertyValue(name).trim() || fallback;
  const fill = v('--ill-fill', '#e6f3c2');
  // under the loupe: the fluorescence view, a dark field where the cells are ink and the molecules light
  const deepFill = v('--ill-loupe-fill', fill);
  const grid = v('--ill-grid', '#d2e99a');
  const spot = v('--ill-spot', '#b5da55');
  const strong = v('--ill-spot-strong', '#7fa81c');
  // lit-pixel colors: from the cell's own fill up to the brightest spot
  const stops: [number, [number, number, number]][] = [
    [0, hexRgb(deepFill)],
    [0.35, hexRgb(grid)],
    [0.7, hexRgb(spot)],
    [1, hexRgb(strong)],
  ];
  const lut = Array.from({ length: 48 }, (_, k) => {
    const t = k / 47;
    let i = 0;
    while (i < stops.length - 2 && t > stops[i + 1][0]) i++;
    const [ta, a] = stops[i];
    const [tb, b] = stops[i + 1];
    const f = (t - ta) / (tb - ta);
    return `rgb(${a.map((x, j) => Math.round(x + (b[j] - x) * f)).join(',')})`;
  });
  // tracks: the dark track green on light grounds; in the dark the brighter spot green, so they glow too
  const dark = document.documentElement.classList.contains('dark');
  const track = dark ? spot : v('--ill-track', '#4a6810');
  // each molecule's glow: its brightest color, faded out (a point-spread function seen as light)
  const glow = hexRgb(strong).join(',');
  return {
    fill,
    line: v('--ill-line', '#5f8412'),
    track,
    lut,
    glow,
    paper: v('--ill-loupe-paper', '#ffffff'),
    dot: hexRgb(v('--ill-track', '#4a6810')).join(','),
    deepFill,
    deepLine: v('--ill-loupe-line', v('--ill-line', '#5f8412')),
    rim: v('--ill-loupe-rim', '#1c21b5'),
    mono: cs.getPropertyValue('--font-geist-mono').trim() || 'ui-monospace, monospace',
  };
}

/**
 * `field`: the drawing (the hero's by default). `loupe`: the magnifier over it (the hero has one; a small card
 * doesn't). `fade`: the gray ground fades out away from the cells, so they sit on the page without a box (a card,
 * which has its own frame, keeps the ground whole).
 */
function HeroCellsView({
  paused = false,
  field = HERO_FIELD,
  loupe: withLoupe = true,
  fade = true,
  speed = 1,
  rewind = 0,
  lcd = false,
}: {
  paused?: boolean;
  field?: Field;
  loupe?: boolean;
  fade?: boolean;
  /** how fast the movie plays: 1 is the camera's 15 frames a second (an instrument's Slower and Faster keys) */
  speed?: number;
  /** changed to clear the tracks (an instrument's Stop key), so they start afresh */
  rewind?: number;
  /** drawn as an instrument's LCD readout, not a microscope image: the cells as plain shapes in the screen's ink,
   * the molecules as solid dots trailing their tracks (the "From start to finish" Tracking instrument) */
  lcd?: boolean;
}) {
  const reduce = useReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // stop drawing the cells while they are scrolled out of view
  const pausedRef = useRef(paused);
  // wakes the drawing loop (it sleeps entirely while paused, scrolled away or in a background tab)
  const wakeRef = useRef(() => {});
  useEffect(() => {
    pausedRef.current = paused;
    wakeRef.current();
  }, [paused]);
  const speedRef = useRef(speed);
  useEffect(() => {
    speedRef.current = speed;
  }, [speed]);
  const rewindRef = useRef(false);
  useEffect(() => {
    if (!rewind) return;
    rewindRef.current = true;
    wakeRef.current();
  }, [rewind]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const { cols: COLS, rows: ROWS, sub: SUB, cells: CELLS, drift: DRIFT } = field;
    const FC = COLS * SUB; // camera pixels across
    const FR = ROWS * SUB;
    let colors = palette(canvasRef.current);
    let px = 8; // css pixels per camera pixel
    const mols: Mol[] = CELLS.flatMap((_, i) => {
      const side = Math.random() < 0.5 ? -1 : 1;
      return [spawn(CELLS, i, false, side), spawn(CELLS, i, true, -side)];
    });
    const light = new Float32Array(FC * FR);
    let t = 0; // seconds of movie

    const size = () => {
      const w = canvas.clientWidth;
      px = w / COLS;
      const dpr = density();
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(px * ROWS * dpr);
      canvas.style.height = `${px * ROWS}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    // a cell's drift: a fraction of a camera pixel, slow, each on its own phase
    const pose = (c: Cell) => ({
      cx: c.cx + Math.sin(t * 0.31 * SWAY * c.pace + c.phase) * DRIFT,
      cy: c.cy + Math.sin(t * 0.23 * SWAY * c.pace + c.phase * 1.7) * DRIFT,
      ang: c.ang + Math.sin(t * 0.17 * SWAY * c.pace + c.phase) * TURN,
    });
    const toCamera = (m: Mol) => {
      const p = pose(CELLS[m.cell]);
      const cos = Math.cos(p.ang);
      const sin = Math.sin(p.ang);
      return [p.cx + m.u * cos - m.v * sin, p.cy + m.u * sin + m.v * cos] as [number, number];
    };

    const step = () => {
      t += 1 / FPS;
      for (const m of mols) {
        const c = CELLS[m.cell];
        if (m.fast) {
          // a smoothed random walk across its half of the cell
          m.vu = m.vu * 0.55 + gauss() * 0.55;
          m.vv = m.vv * 0.55 + gauss() * 0.55;
        } else {
          // bound-like: a small wander held near its own place
          // (wide enough that its knot shows around the spot, still held to one place)
          m.vu = m.vu * 0.5 + gauss() * 0.24 + (m.au - m.u) * 0.06;
          m.vv = m.vv * 0.5 + gauss() * 0.24 + (m.av - m.v) * 0.06;
        }
        const nu = m.u + m.vu;
        const nv = m.v + m.vv;
        if (inside(c, nu, nv) && onSide(m.side, nu)) {
          m.u = nu;
          m.v = nv;
        } else {
          m.vu = -m.vu;
          m.vv = -m.vv;
        }
        // every molecule leaves a short track: slow ones a tight knot in place, fast ones an open path
        m.tail.push(toCamera(m));
        if (m.tail.length > TAIL) m.tail.shift();
      }
    };

    // the loupe: where it is (camera pixels), and which molecule it is looking for
    // (x, y): the lens, kept whole inside the drawing; (fx, fy): the point it magnifies, the molecule itself, so the
    // molecule sits in the middle of the lens even where the lens can't go right over it
    const loupe = { x: 0, y: 0, fx: 0, fy: 0, k: 0, since: 0 };
    const aim = () => {
      const [x, y] = toCamera(mols[loupe.k]);
      const m = LOUPE_R + 0.4;
      return [Math.min(Math.max(x, m), COLS - m), Math.min(Math.max(y, m), ROWS - m), x, y];
    };

    // a fixed camera noise per pixel, so the image has a grain that doesn't crawl
    const grain = Float32Array.from({ length: FC * FR }, () => gauss() * 0.035);

    // To the eye: the cells in phase contrast, as the app shows them. Each camera pixel's gray comes from how far
    // it is from the nearest cell edge: dark inside a cell, the bright halo just outside its edge, a light ground
    // beyond, blended across the edge so the outline is smooth. The ground fades out away from the cells, so they
    // sit on the page without a box. Rendered into a small offscreen image once per camera frame, then drawn
    // scaled up, pixels kept sharp.
    const img = document.createElement('canvas');
    img.width = FC;
    img.height = FR;
    const ictx = img.getContext('2d')!;
    const pixels = ictx.createImageData(FC, FR);
    let rendered = -1;
    const smooth = (a: number, b: number, x: number) => {
      const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
      return t * t * (3 - 2 * t);
    };
    const renderPhase = () => {
      const poses = CELLS.map((c) => {
        const p = pose(c);
        return { c, p, cos: Math.cos(p.ang), sin: Math.sin(p.ang) };
      });
      const data = pixels.data;
      for (let j = 0; j < FR; j++) {
        for (let i = 0; i < FC; i++) {
          const x = (i + 0.5) / SUB;
          const y = (j + 0.5) / SUB;
          let d = Infinity;
          for (const { c, p, cos, sin } of poses) {
            const dx = x - p.cx;
            const dy = y - p.cy;
            const u = dx * cos + dy * sin;
            const v = -dx * sin + dy * cos;
            const du = Math.max(Math.abs(u) - (c.len / 2 - c.w / 2), 0);
            d = Math.min(d, Math.sqrt(du * du + v * v) - c.w / 2);
          }
          // inside: darker toward the edge, lighter through the middle; outside: the bright halo, then the ground
          const gIn = 0.34 + 0.12 * Math.min(1, -d / 3.2);
          const gOut = 0.78 + 0.19 * Math.exp(-Math.max(d, 0) / 0.7) - 0.04 * Math.exp(-Math.max(d, 0) / 3);
          const t = smooth(-0.3, 0.3, d);
          const g = Math.min(1, Math.max(0, gIn * (1 - t) + gOut * t + grain[j * FC + i]));
          // only the ground fades: away from the cells, and toward the drawing's edges, so no edge shows
          const edge = Math.min(x, y, COLS - x, ROWS - y);
          const aGround = !fade ? 1 : Math.exp(-Math.max(0, d - 0.9) / 1.3) * Math.min(1, Math.max(0, (edge - 0.5) / 3));
          const a = 1 - t + t * aGround;
          const o = (j * FC + i) * 4;
          const k = Math.round(g * 255);
          data[o] = k;
          data[o + 1] = k;
          data[o + 2] = k;
          data[o + 3] = Math.round(a * 255);
        }
      }
      ictx.putImageData(pixels, 0, 0);
      rendered = t;
    };
    // the LCD readout: on the screen's own ground (the canvas is clear), each cell a pale fill inside a fine dark
    // edge, each molecule a solid dot of the ink trailing its track, nothing glowing
    const readout = () => {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const c of CELLS) {
        const p = pose(c);
        ctx.save();
        ctx.translate(p.cx * px, p.cy * px);
        ctx.rotate(p.ang);
        ctx.beginPath();
        ctx.roundRect((-c.len / 2) * px, (-c.w / 2) * px, c.len * px, c.w * px, (c.w / 2) * px);
        ctx.fillStyle = colors.fill;
        ctx.fill();
        ctx.strokeStyle = colors.line;
        ctx.lineWidth = 1.25;
        ctx.stroke();
        ctx.restore();
      }
      for (const m of mols) {
        ctx.strokeStyle = colors.track;
        ctx.lineWidth = 1.25;
        for (let k = 1; k < m.tail.length; k++) {
          ctx.globalAlpha = (k / m.tail.length) * 0.9;
          ctx.beginPath();
          ctx.moveTo(m.tail[k - 1][0] * px, m.tail[k - 1][1] * px);
          ctx.lineTo(m.tail[k][0] * px, m.tail[k][1] * px);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
        const [x, y] = toCamera(m);
        ctx.fillStyle = colors.track;
        ctx.beginPath();
        ctx.arc(x * px, y * px, Math.max(2, px * 0.55), 0, Math.PI * 2);
        ctx.fill();
      }
    };
    const phase = () => {
      if (lcd) {
        readout();
        return;
      }
      if (rendered !== t) renderPhase();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, 0, 0, COLS * px, ROWS * px);
      ctx.imageSmoothingEnabled = true;
      // the tracks over the image, as the app overlays them, and each molecule a small point of light
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const m of mols) {
        ctx.strokeStyle = colors.track;
        ctx.lineWidth = 1.25;
        for (let k = 1; k < m.tail.length; k++) {
          ctx.globalAlpha = (k / m.tail.length) * 0.85;
          ctx.beginPath();
          ctx.moveTo(m.tail[k - 1][0] * px, m.tail[k - 1][1] * px);
          ctx.lineTo(m.tail[k][0] * px, m.tail[k][1] * px);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
        const [x, y] = toCamera(m);
        const g = ctx.createRadialGradient(x * px, y * px, 0, x * px, y * px, px * 1.1);
        g.addColorStop(0, 'rgba(255,255,255,0.95)');
        g.addColorStop(0.35, `rgba(${colors.dot},0.55)`);
        g.addColorStop(1, `rgba(${colors.dot},0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x * px, y * px, px * 1.1, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    // the cells: in phase contrast to the eye, and under the loupe the fluorescence camera's view, where the
    // molecules are light and leave their tracks
    const scene = (detail: boolean) => {
      if (!detail) {
        phase();
        return;
      }
      const shape = (c: Cell) => {
        const p = pose(c);
        ctx.save();
        ctx.translate(p.cx * px, p.cy * px);
        ctx.rotate(p.ang);
        ctx.beginPath();
        ctx.roundRect((-c.len / 2) * px, (-c.w / 2) * px, c.len * px, c.w * px, (c.w / 2) * px);
        ctx.restore();
      };
      ctx.fillStyle = colors.deepFill;
      for (const c of CELLS) {
        shape(c);
        ctx.fill();
      }

      {
        // a soft glow under each molecule, so the eye goes to the light first
        for (const m of mols) {
          const [x, y] = toCamera(m);
          const g = ctx.createRadialGradient(x * px, y * px, 0, x * px, y * px, px * 3.2);
          g.addColorStop(0, `rgba(${colors.glow},0.42)`);
          g.addColorStop(0.45, `rgba(${colors.glow},0.16)`);
          g.addColorStop(1, `rgba(${colors.glow},0)`);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(x * px, y * px, px * 3.2, 0, Math.PI * 2);
          ctx.fill();
        }

        // the camera image: each molecule spreads its light over the pixels around it. Only the pixels near a
        // molecule are touched (lit), and only they are drawn and cleared again, not the whole image
        const lit: number[] = [];
        const sp = PSF * SUB; // the spot's width, in camera pixels
        for (const m of mols) {
          const [mx, my] = toCamera(m);
          const x = mx * SUB;
          const y = my * SUB;
          const x0 = Math.floor(x);
          const y0 = Math.floor(y);
          const reach = Math.ceil(sp * 3);
          for (let j = y0 - reach; j <= y0 + reach; j++) {
            if (j < 0 || j >= FR) continue;
            for (let i = x0 - reach; i <= x0 + reach; i++) {
              if (i < 0 || i >= FC) continue;
              const dx = i + 0.5 - x;
              const dy = j + 0.5 - y;
              const at = j * FC + i;
              if (light[at] === 0) lit.push(at);
              light[at] += Math.exp(-(dx * dx + dy * dy) / (2 * sp * sp));
            }
          }
        }
        const q = px / SUB;
        for (const at of lit) {
          const v = Math.min(1, light[at] * 1.25);
          light[at] = 0;
          if (v < 0.1) continue;
          const i = at % FC;
          const j = (at - i) / FC;
          ctx.fillStyle = colors.lut[Math.round(v * 47)];
          // a hair smaller than the pixel, so neighboring lit pixels read as pixels
          ctx.fillRect(i * q + 0.3, j * q + 0.3, q - 0.6, q - 0.6);
        }
      }

      ctx.strokeStyle = colors.deepLine;
      ctx.lineWidth = 1.5;
      for (const c of CELLS) {
        shape(c);
        ctx.stroke();
      }

      {
        // the tracks: short, fading toward their old end
        ctx.strokeStyle = colors.track;
        ctx.lineWidth = 1.75;
        ctx.lineCap = 'round';
        for (const m of mols) {
          for (let k = 1; k < m.tail.length; k++) {
            ctx.globalAlpha = (k / m.tail.length) * 0.9;
            ctx.beginPath();
            ctx.moveTo(m.tail[k - 1][0] * px, m.tail[k - 1][1] * px);
            ctx.lineTo(m.tail[k][0] * px, m.tail[k][1] * px);
            ctx.stroke();
          }
        }
        ctx.globalAlpha = 1;
      }
    };

    const draw = () => {
      const W = COLS * px;
      const H = ROWS * px;
      ctx.clearRect(0, 0, W, H);
      // to the eye: the cells in phase contrast, with the tracks overlaid
      scene(false);
      if (!withLoupe) return;

      // the loupe, a solid instrument lying just above the image: a cast shadow on the cells, a beveled
      // bezel with its engraving, and curved glass over the camera's magnified fluorescence view
      const lx = loupe.x * px;
      const ly = loupe.y * px;
      const r = LOUPE_R * px;
      const bezel = r * 0.17;
      const glass = r - bezel;

      // the shadow it casts on the cells, then under the glass, magnified, the camera's view (the molecules' light
      // and where they went), then the glass's shading, the bezel and its engraving: all but the view are the same
      // every frame, so they are drawn once (buildLoupe) and laid on as two prepared pictures
      const m = LOUPE_MARGIN * r;
      ctx.drawImage(loupeUnder, lx - r - m, ly - r - m, 2 * (r + m), 2 * (r + m));
      ctx.save();
      ctx.beginPath();
      ctx.arc(lx, ly, glass, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = colors.paper;
      ctx.fillRect(lx - glass, ly - glass, glass * 2, glass * 2);
      ctx.translate(lx, ly);
      ctx.scale(ZOOM, ZOOM);
      ctx.translate(-loupe.fx * px, -loupe.fy * px);
      scene(true);
      ctx.restore();
      ctx.drawImage(loupeOver, lx - r - m, ly - r - m, 2 * (r + m), 2 * (r + m));
    };

    // The loupe's unchanging parts, drawn once for its size and colors (and again when either changes): beneath
    // the view, the shadow it casts; over it, the glass's shading, the beveled bezel and the engraving. Drawn at the
    // canvas's own resolution, centered in a square with room around for the shadow.
    const loupeUnder = document.createElement('canvas');
    const loupeOver = document.createElement('canvas');
    const buildLoupe = () => {
      if (!withLoupe) return;
      const dpr = density();
      const r = LOUPE_R * px;
      const m = LOUPE_MARGIN * r;
      const side = 2 * (r + m);
      const bezel = r * 0.17;
      const glass = r - bezel;
      const lx = r + m;
      const ly = r + m;
      for (const c of [loupeUnder, loupeOver]) {
        c.width = Math.ceil(side * dpr);
        c.height = Math.ceil(side * dpr);
      }
      const u = loupeUnder.getContext('2d')!;
      u.setTransform(dpr, 0, 0, dpr, 0, 0);
      // the shadow it casts, down and to the right, onto the cells (a canvas shadow is measured in the canvas's own
      // pixels, not scaled with the drawing; as the loupe always drew it)
      u.shadowColor = 'rgba(0,0,0,0.38)';
      u.shadowBlur = r * 0.35;
      u.shadowOffsetX = r * 0.08;
      u.shadowOffsetY = r * 0.16;
      u.fillStyle = colors.rim;
      u.beginPath();
      u.arc(lx, ly, r, 0, Math.PI * 2);
      u.fill();

      const o = loupeOver.getContext('2d')!;
      o.setTransform(dpr, 0, 0, dpr, 0, 0);
      // the glass: darker toward its edge, where it curves away, and a soft highlight at the upper left
      o.save();
      o.beginPath();
      o.arc(lx, ly, glass, 0, Math.PI * 2);
      o.clip();
      const edgeShade = o.createRadialGradient(lx, ly, glass * 0.55, lx, ly, glass);
      edgeShade.addColorStop(0, 'rgba(0,0,0,0)');
      edgeShade.addColorStop(1, 'rgba(0,0,0,0.45)');
      o.fillStyle = edgeShade;
      o.fillRect(lx - glass, ly - glass, glass * 2, glass * 2);
      const hx = lx - glass * 0.42;
      const hy = ly - glass * 0.46;
      const shine = o.createRadialGradient(hx, hy, 0, hx, hy, glass * 0.62);
      shine.addColorStop(0, 'rgba(255,255,255,0.22)');
      shine.addColorStop(0.5, 'rgba(255,255,255,0.06)');
      shine.addColorStop(1, 'rgba(255,255,255,0)');
      o.fillStyle = shine;
      o.fillRect(lx - glass, ly - glass, glass * 2, glass * 2);
      o.restore();

      // the bezel: a ring lit from the upper left, so it has thickness
      const bevel = o.createLinearGradient(lx - r, ly - r, lx + r, ly + r);
      bevel.addColorStop(0, '#6b6b6b');
      bevel.addColorStop(0.45, '#2a2a2a');
      bevel.addColorStop(1, '#0d0d0d');
      o.beginPath();
      o.arc(lx, ly, r, 0, Math.PI * 2);
      o.arc(lx, ly, glass, 0, Math.PI * 2, true);
      o.fillStyle = bevel;
      o.fill();
      // a bright lip on the outer edge where the light falls, a dark seam where the glass sits
      o.lineWidth = 1;
      o.strokeStyle = 'rgba(255,255,255,0.4)';
      o.beginPath();
      o.arc(lx, ly, r - 0.5, Math.PI * 1.05, Math.PI * 1.6);
      o.stroke();
      o.strokeStyle = 'rgba(0,0,0,0.7)';
      o.beginPath();
      o.arc(lx, ly, glass + 0.5, 0, Math.PI * 2);
      o.stroke();
      o.strokeStyle = 'rgba(255,255,255,0.18)';
      o.beginPath();
      o.arc(lx, ly, glass - 0.5, Math.PI * 0.1, Math.PI * 0.6);
      o.stroke();

      // the engravings on the bezel
      const size = Math.max(6.5, bezel * 0.5);
      o.font = `600 ${size}px ${colors.mono}`;
      o.fillStyle = 'rgba(255,255,255,0.62)';
      o.textAlign = 'center';
      o.textBaseline = 'middle';
      const ring = r - bezel / 2;
      // a line of text around the rim, centered on the top or the bottom, read left to right with its letters
      // upright (along the top their feet face the glass, along the bottom their heads do)
      const engrave = (text: string, top: boolean, scale = 1) => {
        const fs = size * scale;
        o.font = `600 ${fs}px ${colors.mono}`;
        const chars = [...text];
        const widths = chars.map((ch) => o.measureText(ch).width + fs * 0.14);
        const span = widths.reduce((a, b) => a + b, 0) / ring;
        let a = top ? -Math.PI / 2 - span / 2 : Math.PI / 2 + span / 2;
        chars.forEach((ch, k) => {
          const step = widths[k] / ring;
          const at = top ? a + step / 2 : a - step / 2;
          o.save();
          o.translate(lx + Math.cos(at) * ring, ly + Math.sin(at) * ring);
          o.rotate(top ? at + Math.PI / 2 : at - Math.PI / 2);
          o.fillText(ch, 0, 0);
          o.restore();
          a = top ? a + step : a - step;
        });
      };
      // the maker's name along the top, a size larger, as a lens carries it, and what it shows along the bottom
      engrave(MAKER, true, 1.15);
      engrave(ENGRAVING, false);
    };

    size();
    buildLoupe();
    // the engraving's face may arrive after the first picture: draw the loupe again once it has
    document.fonts?.ready.then(() => {
      buildLoupe();
      draw();
    });
    // a few frames in, so the first picture already has its short tracks
    for (let k = 0; k < TAIL; k++) step();
    // the loupe starts over a fast molecule (its track is the longer one), already in place
    loupe.k = mols.findIndex((m) => m.fast);
    [loupe.x, loupe.y, loupe.fx, loupe.fy] = aim();
    draw();

    const ro = new ResizeObserver(() => {
      size();
      buildLoupe();
      draw();
    });
    ro.observe(canvas);
    const mo = new MutationObserver(() => {
      colors = palette(canvasRef.current);
      buildLoupe();
      draw();
    });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

    if (reduce) {
      return () => {
        ro.disconnect();
        mo.disconnect();
      };
    }

    // The loop runs only while there is something to show: scrolled away, paused or in a background tab it stops
    // asking for frames at all (so the page costs nothing then), and wake() starts it again. It draws at most 60
    // times a second, which is all the loupe's glide needs, even on a 120 Hz screen.
    let raf = 0;
    let running = false;
    let last = 0;
    let drawn = 0;
    let visible = true;
    let prev = 0;
    const live = () => visible && !document.hidden && !pausedRef.current;
    const wake = () => {
      // Stop: the tracks are cleared at once, even while paused
      if (rewindRef.current) {
        rewindRef.current = false;
        for (const m of mols) m.tail = [];
        draw();
      }
      if (running || !live()) return;
      running = true;
      prev = 0;
      raf = requestAnimationFrame(frame);
    };
    wakeRef.current = wake;
    const io = new IntersectionObserver((entries) => {
      visible = entries[entries.length - 1].isIntersecting;
      wake();
    });
    io.observe(canvas);
    document.addEventListener('visibilitychange', wake);
    const frame = (now: number) => {
      if (!live()) {
        running = false;
        return;
      }
      raf = requestAnimationFrame(frame);
      if (now - drawn < 1000 / 60 - 2) return;
      drawn = now;
      const dt = prev ? Math.min((now - prev) / 1000, 0.1) : 0;
      prev = now;
      // the molecules move at the camera's 15 frames a second; the loupe glides at the screen's rate
      let moved = false;
      if (now - last >= 1000 / (FPS * speedRef.current)) {
        last = now;
        step();
        moved = true;
      }
      // without a loupe nothing moves between the camera's frames, so the picture is drawn only when they come
      if (!withLoupe) {
        if (moved) draw();
        return;
      }
      // it follows one molecule for a while, then moves on to the next
      loupe.since += dt;
      if (loupe.since > DWELL) {
        loupe.since = 0;
        loupe.k = (loupe.k + 1 + Math.floor(Math.random() * (mols.length - 1))) % mols.length;
      }
      const [tx, ty, fx, fy] = aim();
      const ease = 1 - Math.exp(-dt * 1.4);
      loupe.x += (tx - loupe.x) * ease;
      loupe.y += (ty - loupe.y) * ease;
      // the view keeps up with the molecule faster than the lens moves, so the molecule stays in sight
      const keep = 1 - Math.exp(-dt * 3.5);
      loupe.fx += (fx - loupe.fx) * keep;
      loupe.fy += (fy - loupe.fy) * keep;
      draw();
    };
    wake();

    return () => {
      cancelAnimationFrame(raf);
      wakeRef.current = () => {};
      document.removeEventListener('visibilitychange', wake);
      ro.disconnect();
      mo.disconnect();
      io.disconnect();
    };
  }, [reduce, field, withLoupe, fade, lcd]);

  return <canvas ref={canvasRef} aria-hidden="true" className="block w-full" />;
}

// Drawn again only when their own props change, not whenever the page around them re-renders (a section scrolling
// into view, a key's light, a print turning), so a page-level update never redoes their work.
export const HeroCells = memo(HeroCellsView);
