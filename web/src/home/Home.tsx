import { useEffect } from 'react';
import { Link } from 'wouter';
import { PlanChart } from '../ui/PlanChart.tsx';
import { BigLock } from '../ui/Icons.tsx';
import { EXAMPLE_PLAN, EXAMPLE_START, exampleAge } from './examplePlan.ts';
import { HeroTrail } from './HeroTrail.tsx';

export function Home() {
  // The browser looks for the #section before React has drawn it, so go there once it exists.
  useEffect(() => {
    if (location.hash) document.querySelector(location.hash)?.scrollIntoView();
  }, []);

  return (
    <div className="home">
      <header className="home-header">
        <img src="/logo/lockup.svg" alt="Tiptoe" width="180" height="58" />
        <a href="#how">How it works</a>
        <a href="#lock">The lock</a>
        <a href="#grandparents">For grandparents</a>
        <Link href="/funds" className="button">
          Open app
        </Link>
      </header>
      <main>
        <div className="hero">
          <div className="hero-copy">
            <h1>Savings that grow up with your child</h1>
            <p>
              The whole family adds a little each month. It goes into treasury bills, stocks and gold, and gets safer as
              they get older.
            </p>
            <Link href="/start" className="button">
              Start a fund
            </Link>
            <Link href="/demo" className="text-link">
              Try it with a demo fund
            </Link>
            <ul className="ticks">
              <li>The money sits in a vault on Stellar that only a parent can open.</li>
              <li>AI keeps the plan on track, but can never take money out.</li>
            </ul>
            <small>
              Investments can fall as well as rise. For now, this runs on Stellar’s test network with test money.
            </small>
          </div>
          <HeroTrail />
        </div>

        <section id="how" className="home-section">
          <h2>Bolder while they’re little, steadier as they grow</h2>
          <div className="how">
            <div>
              <h3>You say what you hope for</h3>
              <p>
                In your own words. AI turns them into a plan you can read in a minute, with what a bad year could look
                like.
              </p>
            </div>
            <div>
              <h3>You approve it</h3>
              <p>Your signature sets the limits. The contract holds the AI to them on every trade.</p>
            </div>
            <div>
              <h3>Family adds to it</h3>
              <p>Each birthday leaves a footprint, sized by how much everyone has put in.</p>
            </div>
          </div>
          <PlanChart plan={EXAMPLE_PLAN} start={EXAMPLE_START} ageAt={exampleAge} />
          <p className="note">An example plan for a four-year-old. Yours will depend on what you tell us.</p>
        </section>

        <section id="lock" className="home-section dark">
          <div className="lock-copy">
            <h2>Locked until the day you choose</h2>
            <p>
              <b>Nobody can open it early.</b> The date is set once and can’t be moved by you, by us or by anyone who
              rings up pretending to be either.
            </p>
            <p>
              <b>The AI can move money between approved funds. It can’t take any out.</b> Even if someone stole its key,
              the contract would turn them away.
            </p>
            <p>
              <b>Quantum-safe withdrawals.</b> This money may sit for up to 18 years, and today’s usual signatures may
              not stay safe that long. Yours is made to.
            </p>
            <Link href="/demo" className="button light">
              Make a demo fund and try to rob it
            </Link>
          </div>
          <svg className="home-lock" viewBox="-8 0 156 162" aria-hidden="true">
            <BigLock />
          </svg>
        </section>

        <section id="grandparents" className="home-section grandparents">
          <div>
            <h2>For grandparents, a link is enough</h2>
            <p>
              Open it, pick an amount, done. No account, no app and nothing to install. Add once for a birthday, or a
              little every month and stop whenever you like.
            </p>
            <Link href="/start" className="button">
              Start a fund
            </Link>
          </div>
          <p className="family-words">
            Grandpa’s birthday $50
            <br />
            Auntie Jo, $20 a month
          </p>
        </section>
      </main>
      <footer className="home-footer">
        <p>
          Tiptoe runs on Stellar testnet. Every dollar and every fund here is a test one. This is not financial advice.
        </p>
      </footer>
    </div>
  );
}
