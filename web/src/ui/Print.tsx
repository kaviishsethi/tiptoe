/** A left foot, built from two circles joined by a straight outer edge and one inner arch. */
const SOLE = 'M25.7 59.7A25 25 0 1 1 70.8 67.8A30 30 0 0 0 65.9 81.9A17.5 17.5 0 0 1 31.5 84.5Z';
/** Centre, radii and tilt in degrees, from the big toe. */
const TOES = [
  [67.9, 20.3, 9.8, 10.6, 28],
  [49.6, 19.6, 6.4, 6.8, 0],
  [36, 23.3, 5.8, 6.1, -25],
  [26, 31.4, 5.2, 5.4, -47],
  [20.2, 41.5, 4.65, 4.65, 0],
] as const;

const SHAPE = (
  <>
    <path d={SOLE} />
    {TOES.map(([x, y, rx, ry, turn]) => (
      <ellipse key={x} cx={x} cy={y} rx={rx} ry={ry} transform={`rotate(${turn} ${x} ${y})`} />
    ))}
  </>
);

/** The same foot on a canvas, in its 100 by 100 box. */
export function drawPrint(pen: CanvasRenderingContext2D) {
  const foot = new Path2D(SOLE);
  for (const [x, y, rx, ry, turn] of TOES) {
    const toe = new Path2D();
    toe.ellipse(x, y, rx, ry, (turn * Math.PI) / 180, 0, Math.PI * 2);
    foot.addPath(toe);
  }
  pen.fill(foot);
}

/** Defines the brand's footprint once per page, for every `PrintMark` to reuse. */
export function PrintSymbol() {
  return (
    <svg width="0" height="0" className="print-symbol" aria-hidden="true">
      <symbol id="print" viewBox="0 0 100 100" overflow="visible">
        {SHAPE}
      </symbol>
    </svg>
  );
}

interface PrintMarkProps {
  x: number;
  y: number;
  /** A print is about 0.62 of this wide and 0.89 of it long. */
  size: number;
  /** Degrees clockwise from pointing up. */
  turn: number;
  left: boolean;
}

/** One print inside an SVG, centred on (x, y). */
export function PrintMark({ x, y, size, turn, left }: PrintMarkProps) {
  const scale = size / 100;
  return (
    <use
      href="#print"
      width="100"
      height="100"
      transform={`translate(${x} ${y}) rotate(${turn}) scale(${left ? scale : -scale} ${scale}) translate(-47 -53.8)`}
    />
  );
}
