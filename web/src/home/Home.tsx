import { useEffect } from 'react';
import { Link } from 'wouter';
import { FamilySand } from './FamilySand.tsx';
import { HeroSand } from './HeroSand.tsx';
import { NightLock } from './NightLock.tsx';
import { Preview } from './Preview.tsx';
import { Years } from './Years.tsx';

export function Home() {
  // The browser looks for the #section before React has drawn it, so go there once it exists.
  useEffect(() => {
    if (location.hash) document.querySelector(location.hash)?.scrollIntoView();
  }, []);

  return (
    <div className="home">
      <header className="home-header">
        <img src="/logo/lockup.svg" alt="Tiptoe" width="124" height="40" />
        <nav aria-label="On this page">
          <a href="#how">How it works</a>
          <a href="#lock">The lock</a>
          <a href="#family">For family</a>
        </nav>
        <Link href="/funds" className="button small">
          Open app
        </Link>
      </header>
      <main className="beach">
        <div className="hero">
          <HeroSand />
          <div className="hero-copy">
            <h1>Savings that grow up with your child</h1>
            <p className="lead">
              Family adds a little each month. It’s invested in stocks, treasury bills and gold, gets steadier with age,
              and stays locked until the birthday you choose.
            </p>
            <div className="actions">
              <Link href="/start" className="button">
                Start a fund
              </Link>
              <Link href="/demo" className="button quiet">
                Try a demo fund
              </Link>
            </div>
            <p className="note">
              Investments can fall as well as rise. For now, this runs on Stellar’s test network with test money.
            </p>
          </div>
        </div>

        <Years />

        <div className="after">
          <section id="lock" className="home-section dark">
            <NightLock />
            <div className="lock-copy">
              <h2>Locked until the day you choose</h2>
              <p>
                <b>Nobody can open it early.</b> The date is set once and can’t be moved by you, by us or by anyone who
                rings up pretending to be either.
              </p>
              <p>
                <b>The AI’s key can move money between approved funds. It can’t take any out.</b> Even if someone stole
                it, the contract would turn them away.
              </p>
              <p>
                <b>Both keys are quantum-safe.</b> NIST will disallow today’s usual signatures after 2035, while a
                newborn’s fund opens in 2044. Yours and the AI’s use ML-DSA-65, verified directly by Stellar.
              </p>
              <Link href="/demo" className="button">
                Make a demo fund and try to rob it
              </Link>
            </div>
          </section>

          <section id="how" className="home-section">
            <div className="how">
              <h2>
                You decide.
                <br />
                It does the rest.
              </h2>
              <div>
                <h3>You say what you hope for</h3>
                <p>
                  Two quick questions, and anything else in your own words. AI turns them into a plan you can read in a
                  minute, with what a bad year could look like.
                </p>
              </div>
              <div>
                <h3>You approve it</h3>
                <p>Your signature sets the limits. The contract holds every trade to them.</p>
              </div>
              <div>
                <h3>It keeps itself on track</h3>
                <p>
                  Fixed rules keep the mix inside your plan and move it towards safety as the date gets closer. They
                  can’t take money out.
                </p>
              </div>
            </div>
            <Preview />
          </section>

          <section id="family" className="family">
            <FamilySand />
            <div className="family-copy">
              <h2>Walk with them</h2>
              <p className="lead">
                Send grandparents a link: they pick an amount and it’s done. No account, no app, nothing to install. The
                same link shows them how it’s growing.
              </p>
              <Link href="/start" className="button">
                Start a fund
              </Link>
            </div>
          </section>
        </div>
      </main>
      <footer className="home-footer">
        <p>
          Tiptoe runs on Stellar testnet. Every dollar and every fund here is a test one. This is not financial advice.
        </p>
      </footer>
    </div>
  );
}
