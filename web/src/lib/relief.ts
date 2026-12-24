/** The shape sits in a 100 by 100 box, with this much sand around it for the rim. */
export const MARGIN = 20;
const SPAN = 100 + 2 * MARGIN;

/**
 * Turns a drawing into a dent: for each point, a height (0 is level sand, -1 the bottom, above 0 the
 * pushed-up rim) and how far inside the shape it is (0 to 1).
 */
export function makeRelief(
  resolution: number,
  draw: (pen: CanvasRenderingContext2D) => void,
  /** How far in from its edge the dent reaches its full depth, out of 100. */
  wallWidth: number,
): Float32Array {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = resolution;
  const pen = canvas.getContext('2d', { willReadFrequently: true })!;
  const scale = resolution / SPAN;
  pen.setTransform(scale, 0, 0, scale, MARGIN * scale, MARGIN * scale);
  draw(pen);
  const { data } = pen.getImageData(0, 0, resolution, resolution);

  const toOutside = new Float32Array(resolution ** 2);
  const toInside = new Float32Array(resolution ** 2);
  for (let i = 0; i < resolution ** 2; i++) {
    const cover = data[i * 4 + 3]! / 255;
    // A partly covered pixel holds the edge itself, which keeps the outline smooth.
    toOutside[i] = cover === 0 ? 0 : cover === 1 ? 1e9 : Math.max(0, cover - 0.5) ** 2;
    toInside[i] = cover === 1 ? 0 : cover === 0 ? 1e9 : Math.max(0, 0.5 - cover) ** 2;
  }
  squaredDistances(toOutside, resolution);
  squaredDistances(toInside, resolution);

  const relief = new Float32Array(resolution ** 2 * 2);
  for (let i = 0; i < resolution ** 2; i++) {
    const inside = (Math.sqrt(toOutside[i]!) - Math.sqrt(toInside[i]!)) / scale;
    const wall = Math.min(1, Math.max(0, inside / wallWidth));
    const away = Math.max(0, -inside);
    const rim = 0.24 * (1 - Math.exp(-away / 2.6)) * Math.exp(-((away / 8) ** 2));
    relief[i * 2] = rim - wall * wall * (3 - 2 * wall);
    relief[i * 2 + 1] = Math.min(1, Math.max(0, 0.5 + inside / 1.6));
  }
  // Sand slumps: no crease survives in it.
  soften(relief, resolution, Math.round(1.1 * scale));
  return relief;
}

/** Averages the heights over a small square, twice, which is close to a Gaussian blur. */
function soften(relief: Float32Array, size: number, reach: number) {
  const line = new Float32Array(size);
  const pass = (offset: number, stride: number) => {
    for (let i = 0; i < size; i++) line[i] = relief[(offset + i * stride) * 2]!;
    const at = (i: number) => line[Math.min(size - 1, Math.max(0, i))]!;
    let sum = 0;
    for (let i = -reach; i <= reach; i++) sum += at(i);
    for (let i = 0; i < size; i++) {
      relief[(offset + i * stride) * 2] = sum / (2 * reach + 1);
      sum += at(i + reach + 1) - at(i - reach);
    }
  };
  for (let round = 0; round < 2; round++) {
    for (let x = 0; x < size; x++) pass(x, size);
    for (let y = 0; y < size; y++) pass(y * size, 1);
  }
}

/** Squared distance from every cell to the nearest zero, in place (Felzenszwalb and Huttenlocher). */
function squaredDistances(grid: Float32Array, size: number) {
  const line = new Float32Array(size);
  const at = new Int32Array(size);
  const from = new Float32Array(size + 1);
  const pass = (offset: number, stride: number) => {
    for (let i = 0; i < size; i++) line[i] = grid[offset + i * stride]!;
    let k = 0;
    at[0] = 0;
    from[0] = -Infinity;
    from[1] = Infinity;
    for (let q = 1; q < size; q++) {
      const crossing = () => (line[q]! + q * q - line[at[k]!]! - at[k]! ** 2) / (2 * (q - at[k]!));
      let s = crossing();
      while (s <= from[k]!) {
        k--;
        s = crossing();
      }
      at[++k] = q;
      from[k] = s;
      from[k + 1] = Infinity;
    }
    k = 0;
    for (let q = 0; q < size; q++) {
      while (from[k + 1]! < q) k++;
      grid[offset + q * stride] = (q - at[k]!) ** 2 + line[at[k]!]!;
    }
  };
  for (let x = 0; x < size; x++) pass(x, size);
  for (let y = 0; y < size; y++) pass(y * size, 1);
}
