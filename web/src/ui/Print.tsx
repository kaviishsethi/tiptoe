/** A left foot, built from two circles joined by a straight outer edge and one inner arch. */
const SHAPE = (
  <>
    <path d="M25.7 59.7A25 25 0 1 1 70.8 67.8A30 30 0 0 0 65.9 81.9A17.5 17.5 0 0 1 31.5 84.5Z" />
    <ellipse cx="67.9" cy="20.3" rx="9.8" ry="10.6" transform="rotate(28 67.9 20.3)" />
    <ellipse cx="49.6" cy="19.6" rx="6.4" ry="6.8" />
    <ellipse cx="36" cy="23.3" rx="5.8" ry="6.1" transform="rotate(-25 36 23.3)" />
    <ellipse cx="26" cy="31.4" rx="5.2" ry="5.4" transform="rotate(-47 26 31.4)" />
    <circle cx="20.2" cy="41.5" r="4.65" />
  </>
);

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
