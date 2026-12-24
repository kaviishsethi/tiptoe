import type { ReactNode } from 'react';
import { Link } from 'wouter';
import { usingSampleData } from '../client.ts';

/** Header and test-money notice shared by every screen inside the app. */
export function Frame({ children, dark = false }: { children: ReactNode; dark?: boolean }) {
  return (
    <div className={dark ? 'frame dark' : 'frame'}>
      <header>
        <p className="test-notice">
          {usingSampleData && <b>Sample data. </b>}
          Stellar testnet. All money here is test money.
        </p>
        <div className="app-header">
          <Link href="/" className="logo">
            <img src={dark ? '/logo/lockup-light.svg' : '/logo/lockup.svg'} alt="Tiptoe home" width="149" height="48" />
          </Link>
          <Link href="/funds">Your funds</Link>
        </div>
      </header>
      <main>{children}</main>
    </div>
  );
}
