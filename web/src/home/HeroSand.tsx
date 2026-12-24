import { useRef, type PointerEvent } from 'react';
import { MOST_PRINTS, type SandPrint } from '../lib/sand.ts';
import { PRESS_TIME, press, Sand, type SandFrame } from '../ui/Sand.tsx';
import { groundBefore, morning } from './beach.ts';

/** The walk across the first screen: across and down as shares of it, size as a share of its height. */
const WALK = [
  [0.045, 0.9, 0.08],
  [0.125, 0.945, 0.1],
  [0.215, 0.865, 0.125],
  [0.325, 0.93, 0.155],
  [0.445, 0.82, 0.195],
  [0.585, 0.875, 0.25],
  [0.69, 0.6, 0.31],
  [0.86, 0.4, 0.42],
] as const;
const TALL_WALK = [
  [0.12, 0.93, 0.07],
  [0.3, 0.885, 0.085],
  [0.42, 0.955, 0.1],
  [0.62, 0.87, 0.125],
  [0.8, 0.735, 0.165],
] as const;

/** Gaps shorten as the child gets surer on their feet. */
const LANDS = [350, 640, 900, 1130, 1340, 1530, 1710, 1880];

interface Mine {
  x: number;
  y: number;
  at: number;
  turn: number;
  left: boolean;
}

/** Dawn over the sand. Prints walk in, the pointer moves the sun, and a click leaves a print. */
export function HeroSand() {
  const mine = useRef<Mine[]>([]);
  const clock = useRef(0);

  function scene(frame: SandFrame) {
    const { width, height, time, pointer, still } = frame;
    clock.current = time;
    const now = still ? Infinity : time;
    const walk = width / height > 1.05 ? WALK : TALL_WALK;
    const prints: SandPrint[] = walk.map(([across, down, size], i) => {
      const next = walk[i + 1] ?? [walk[i]![0] + 0.09, walk[i]![1] - 0.3];
      const before = walk[i - 1] ?? [walk[i]![0] - 0.1, walk[i]![1]];
      // Each foot points along the way it is walking, not at the next foot.
      const heading = Math.atan2((next[0] - before[0]) * width, (before[1] - next[1]) * height);
      const left = i % 2 === 1;
      return {
        x: across * width,
        y: down * height,
        size: size * height,
        turn: (heading * 180) / Math.PI + (left ? -7 : 7),
        left,
        ink: 1,
        ...(still ? { depth: 1 } : press(now, LANDS[i]!)),
      };
    });
    for (const { at, ...print } of mine.current) {
      prints.push({ ...print, size: 78, ink: 1, ...(still ? { depth: 1 } : press(time, at)) });
    }
    const lastStep = Math.max(LANDS.at(-1)!, ...mine.current.map(({ at }) => at));

    // Sunrise: the light comes up from the left edge while the first steps land.
    const risen = still ? 1 : Math.min(1, time / 2600);
    const up = 1 - (1 - risen) ** 3;
    const { light, hour } = morning(frame);
    const low = 1 - up;
    return {
      prints,
      light: {
        x: pointer?.x ?? light.x - width * 0.2 * low,
        y: pointer?.y ?? light.y + height * 0.42 * low,
        height: light.height - height * 0.2 * low,
      },
      hour: hour * up,
      camera: groundBefore(frame),
      moving: !still && time < lastStep + PRESS_TIME,
    };
  }

  function leavePrint(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const [x, y] = [event.clientX - box.left, event.clientY - box.top];
    const last = mine.current.at(-1);
    const turn = last ? (Math.atan2(x - last.x, last.y - y) * 180) / Math.PI : 20;
    const room = MOST_PRINTS - WALK.length;
    mine.current = [...mine.current, { x, y, at: clock.current, turn, left: !last?.left }].slice(-room);
  }

  return (
    <div className="hero-sand" onPointerDown={leavePrint}>
      <Sand scene={scene} />
    </div>
  );
}
