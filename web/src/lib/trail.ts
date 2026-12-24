import type { Mark } from '@tiptoe/sdk';
import { toNumber } from './money.ts';

export interface Step {
  year: number;
  total: number;
}

/**
 * One step per fund year up to now. Each is the total put in by then, so prints never shrink.
 * Years nobody added to repeat the year before, and years before the first dollar have no print.
 */
export function stepsFromMarks(marks: Mark[], currentYear: number): Step[] {
  const totals = new Map(marks.map((mark) => [mark.year, toNumber(mark.total)]));
  const last = Math.max(currentYear, ...totals.keys());
  const steps: Step[] = [];
  let total = 0;
  for (let year = 0; year <= last; year++) {
    total = totals.get(year) ?? total;
    if (total > 0) steps.push({ year, total });
  }
  return steps;
}

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Print {
  x: number;
  y: number;
  size: number;
  /** Degrees clockwise from pointing up. */
  turn: number;
  left: boolean;
  /** Null when there is no room for it. */
  label: Box | null;
}

const ANGLES = [14, 22, 30, 38, 46, 54, 62, 70];
const TOE_OUT = 9;
/** Distance walked per step, as a share of the two prints' sizes. */
const STRIDE = 0.47;
const LABEL_GAP = 6;
/** Keeps a lone first print from filling the whole frame. */
const BIGGEST_PRINT = 0.72;

const around = (x: number, y: number, width: number, height: number): Box => ({
  x: x - width / 2,
  y: y - height / 2,
  width,
  height,
});

const overlaps = (a: Box, b: Box) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** Prints walking up and to the right at `angle`, the biggest `scale` across. Positions are not yet framed. */
function walk(steps: Step[], angle: number, scale: number, label: { width: number; height: number }): Print[] {
  const radians = (angle * Math.PI) / 180;
  const forward = { x: Math.cos(radians), y: -Math.sin(radians) };
  const biggest = Math.max(...steps.map(({ total }) => total));
  let along = 0;
  let previous = 0;

  const prints = steps.map(({ total }, index): Print => {
    // Area carries the money, so length goes with the square root.
    const size = scale * Math.sqrt(total / biggest);
    along += index === 0 ? 0 : STRIDE * (previous + size);
    previous = size;
    const left = index % 2 === 0;
    const side = (left ? 1 : -1) * size * 0.5;
    return {
      x: forward.x * along + forward.y * side,
      y: forward.y * along - forward.x * side,
      size,
      turn: 90 - angle + (left ? -TOE_OUT : TOE_OUT),
      left,
      label: null,
    };
  });

  const taken = prints.map(({ x, y, size }) => around(x, y, size * 0.92, size * 0.92));
  // The newest print is the one people look for, then the first, then the rest.
  const order = [prints.length - 1, ...prints.keys()].filter((value, index, all) => all.indexOf(value) === index);
  for (const index of order) {
    const print = prints[index]!;
    const out = { x: print.left ? forward.y : -forward.y, y: print.left ? -forward.x : forward.x };
    const reach = print.size * 0.48 + LABEL_GAP + (Math.abs(out.x) * label.width + Math.abs(out.y) * label.height) / 2;
    const box = around(print.x + out.x * reach, print.y + out.y * reach, label.width, label.height);
    if (taken.some((other, at) => at !== index && overlaps(box, other))) continue;
    taken.push(box);
    print.label = box;
  }
  return prints;
}

function frame(prints: Print[]): Box {
  const boxes = prints.flatMap(({ x, y, size, label }) => [around(x, y, size, size), ...(label ? [label] : [])]);
  const x = Math.min(...boxes.map((box) => box.x));
  const y = Math.min(...boxes.map((box) => box.y));
  return {
    x,
    y,
    width: Math.max(...boxes.map((box) => box.x + box.width)) - x,
    height: Math.max(...boxes.map((box) => box.y + box.height)) - y,
  };
}

/** Finds the walking angle that lets the prints be largest inside `width` by `height`, and centres them. */
export function layoutTrail(
  steps: Step[],
  width: number,
  height: number,
  label: { width: number; height: number },
): Print[] {
  if (steps.length === 0 || width === 0) return [];
  let best = { scale: 0, prints: [] as Print[], box: around(0, 0, 0, 0) };
  for (const angle of ANGLES) {
    let low = 0;
    let high = Math.min(width, height) * BIGGEST_PRINT;
    for (let round = 0; round < 12; round++) {
      const scale = (low + high) / 2;
      const prints = walk(steps, angle, scale, label);
      const box = frame(prints);
      if (box.width <= width && box.height <= height) {
        low = scale;
        if (scale > best.scale) best = { scale, prints, box };
      } else {
        high = scale;
      }
    }
  }
  const shift = {
    x: (width - best.box.width) / 2 - best.box.x,
    y: (height - best.box.height) / 2 - best.box.y,
  };
  return best.prints.map((print) => ({
    ...print,
    x: print.x + shift.x,
    y: print.y + shift.y,
    label: print.label && { ...print.label, x: print.label.x + shift.x, y: print.label.y + shift.y },
  }));
}
