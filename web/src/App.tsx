import { Suspense, useEffect } from 'react';
import { Link, Route, Switch, useLocation } from 'wouter';
import { Home } from './home/Home.tsx';
import { later } from './lib/later.tsx';
import { ErrorBoundary } from './ui/ErrorBoundary.tsx';
import { Frame } from './ui/Frame.tsx';
import { PrintSymbol } from './ui/Print.tsx';
import { Waiting } from './ui/Waiting.tsx';
import { Walk } from './ui/Walk.tsx';

// The Stellar and signing code is large, so the homepage loads without it.
const StartFlow = later(() => import('./start/StartFlow.tsx').then((module) => module.StartFlow));
const DemoPage = later(() => import('./start/DemoPage.tsx').then((module) => module.DemoPage));
const FundsPage = later(() => import('./fund/FundsPage.tsx').then((module) => module.FundsPage));
const FundPage = later(() => import('./fund/FundPage.tsx').then((module) => module.FundPage));
const JoinPage = later(() => import('./fund/JoinPage.tsx').then((module) => module.JoinPage));
const StealPage = later(() => import('./steal/StealPage.tsx').then((module) => module.StealPage));
const SCREENS = [StartFlow, DemoPage, FundsPage, FundPage, JoinPage, StealPage];

/** Once the first page has settled, fetches the rest, so that opening the app has nothing to wait for. */
const GET_AHEAD = 1_500;

export function App() {
  const [pathname] = useLocation();
  useEffect(() => {
    if (!location.hash) window.scrollTo(0, 0);
  }, [pathname]);
  useEffect(() => {
    const timer = setTimeout(() => {
      // One that fails is fetched again, and reported, when it is opened.
      for (const screen of SCREENS) screen.load().catch(() => undefined);
    }, GET_AHEAD);
    return () => clearTimeout(timer);
  }, []);

  return (
    <>
      <PrintSymbol />
      <ErrorBoundary>
        <Suspense fallback={<Waiting>One moment</Waiting>}>
          <Switch>
            <Route path="/" component={Home} />
            <Route path="/start/:step?">{({ step }) => <StartFlow step={step} />}</Route>
            <Route path="/demo" component={DemoPage} />
            <Route path="/funds" component={FundsPage} />
            <Route path="/fund/:id/steal">{({ id }) => <StealPage key={id} id={id} />}</Route>
            <Route path="/fund/:id/:tab?">{({ id, tab }) => <FundPage key={id} id={id} tab={tab} />}</Route>
            <Route path="/join/:id">{({ id }) => <JoinPage id={id} />}</Route>
            <Route>
              <Frame backdrop={<Walk birthdays={12} along={1} />}>
                <div className="start">
                  <h1>That page has wandered off</h1>
                  <p className="lead">The link may be old, or missing a piece.</p>
                  <div className="actions">
                    <Link href="/" className="button">
                      Back to the start
                    </Link>
                    <Link href="/funds" className="button quiet">
                      Your funds
                    </Link>
                  </div>
                </div>
              </Frame>
            </Route>
          </Switch>
        </Suspense>
      </ErrorBoundary>
    </>
  );
}
