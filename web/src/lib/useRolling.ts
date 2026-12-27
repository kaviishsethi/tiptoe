import { useEffect, useRef, useState } from 'react';

const ROLL = 900;

/** A number that counts to its new value when money arrives. It starts on its first value, not at zero. */
export function useRolling(value: number, instant = false): number {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    // Markets nudge the value every few seconds. Only a real change is worth the show.
    const jump = Math.abs(value - from.current);
    if (instant || jump < 1 || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      from.current = value;
      setShown(value);
      return;
    }
    const start = from.current;
    let request = 0;
    let began: number | null = null;
    const roll = (now: number) => {
      began ??= now;
      const t = Math.min(1, (now - began) / ROLL);
      from.current = start + (value - start) * (1 - (1 - t) ** 4);
      setShown(from.current);
      if (t < 1) request = requestAnimationFrame(roll);
    };
    request = requestAnimationFrame(roll);
    return () => cancelAnimationFrame(request);
  }, [value]);
  return shown;
}
