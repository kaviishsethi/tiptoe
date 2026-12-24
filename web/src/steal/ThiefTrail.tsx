import { PrintMark } from '../ui/Print.tsx';

const TRIES = 4;
const STRIDE = 150;

/** The thief creeps one print closer with each try. The lock doesn't move. */
export function ThiefTrail({ tries }: { tries: number }) {
  return (
    <svg className="thief-trail" viewBox="0 0 800 170" aria-hidden="true">
      {Array.from({ length: TRIES }, (_, index) => {
        const left = index % 2 === 0;
        const print = <PrintMark x={60 + index * STRIDE} y={left ? 45 : 122} size={82} turn={left ? 80 : 98} left={left} />;
        return (
          <g key={index}>
            <g className="thief-next">{print}</g>
            {index < tries && <g className="step">{print}</g>}
          </g>
        );
      })}
      <g className="big-lock" transform="translate(655 10)">
        <path d="M32 72V46a38 38 0 0 1 76 0v26" fill="none" strokeWidth="18" strokeLinecap="round" />
        <rect y="66" width="140" height="88" rx="16" />
        <circle cx="70" cy="104" r="11" />
        <path d="M70 104v22" fill="none" strokeWidth="10" strokeLinecap="round" />
      </g>
    </svg>
  );
}
