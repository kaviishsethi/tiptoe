import { useRef } from 'react';
import { drawLock } from '../ui/Icons.tsx';
import { PRESS_TIME, press, Sand } from '../ui/Sand.tsx';

const TRIES = 4;

/** Night sand. The thief gets one step closer with each try, and the lock doesn't move. */
export function ThiefSand({ tries }: { tries: number }) {
  const landed = useRef<number[]>([]);
  return (
    <div className="thief-sand">
      <Sand
        scene={({ width, height, time, pointer, still }) => {
          while (landed.current.length < tries) landed.current.push(time);
          const lock = { x: width * 0.84, y: height * 0.47, size: Math.min(height * 0.72, width * 0.24) };
          const stride = (lock.x - lock.size * 0.6 - width * 0.08) / TRIES;
          return {
            prints: landed.current.map((at, i) => ({
              x: width * 0.08 + stride * (i + 0.35),
              y: height * (i % 2 ? 0.68 : 0.36),
              size: Math.min(height * 0.46, stride * 1.05),
              turn: i % 2 ? 98 : 82,
              left: i % 2 === 0,
              ink: 0,
              ...(still ? { depth: 1 } : press(time, at)),
            })),
            drawing: { key: 'lock', draw: drawLock, ...lock, depth: 1, ink: 0x2c8a70 },
            light: { x: pointer?.x ?? lock.x - lock.size * 0.7, y: pointer?.y ?? height * 0.2, height: 130 },
            reach: Math.max(280, width * 0.3),
            hour: 1,
            moving: !still && time < (landed.current.at(-1) ?? -PRESS_TIME) + PRESS_TIME,
          };
        }}
      />
    </div>
  );
}
