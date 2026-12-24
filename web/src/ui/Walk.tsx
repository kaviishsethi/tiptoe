import { useRef } from 'react';
import { MOST_PRINTS, type SandDrawing, type SandPrint } from '../lib/sand.ts';
import { PRESS_TIME, press, Sand, type SandFrame } from './Sand.tsx';

interface WalkProps {
  /** One print for each birthday still to come. */
  birthdays: number;
  /** How much of the way is filled in, 0 to 1. The first print always is. */
  along: number;
  /** What the walk leads to. */
  goal?: Pick<SandDrawing, 'key' | 'draw' | 'ink'>;
  /** Along the bottom of the screen instead of up its right side. Only where there is room for it. */
  across?: boolean;
}

const PACE = 70;
/** The words' column and the space after it. The same as .start in start.css. */
const WORDS = 560 + 70;

/** The way from today to the day the fund opens, in the sand behind a screen's words. */
export function Walk({ birthdays, along, goal, across = false }: WalkProps) {
  const landed = useRef<number[]>([]);
  function scene({ width, time, pointer, still }: SandFrame) {
    const wide = width > 900;
    const count = across && !wide ? 0 : Math.min(birthdays, MOST_PRINTS);
    const filled = Math.max(1, Math.round(along * count));
    // The sand runs on under a long page, but the walk belongs to its first screen.
    const height = innerHeight;
    const from = wide ? Math.max(width * 0.04, (width - 1120) / 2) + WORDS : 0;
    const room = width - from;
    const up = wide && !across;

    landed.current.length = Math.min(landed.current.length, count);
    while (landed.current.length < count) {
      landed.current.push(Math.max(time, (landed.current.at(-1) ?? time + 200) + PACE));
    }

    const mark = up ? Math.min(room * 0.46, height * 0.28, 260) : 116;
    const place = (t: number) => {
      if (!wide) return { x: 26 + t * (width - (goal ? mark + 70 : 52)), y: 200 - 20 * Math.sin(t * 5) };
      if (across) return { x: width * (0.05 + 0.9 * t), y: height * (0.84 - 0.05 * Math.sin(t * 7)) };
      return {
        x: from + room * (0.42 + 0.27 * Math.sin(t * 4.9 - 1.1)),
        y: height * (0.94 - t * (goal ? 0.45 : 0.72)),
      };
    };
    const gap = Array.from({ length: 60 }, (_, i) => {
      const [a, b] = [place(i / 60), place((i + 1) / 60)];
      return Math.hypot(b.x - a.x, b.y - a.y);
    }).reduce((sum, length) => sum + length / Math.max(1, count - 1), 0);
    const biggest = Math.min(gap * 1.6, wide ? 118 : 62);

    const prints: SandPrint[] = Array.from({ length: count }, (_, i) => {
      const t = count === 1 ? 0.5 : i / (count - 1);
      const [before, at, after] = [place(t - 0.01), place(t), place(t + 0.01)];
      const heading = Math.atan2(after.x - before.x, before.y - after.y);
      const left = i % 2 === 0;
      const size = biggest * (0.62 + 0.38 * t);
      const side = (left ? -1 : 1) * size * 0.24;
      const step = still ? { depth: 1 } : press(time, landed.current[i]!);
      const reached = i < filled;
      return {
        x: at.x + Math.cos(heading) * side,
        y: at.y + Math.sin(heading) * side,
        size,
        turn: (heading * 180) / Math.PI + (left ? -5 : 5),
        left,
        ink: reached ? 1 : 0,
        ...step,
        depth: step.depth * (reached ? 1 : 0.55),
      };
    });
    return {
      prints,
      ...(goal && {
        drawing: {
          ...goal,
          x: up ? from + room * 0.56 : width - mark / 2 - 24,
          y: up ? height * 0.3 : 178,
          size: mark,
          depth: 1,
        },
      }),
      light: {
        x: pointer?.x ?? width * 0.3,
        y: pointer?.y ?? -height * 0.2,
        height: height * 0.8,
      },
      hour: 0.1 + 0.3 * along,
      moving: !still && time < (landed.current.at(-1) ?? 0) + PRESS_TIME,
    };
  }

  return <Sand scene={scene} />;
}

/** An age in the brand's lettering. */
export const numberMark = (age: number) => ({
  // Drawn again once the lettering has arrived.
  key: `${age} ${document.fonts.check('700 80px Gabarito')}`,
  draw: (pen: CanvasRenderingContext2D) => {
    pen.font = '700 100px Gabarito, sans-serif';
    pen.textAlign = 'center';
    pen.fillText(String(age), 50, 85, 112);
  },
  ink: 0,
});
