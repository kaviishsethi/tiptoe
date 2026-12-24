const SHAPE = (
  <>
    <path d="M11 71C11 56 30 47 52 44C74 41 92 47 92 64C92 79 82 89 68 89C57 89 52 85.5 42 86C26 87 11 85 11 71Z" />
    <ellipse cx="12.6" cy="43.5" rx="6.6" ry="7.6" transform="rotate(-28 12.6 43.5)" />
    <ellipse cx="27" cy="31" rx="7.2" ry="8.4" transform="rotate(-18 27 31)" />
    <ellipse cx="43.2" cy="23" rx="7.8" ry="9.4" transform="rotate(-9 43.2 23)" />
    <ellipse cx="60.7" cy="19" rx="8.4" ry="10.4" transform="rotate(-2 60.7 19)" />
    <ellipse cx="81.5" cy="21.5" rx="11" ry="14.5" transform="rotate(10 81.5 21.5)" />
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
      transform={`translate(${x} ${y}) rotate(${turn}) scale(${left ? scale : -scale} ${scale}) translate(-52 -50)`}
    />
  );
}
