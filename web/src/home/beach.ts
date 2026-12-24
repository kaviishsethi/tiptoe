import type { Sky } from '../lib/sand.ts';
import type { SandFrame } from '../ui/Sand.tsx';

/**
 * The page is one beach on one day. Each section draws its own stretch, so where two meet they have to
 * agree on the ground and on the light. Both are worked out here.
 */

/** From four to eighteen. */
export const YEARS = 14;

/** How far apart the years are in the sand. */
export const strideOf = (width: number) => (width > 900 ? Math.min(330, width * 0.21) : width * 0.42);

/** The ground in view after walking this many years. The walk is all sideways. */
export const groundAt = (years: number, width: number) => ({
  x: years * strideOf(width) - width * (width > 900 ? 0.42 : 0.62),
  y: 0,
});

/** The view that stands still while the years go by. Everything before and after it is measured from there. */
export const viewHeight = () => document.querySelector('.years-view')!.clientHeight;

/** The ground of the first screen, straight above the walk's first step. */
export const groundBefore = ({ width, height }: SandFrame) => ({ ...groundAt(0, width), y: -height });

/** The ground of a section below the walk, straight under its last step. */
export const groundAfter = ({ width, top }: SandFrame) => ({ ...groundAt(YEARS, width), y: viewHeight() + top });

type Place = Pick<SandFrame, 'width' | 'height' | 'pointer'>;

/** The sun once it has come up, in the first screen's own pixels. */
export const morning = ({ width, height, pointer }: Place): Sky => ({
  light: { x: pointer?.x ?? width * 0.22, y: pointer?.y ?? height * 0.08, height: height * 0.54 },
  hour: 0.12,
});

/** The sun at the end of the walk, in the still view's own pixels. */
export const sunset = ({ width, height, pointer }: Place): Sky => ({
  light: { x: pointer?.x ?? width * 1.1, y: pointer?.y ?? height * 0.1, height: height * 0.42 },
  hour: 0.78,
});

/** The same sunset, seen from the section under it. */
export function sunsetAbove({ width, pointer }: SandFrame): Sky {
  const height = viewHeight();
  const sky = sunset({ width, height, pointer: null });
  const light = pointer ? { ...pointer, height: sky.light.height } : { ...sky.light, y: sky.light.y - height };
  return { ...sky, light };
}

/** The next day. This sun is so far off that it looks the same from every section. */
export const nextDay = ({ pointer }: Pick<SandFrame, 'pointer'>): Sky => ({
  light: pointer ? { ...pointer, height: 420 } : { x: -60_000, y: -64_000, height: 58_000 },
  hour: 0.16,
});
