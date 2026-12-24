import { drawLock } from '../ui/Icons.tsx';
import { PRESS_TIME, press, Sand, type SandFrame } from '../ui/Sand.tsx';

/** A stranger's steps up to the lock and away again, as shares of the screen. */
const VISIT = [
  [0.985, 0.93, -84],
  [0.905, 0.83, -80],
  [0.825, 0.93, -72],
  [0.755, 0.8, -28],
  [0.685, 0.86, -152],
  [0.615, 0.96, -166],
] as const;
/** The step they get to before giving up. */
const NEAREST = 3;
const PACE = 420;
/** They stop at the lock before turning round. */
const PAUSE = 900;

/** Night. The pointer is a torch, the lock is where it always was, and someone has been here. */
export function NightLock() {
  return (
    <Sand
      scene={({ width, height, time, pointer, still }: SandFrame) => {
        const wide = width > 900;
        const lock = wide
          ? { x: width * 0.74, y: height * 0.4, size: Math.min(height * 0.52, width * 0.32) }
          : { x: width * 0.5, y: width * 0.42, size: width * 0.56 };
        const starts = (i: number) => 500 + i * PACE + (i > NEAREST ? PAUSE : 0);
        // Until there is a pointer, the torch follows whoever is walking.
        const pace = still ? VISIT.length : Math.min(VISIT.length - 1, Math.max(0, (time - 500) / PACE));
        const near = VISIT[Math.min(NEAREST, Math.floor(pace))]!;
        const found = Math.min(1, pace / VISIT.length) ** 2;
        const above = { x: lock.x - lock.size * 0.6, y: lock.y - lock.size * 0.5 };
        const torch = {
          x: near[0] * width * (1 - found) + (lock.x - lock.size * 0.35) * found,
          y: near[1] * height * (1 - found) + (lock.y + lock.size * 0.2) * found,
        };
        return {
          prints: wide
            ? VISIT.map(([across, down, turn], i) => ({
                x: across * width,
                y: down * height,
                size: height * 0.14,
                turn,
                left: i % 2 === 0,
                ink: 0,
                ...(still ? { depth: 0.8 } : press(time, starts(i))),
              }))
            : [],
          drawing: { key: 'lock', draw: drawLock, ...lock, depth: 1, ink: 0x2c8a70 },
          light: { ...(pointer ?? (wide ? torch : above)), height: 200 },
          reach: wide ? Math.max(320, lock.size * 1.05) : lock.size * 0.95,
          hour: 1,
          moving: !still && time < starts(VISIT.length) + PRESS_TIME,
        };
      }}
    />
  );
}
