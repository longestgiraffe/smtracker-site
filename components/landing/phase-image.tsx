'use client';

// A still phase-contrast image for the outline edits on the landing page's Cell outlines card: the cells as the
// microscope shows them, camera pixels and all, with the same look as the hero's (components/landing/hero-cells.tsx):
// dark inside a cell, a little lighter through its middle, a bright halo just outside its edge, a light ground with
// the camera's grain. In the app you edit the outline over a fixed image, never the cell, so the image stays still
// and only the outline moves over it.
//
// Drawn once in the browser into a small canvas, then set on the SVG's image as a pixelated picture (the server
// renders an empty image, so nothing can mismatch).

import { useEffect, useRef } from 'react';

/** A cell: its center line (two points for a straight rod, more for a bent one) and its width, in drawing units. */
export type PhaseShape = { line: [number, number][]; w: number };

const gauss = () => {
  const a = Math.max(Math.random(), 1e-9);
  return Math.sqrt(-2 * Math.log(a)) * Math.cos(2 * Math.PI * Math.random());
};
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** distance from (x, y) to the segment a–b */
function toSegment(x: number, y: number, [ax, ay]: [number, number], [bx, by]: [number, number]) {
  const vx = bx - ax;
  const vy = by - ay;
  const t = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy || 1)));
  return Math.hypot(x - ax - t * vx, y - ay - t * vy);
}

/**
 * The image, as a PNG data URL: `width` × `height` drawing units, `sub` camera pixels a unit, and `scale` the
 * drawing units per hero unit (the hero's cells are 8.7 units wide), so the halo and rim keep the hero's proportions.
 */
function render(width: number, height: number, shapes: PhaseShape[], sub: number, scale: number) {
  const fc = Math.round(width * sub);
  const fr = Math.round(height * sub);
  const canvas = document.createElement('canvas');
  canvas.width = fc;
  canvas.height = fr;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(fc, fr);
  const data = img.data;
  for (let j = 0; j < fr; j++) {
    for (let i = 0; i < fc; i++) {
      const x = (i + 0.5) / sub;
      const y = (j + 0.5) / sub;
      // signed distance to the nearest cell edge, in hero units (negative inside)
      let d = Infinity;
      for (const s of shapes) {
        let near = Infinity;
        for (let k = 1; k < s.line.length; k++) near = Math.min(near, toSegment(x, y, s.line[k - 1], s.line[k]));
        d = Math.min(d, (near - s.w / 2) / scale);
      }
      const gIn = 0.34 + 0.12 * Math.min(1, -d / 3.2);
      const gOut = 0.78 + 0.19 * Math.exp(-Math.max(d, 0) / 0.7) - 0.04 * Math.exp(-Math.max(d, 0) / 3);
      const t = smooth(-0.3, 0.3, d);
      const g = Math.min(1, Math.max(0, gIn * (1 - t) + gOut * t + gauss() * 0.035));
      const k = Math.round(g * 255);
      const o = (j * fc + i) * 4;
      data[o] = k;
      data[o + 1] = k;
      data[o + 2] = k;
      data[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL();
}

/** The cells as a still image filling an SVG drawing `width` × `height` units, its pixels kept sharp. */
export function PhaseImage({
  width,
  height,
  shapes,
  sub,
  scale,
}: {
  width: number;
  height: number;
  shapes: PhaseShape[];
  sub: number;
  scale: number;
}) {
  // the image is drawn in the browser, then handed straight to the <image> element (an update to the page, not to
  // React's state, so nothing renders twice); on the server, and until then, it has no picture
  const ref = useRef<SVGImageElement>(null);
  useEffect(() => {
    ref.current?.setAttribute('href', render(width, height, shapes, sub, scale));
  }, [width, height, shapes, sub, scale]);
  return (
    <image
      ref={ref}
      x="0"
      y="0"
      width={width}
      height={height}
      preserveAspectRatio="none"
      style={{ imageRendering: 'pixelated' }}
    />
  );
}
