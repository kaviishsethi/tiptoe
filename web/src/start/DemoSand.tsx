import { useRef } from 'react';
import { PRESS_TIME, press, Sand } from '../ui/Sand.tsx';

/** Up the sand and away, a little bigger each time: across and down, size as a share of the width. */
const STEPS = [
  [0.27, 0.84, 0.17],
  [0.53, 0.68, 0.22],
  [0.37, 0.47, 0.28],
  [0.68, 0.24, 0.36],
] as const;

/** A print for each finished step. While the network works, the sun goes round. */
export function DemoSand({ done, working }: { done: number; working: boolean }) {
  const landed = useRef<number[]>([]);
  return (
    <div className="demo-sand">
      <Sand
        scene={({ width, height, time, pointer, still }) => {
          landed.current.length = Math.min(landed.current.length, done);
          while (landed.current.length < done) landed.current.push(time);
          const flat = width > height * 1.2;
          const round = working && !still ? time / 2400 : 0;
          return {
            prints: STEPS.map(([across, down, size], i) => {
              const at = landed.current[i];
              return {
                x: (flat ? 0.12 + i * 0.25 : across) * width,
                y: (flat ? (i % 2 ? 0.66 : 0.38) : down) * height,
                size: flat ? height * (0.4 + i * 0.09) : size * Math.min(width, height * 0.8),
                turn: (flat ? 88 : 24) + (i % 2 ? 6 : -6),
                left: i % 2 === 0,
                ink: at === undefined ? 0 : 1,
                ...(at === undefined ? { depth: 0.26 } : still ? { depth: 1 } : press(time, at)),
              };
            }),
            light: {
              x: pointer?.x ?? width * (0.5 - 0.7 * Math.cos(round)),
              y: pointer?.y ?? height * (0.3 - 0.6 * Math.sin(round)),
              height: Math.max(width, height) * 0.5,
            },
            hour: 0.08 + 0.1 * done,
            moving: !still && (working || time < (landed.current.at(-1) ?? -PRESS_TIME) + PRESS_TIME),
          };
        }}
      />
    </div>
  );
}
