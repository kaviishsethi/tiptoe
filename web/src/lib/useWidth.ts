import { useLayoutEffect, useRef, useState, type RefObject } from 'react';

/** The width of an element, kept up to date. Zero until it is first measured. */
export function useWidth<T extends HTMLElement>(): [RefObject<T | null>, number] {
  const element = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      // Browsers can report a passing zero, which would drop a drawing and start it again.
      if (entry!.contentRect.width > 0) setWidth(entry!.contentRect.width);
    });
    observer.observe(element.current!);
    return () => observer.disconnect();
  }, []);
  return [element, width];
}
