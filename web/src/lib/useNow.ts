import { useEffect, useState } from 'react';
import { now } from './time.ts';

/** The current time, refreshed every `seconds`. */
export function useNow(seconds = 1): number {
  const [time, setTime] = useState(now);
  useEffect(() => {
    const timer = setInterval(() => setTime(now()), seconds * 1000);
    return () => clearInterval(timer);
  }, [seconds]);
  return time;
}
