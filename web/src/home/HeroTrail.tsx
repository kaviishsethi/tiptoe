import { PrintMark } from '../ui/Print.tsx';

const PRINTS = [
  {
    x: 790,
    y: 790,
    turn: 20,
    size: 118,
    left: true,
    label: { text: 'Mia, 1', x: 852, y: 842, size: 40, anchor: 'start' },
  },
  {
    x: 930,
    y: 716,
    turn: 34,
    size: 158,
    left: false,
    label: { text: 'Mia, 3', x: 1004, y: 776, size: 44, anchor: 'start' },
  },
  {
    x: 900,
    y: 505,
    turn: 20,
    size: 212,
    left: true,
    label: { text: 'Mia, 6', x: 1010, y: 588, size: 50, anchor: 'start' },
  },
  {
    x: 1156,
    y: 370,
    turn: 34,
    size: 292,
    left: false,
    label: { text: 'Mia, 8!', x: 1036, y: 318, size: 62, anchor: 'end' },
  },
] as const;

export function HeroTrail() {
  return (
    <svg
      className="hero-trail"
      viewBox="718 170 590 690"
      role="img"
      aria-label="One child’s tiptoe footprints at ages 1, 3, 6 and 8, each bigger than the last"
    >
      {PRINTS.map(({ label, ...print }, index) => (
        <g key={label.text} className="step" style={{ '--i': index }}>
          <PrintMark {...print} />
          <text x={label.x} y={label.y} fontSize={label.size} textAnchor={label.anchor}>
            {label.text}
          </text>
        </g>
      ))}
    </svg>
  );
}
