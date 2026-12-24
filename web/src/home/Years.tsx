import { useEffect, useRef, useState } from 'react';
import { formatWhole } from '../lib/money.ts';
import { ASSETS, stageAt, stageMix } from '../lib/plan.ts';
import { reliefOf, type SandPrint, type Sky } from '../lib/sand.ts';
import { YEAR } from '../lib/time.ts';
import { MixBar, Swatch } from '../ui/MixBar.tsx';
import { Sand, type SandFrame } from '../ui/Sand.tsx';
import { groundAt, morning, strideOf, sunset, YEARS } from './beach.ts';
import { EXAMPLE_PLAN } from './examplePlan.ts';

const FROM = 4;
const TO = FROM + YEARS;

/** An example family: $500 to begin with, then $50 a month and $150 each birthday. */
const putInBy = (age: number) => 500 + (age - FROM) * 750;

const WORDS = [
  { until: 9, text: 'Mostly stocks. There’s time to ride out a bad year.' },
  { until: 14, text: 'Half and half. The big swings start to settle.' },
  { until: TO, text: 'Mostly treasury bills. The day is close, so it plays safe.' },
  { until: Infinity, text: 'Eighteen. The lock opens.' },
];

/** One scroll walks from four to eighteen: a print each birthday, the mix settling, the day passing. */
export function Years() {
  const section = useRef<HTMLElement>(null);
  /** Years walked so far, in fractions. */
  const walked = useRef(0);
  const [age, setAge] = useState(FROM);
  const [, redraw] = useState(0);

  useEffect(() => {
    const follow = () => {
      const { top, height } = section.current!.getBoundingClientRect();
      const share = Math.min(1, Math.max(0, -top / (height - innerHeight)));
      // The last stretch stays on eighteen, so there is time to take it in.
      const next = Math.min(YEARS, (share / 0.94) * YEARS);
      if (next === walked.current) return;
      walked.current = next;
      setAge(FROM + Math.floor(next + 0.02));
      redraw((count) => count + 1);
    };
    follow();
    // The numbers in the sand use the brand's lettering, so draw again once it has arrived.
    let next = 0;
    void document.fonts.load('700 80px Gabarito').then(() => {
      redraw((count) => count + 1);
      // Work the numbers out one at a time while nothing is happening, not in the middle of a scroll.
      const prepare = (age: number) => {
        if (age > TO) return;
        reliefOf(numberDrawing(age));
        next = window.setTimeout(prepare, 60, age + 1);
      };
      next = window.setTimeout(prepare, 900, FROM);
    });
    addEventListener('scroll', follow, { passive: true });
    addEventListener('resize', follow);
    return () => {
      clearTimeout(next);
      removeEventListener('scroll', follow);
      removeEventListener('resize', follow);
    };
  }, []);

  function scene({ width, height, pointer }: SandFrame) {
    const years = walked.current;
    const wide = width > 900;
    const stride = strideOf(width);
    const most = Math.min(height * 0.34, wide ? 330 : 190);
    const camera = groundAt(years, width);
    const middle = height * (wide ? 0.56 : 0.55);
    const prints: SandPrint[] = Array.from({ length: YEARS + 1 }, (_, year) => {
      // The first is already there. The rest press in over the last part of the year before.
      const landed = year === 0 ? 1 : Math.min(1, Math.max(0, (years - year + 0.24) / 0.22));
      const size = most * Math.sqrt(putInBy(FROM + year) / putInBy(TO));
      const left = year % 2 === 0;
      return {
        x: year * stride - camera.x,
        y: middle + (left ? -1 : 1) * height * 0.085,
        size,
        turn: left ? 84 : 96,
        left,
        depth: landed,
        ink: landed,
      };
    });
    const shown = FROM + Math.floor(years + 0.02);
    // The number is smoothed over as a birthday nears, and written again.
    const since = years - Math.floor(years + 0.02);
    const fresh =
      shown === TO || years < 0.5
        ? 1
        : Math.min(1, Math.max(0, (since + 0.02) / 0.12), Math.max(0, (0.98 - since) / 0.12));
    const passed = years / YEARS;
    const between = (from: number, to: number) => from + (to - from) * passed;
    const high = Math.sin(Math.PI * passed);
    const [dawn, dusk] = [morning, sunset].map((sky) => sky({ width, height, pointer: null })) as [Sky, Sky];
    const size = wide ? Math.min(height * 0.62, width * 0.36) : width * 0.62;
    return {
      prints,
      drawing: {
        ...numberDrawing(shown),
        x: wide ? width * 0.95 - size * 0.5 : width * 0.33,
        y: wide ? height * 0.42 : height * 0.28,
        size,
        depth: fresh,
        ink: 0,
      },
      // The sun crosses the sky while the child grows up, from where the first screen left it.
      light: {
        x: pointer?.x ?? between(dawn.light.x, dusk.light.x),
        y: pointer?.y ?? between(dawn.light.y - height, dusk.light.y) - height * 0.4 * high,
        height: between(dawn.light.height, dusk.light.height) + height * 0.29 * high,
      },
      hour: between(dawn.hour, dusk.hour),
      camera,
    };
  }

  const mix = stageMix(stageAt(EXAMPLE_PLAN, (Math.min(age, TO - 1) - FROM) * YEAR));
  const words = WORDS.find(({ until }) => age < until)!;
  return (
    <section className="years" ref={section} aria-labelledby="years-title">
      <div className="years-view">
        <Sand scene={scene} />
        <h2 id="years-title">Bolder while they’re little, steadier as they grow</h2>
        <div className="years-now">
          <p className="years-words" key={words.text}>
            {words.text}
          </p>
          <p className="years-money">
            <span>Put in by {age}</span>
            <strong>{formatWhole(putInBy(age))}</strong>
          </p>
          <div className="years-mix">
            <MixBar mix={mix} />
            <ul>
              {ASSETS.filter(({ id }) => mix[id] > 0).map(({ id, name }) => (
                <li key={id}>
                  <Swatch asset={id} />
                  {name} <b>{mix[id]}%</b>
                </li>
              ))}
            </ul>
          </div>
          <p className="note">An example family and plan. Yours will depend on what you tell us.</p>
        </div>
      </div>
    </section>
  );
}

const numberDrawing = (age: number) => ({
  key: `${age} ${document.fonts.check('700 80px Gabarito')}`,
  draw: (pen: CanvasRenderingContext2D) => {
    pen.font = '700 100px Gabarito, sans-serif';
    pen.textAlign = 'center';
    pen.fillText(String(age), 50, 85, 112);
  },
});
