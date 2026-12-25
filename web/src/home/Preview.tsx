// Not from the SDK's front door: that would bring the Stellar code onto the homepage.
import { returnsIn } from '@tiptoe/sdk/history';
import { useRef, useState } from 'react';
import { growthLine, type GrowthPoint } from '../lib/growth.ts';
import { formatDollars, formatWhole } from '../lib/money.ts';
import { YEAR } from '../lib/time.ts';
import { GrowthChart } from '../ui/GrowthChart.tsx';
import { Bars, Down, Invite, Lock, Pie, Wallet } from '../ui/Icons.tsx';
import { Sand, type SandFrame } from '../ui/Sand.tsx';
import { groundAfter, nextDay } from './beach.ts';
import { EXAMPLE_PLAN } from './examplePlan.ts';

const FIRST_YEAR = 2022;
const YEARS = 4;
const WEEKS = 52;
const { stocks, bills, gold } = EXAMPLE_PLAN.stages[0]!;
/** The middle of each range in the plan's first stage, which is what the trading rules aim for. */
const MIX = { stocks, bills, gold } as const;
const ASSETS = ['stocks', 'bills', 'gold'] as const;

/** $500 to begin with, $15 a week and $150 each birthday, through what 2022 to 2025 really
 * returned. A year's return is spread evenly over its weeks, as in a demo fund. */
const PAST = Array.from({ length: YEARS * WEEKS + 1 }).reduce<GrowthPoint[]>((points, _, week) => {
  const before = points.at(-1);
  const gift = week === 0 ? 500 : 15 + (week % WEEKS === 0 ? 150 : 0);
  const year = returnsIn(FIRST_YEAR + Math.max(0, Math.floor((week - 1) / WEEKS)));
  const growth = ASSETS.reduce(
    (sum, asset) => sum + ((MIX[asset].min + MIX[asset].max) / 200) * ((1 + year[asset] / 100) ** (1 / WEEKS) - 1),
    0,
  );
  points.push({
    time: week * (YEAR / WEEKS),
    putIn: (before?.putIn ?? 0) + gift,
    value: (before?.value ?? 0) * (1 + growth) + gift,
  });
  return points;
}, []);

/** The phone's outline, in the same pixels as .phone in home.css. */
const PHONE = { width: 336, height: 700, corner: 58 };
/** Sand it has pushed aside, all the way round. */
const GAP = 9;

const hollow = {
  key: 'phone',
  draw: (pen: CanvasRenderingContext2D) => {
    const unit = 100 / (PHONE.height + 2 * GAP);
    const width = (PHONE.width + 2 * GAP) * unit;
    pen.beginPath();
    pen.roundRect(50 - width / 2, 0, width, 100, (PHONE.corner + GAP) * unit);
    pen.fill();
  },
};

/** The app's first screen on a phone half sunk in the sand, with four real years on it. The line works, as it does in the app. */
export function Preview() {
  const [chosen, setChosen] = useState<number | null>(null);
  const phone = useRef<HTMLDivElement>(null);
  const point = PAST[chosen ?? PAST.length - 1]!;
  const age = 4 + Math.floor(point.time / YEAR);

  function scene(frame: SandFrame) {
    const place = phone.current!.getBoundingClientRect();
    const sand = phone.current!.closest('section')!.getBoundingClientRect();
    return {
      ...nextDay(frame),
      prints: [],
      drawing: {
        ...hollow,
        x: place.left + place.width / 2 - sand.left,
        y: place.top + place.height / 2 - sand.top,
        size: PHONE.height + 2 * GAP,
        depth: 0.5,
        ink: 0,
      },
      camera: groundAfter(frame),
    };
  }

  return (
    <>
      <Sand scene={scene} />
      <figure className="preview">
        <div className="phone" ref={phone}>
          <div className="screen">
            <div className="status" aria-hidden="true">
              <span>9:41</span>
              <Signal />
            </div>
            <div className="phone-bar" aria-hidden="true">
              <img src="/logo/icon.svg" alt="" width="30" height="30" />
              <span className="switcher">
                Mia <Down />
              </span>
              <Invite />
            </div>
            <p className="worth">
              <span className="when">{chosen === null ? 'Worth today' : `Worth at ${age}`}</span>
              <strong>{formatDollars(point.value.toFixed(2))}</strong>
              <span className={point.value >= point.putIn ? 'change up' : 'change'}>{growthLine(point)}</span>
            </p>
            <GrowthChart
              points={PAST}
              chosen={chosen}
              onChoose={setChosen}
              describe={({ value, putIn }) => `Worth ${formatWhole(value)}, ${formatWhole(putIn)} put in`}
            />
            <p className="locked">
              <Lock /> Opens when Mia turns 18
            </p>
            <div className="phone-foot" aria-hidden="true">
              <span className="button">Add money</span>
              <ul>
                <li>
                  <Wallet /> Fund
                </li>
                <li>
                  <Bars /> Future
                </li>
                <li>
                  <Pie /> Plan
                </li>
              </ul>
            </div>
          </div>
        </div>
        <figcaption>$15 a week from {FIRST_YEAR} to {FIRST_YEAR + YEARS - 1}, as those years really went</figcaption>
      </figure>
    </>
  );
}

/** Bars, wifi and battery, as they sit at the top of any phone. */
const Signal = () => (
  <svg viewBox="0 0 66 13" width="66" height="13" fill="currentColor">
    <rect y="8" width="3" height="5" rx="1" />
    <rect x="4.7" y="5.5" width="3" height="7.5" rx="1" />
    <rect x="9.4" y="3" width="3" height="10" rx="1" />
    <rect x="14.1" y="0.5" width="3" height="12.5" rx="1" />
    <g fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M22.4 4.900a9.6 9.6 0 0 1 13.2 0" />
      <path d="M25 8.100a5.9 5.9 0 0 1 8 0" />
    </g>
    <circle cx="29" cy="11.2" r="1.6" />
    <rect x="41" y="1" width="21" height="11" rx="3.3" fill="none" stroke="currentColor" opacity="0.4" />
    <rect x="42.7" y="2.7" width="17.6" height="7.6" rx="1.9" />
    <path d="M63.5 4.700v3.600a2 2 0 0 0 0-3.600z" opacity="0.45" />
  </svg>
);
