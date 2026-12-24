import { PrintMark } from '../ui/Print.tsx';

const PRINTS = [
  {
    x: 770,
    y: 805,
    turn: 14,
    size: 95,
    left: true,
    label: { text: 'Mia, 1', x: 836, y: 828, size: 40, anchor: 'start' },
  },
  {
    x: 905,
    y: 672,
    turn: 24,
    size: 135,
    left: false,
    label: { text: 'Mia, 3', x: 988, y: 712, size: 44, anchor: 'start' },
  },
  {
    x: 905,
    y: 470,
    turn: 10,
    size: 195,
    left: true,
    label: { text: 'Mia, 6', x: 1020, y: 520, size: 50, anchor: 'start' },
  },
  {
    x: 1168,
    y: 330,
    turn: 22,
    size: 290,
    left: false,
    label: { text: 'Mia, 8!', x: 1010, y: 250, size: 62, anchor: 'end' },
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
