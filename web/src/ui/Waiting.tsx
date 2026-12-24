import type { ReactNode } from 'react';
import type { SandPrint } from '../lib/sand.ts';
import { Frame } from './Frame.tsx';
import { press, Sand, type SandFrame } from './Sand.tsx';

const PACE = 300;
/** Prints in view at once. The oldest is smoothed over as the next one lands. */
const TRAIL = 7;

/** Someone walks across the sand for as long as it takes, round and round. */
function pacing({ width, time, pointer, still }: SandFrame) {
  // The sand can be longer than the window, and this belongs in the middle of what is seen.
  const height = innerHeight;
  const size = width > 900 ? 116 : 78;
  const stride = size * 0.92;
  const across = Math.ceil(width / stride) + 2;
  // They set off from just left of the middle, so even a short wait shows a step or two.
  const first = Math.floor((width * 0.5 - 2.5 * stride) / stride);
  const newest = still ? TRAIL - 2 : Math.floor(time / PACE);
  const prints: SandPrint[] = [];
  for (let i = Math.max(0, newest - TRAIL); i <= newest; i++) {
    const left = i % 2 === 0;
    const leaving = still ? 0 : Math.max(0, time / PACE - i - TRAIL + 1) / 2;
    const step = still ? { depth: 1 } : press(time, i * PACE);
    prints.push({
      x: (((first + i) % across) + 0.5) * stride,
      y: height * 0.45 + (left ? -1 : 1) * size * 0.26,
      size,
      turn: left ? 85 : 95,
      left,
      ...step,
      depth: step.depth * (1 - leaving),
      ink: 1 - leaving,
    });
  }
  return {
    prints,
    light: { x: pointer?.x ?? width * 0.2, y: pointer?.y ?? -height * 0.2, height: height * 0.8 },
    hour: 0.12,
    moving: !still,
  };
}

/** A whole screen for the second or so before there is anything to show. */
export function Waiting({ children, bar }: { children: string; bar?: ReactNode }) {
  return (
    <Frame bar={bar} backdrop={<Sand scene={pacing} />}>
      <p className="waiting" role="status">
        {children}
      </p>
    </Frame>
  );
}
