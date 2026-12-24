import { lazy, useState, type ComponentType } from 'react';

/** A screen fetched when it is needed, or ahead of time with `load`. React's own `lazy` shows the
 * waiting screen for a moment even when the code is already here, and this doesn't. */
export function later<P extends object>(fetch: () => Promise<ComponentType<P>>) {
  let ready: ComponentType<P> | undefined;
  const load = async () => {
    ready = await fetch();
    return { default: ready };
  };
  const Fetched = lazy(load) as unknown as ComponentType<P>;
  function Screen(props: P) {
    // Settled once, so a screen already in use is never swapped for a fresh one.
    const [Shown] = useState<ComponentType<P>>(() => ready ?? Fetched);
    return <Shown {...props} />;
  }
  return Object.assign(Screen, { load });
}
