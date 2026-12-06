'use client';

// The instruments' screens (components/landing/instrument-demos.tsx, pipeline.tsx) build a step up over a few
// seconds: every delay and duration is written at an original pace and played at a share of it. Inside <Still> the
// same step is drawn at once, on its finished frame: every delay and duration becomes 0, and nothing animates in from
// its starting state. That is what an instrument shows at rest, and what reduced motion gets.

import { createContext, useCallback, useContext, type ReactNode } from 'react';
import { AnimatePresence } from 'motion/react';

const StillContext = createContext(false);

/** draws `children` on their finished frame, with no build-up */
export function Still({ children }: { children: ReactNode }) {
  return (
    <StillContext value={true}>
      <AnimatePresence initial={false}>{children}</AnimatePresence>
    </StillContext>
  );
}

/** true inside <Still> */
export function useStill() {
  return useContext(StillContext);
}

/** turns a time written at the original pace into the time it plays at: `pace` of it, or 0 inside <Still> */
export function useSec(pace: number) {
  const still = useStill();
  return useCallback((t: number) => (still ? 0 : Math.round(t * pace * 100) / 100), [still, pace]);
}
