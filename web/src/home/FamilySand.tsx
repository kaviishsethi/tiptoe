import { PRESS_TIME, press, Sand } from '../ui/Sand.tsx';

/** Someone big and someone small, walking the same way. */
const PAIRS = [0.12, 0.33, 0.54, 0.75, 0.96];

export function FamilySand() {
  return (
    <Sand
      scene={({ width, height, time, pointer, still }) => {
        const step = (i: number, late: number) => (still ? { depth: 1 } : press(time, 200 + i * 260 + late));
        return {
          prints: PAIRS.flatMap((across, i) => {
            const left = i % 2 === 0;
            const x = across * width;
            return [
              {
                x,
                y: height * (left ? 0.62 : 0.76),
                size: Math.min(height * 0.27, width * 0.25),
                turn: left ? 82 : 98,
                left,
                ink: 0,
                ...step(i, 0),
              },
              {
                x: x + width * 0.045,
                y: height * (left ? 0.885 : 0.95),
                size: Math.min(height * 0.115, width * 0.12),
                turn: left ? 82 : 98,
                left,
                ink: 1,
                ...step(i, 130),
              },
            ];
          }),
          light: { x: pointer?.x ?? width * 0.1, y: pointer?.y ?? height * 0.15, height: height * 0.55 },
          hour: 0.1,
          moving: !still && time < 200 + PAIRS.length * 260 + PRESS_TIME,
        };
      }}
    />
  );
}
