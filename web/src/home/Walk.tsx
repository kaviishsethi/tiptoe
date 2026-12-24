import { PrintMark } from '../ui/Print.tsx';

const AGES = [4, 6, 8, 11, 14, 18];

/** One child's prints, birthday by birthday, each a little bigger. */
export function Walk() {
  let x = 0;
  const steps = AGES.map((age, index) => {
    const size = 74 + index * 24;
    x += size * 0.9;
    const step = { age, size, x, y: index % 2 ? 176 : 92, left: index % 2 === 0 };
    x += size * 0.32;
    return step;
  });
  return (
    <svg
      className="home-walk"
      viewBox={`20 0 ${Math.ceil(x) + 60} 290`}
      role="img"
      aria-label="Footprints from age 4 to 18, each bigger than the last"
    >
      {steps.map(({ age, ...print }, index) => (
        <g key={age}>
          <g className="step" style={{ '--i': index }}>
            <PrintMark {...print} turn={print.left ? 84 : 96} />
          </g>
          <text x={print.x} y="284" textAnchor="middle">
            {age}
          </text>
        </g>
      ))}
    </svg>
  );
}
