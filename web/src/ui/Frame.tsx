import type { ReactNode } from 'react';
import { Link } from 'wouter';

interface FrameProps {
  children: ReactNode;
  dark?: boolean;
  /** A fund whose minutes stand for years. The notice has to say so wherever its figures are shown. */
  demo?: boolean;
  /** Sand behind the whole screen. */
  backdrop?: ReactNode;
  /** What sits beside the logo. A link to every fund, unless a screen has its own. */
  bar?: ReactNode;
}

/** The top bar and test-money notice shared by every screen inside the app. */
export function Frame({ children, dark = false, demo = false, backdrop, bar }: FrameProps) {
  return (
    <div className={`frame${dark ? ' dark' : ''}${backdrop ? ' sandy' : ''}`}>
      {backdrop && <div className="backdrop">{backdrop}</div>}
      <p className="test-notice">
        {demo ? 'Demo: one minute is a year. Test money only.' : 'Stellar test network. Test money only.'}
      </p>
      <header className="app-bar">
        <Link href="/" className="logo">
          <img src={dark ? '/logo/lockup-light.svg' : '/logo/lockup.svg'} alt="Tiptoe home" width="112" height="36" />
        </Link>
        {bar ?? (
          <Link href="/funds" className="bar-link">
            Your funds
          </Link>
        )}
      </header>
      <main>{children}</main>
    </div>
  );
}
