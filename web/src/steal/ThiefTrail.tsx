import { BigLock } from '../ui/Icons.tsx';
import { PrintMark } from '../ui/Print.tsx';

const TRIES = 4;
const STRIDE = 150;

/** The thief creeps one print closer with each try. The lock doesn't move. */
export function ThiefTrail({ tries }: { tries: number }) {
  return (
    <svg className="thief-trail" viewBox="0 0 800 170" aria-hidden="true">
      {Array.from({ length: TRIES }, (_, index) => {
        const left = index % 2 === 0;
        const print = (
          <PrintMark x={60 + index * STRIDE} y={left ? 45 : 122} size={82} turn={left ? 80 : 98} left={left} />
        );
        return (
          <g key={index}>
            <g className="thief-next">{print}</g>
            {index < tries && <g className="step">{print}</g>}
          </g>
        );
      })}
      <g transform="translate(655 5)">
        <BigLock />
      </g>
    </svg>
  );
}
