import { lazy, Suspense } from 'react';
import { Link, Route, Switch } from 'wouter';
import { Home } from './home/Home.tsx';
import { ErrorBoundary } from './ui/ErrorBoundary.tsx';
import { PrintSymbol } from './ui/Print.tsx';

// The Stellar and signing code is large, so the homepage loads without it.
const StartFlow = lazy(() => import('./start/StartFlow.tsx').then((module) => ({ default: module.StartFlow })));
const DemoPage = lazy(() => import('./start/DemoPage.tsx').then((module) => ({ default: module.DemoPage })));
const FundsPage = lazy(() => import('./fund/FundsPage.tsx').then((module) => ({ default: module.FundsPage })));
const FundPage = lazy(() => import('./fund/FundPage.tsx').then((module) => ({ default: module.FundPage })));
const JoinPage = lazy(() => import('./fund/JoinPage.tsx').then((module) => ({ default: module.JoinPage })));
const StealPage = lazy(() => import('./steal/StealPage.tsx').then((module) => ({ default: module.StealPage })));

export function App() {
  return (
    <>
      <PrintSymbol />
      <ErrorBoundary>
        <Suspense fallback={<p className="loading">One moment…</p>}>
          <Switch>
            <Route path="/" component={Home} />
            <Route path="/start/:step?">{({ step }) => <StartFlow step={step} />}</Route>
            <Route path="/demo" component={DemoPage} />
            <Route path="/funds" component={FundsPage} />
            <Route path="/fund/:id/steal">{({ id }) => <StealPage key={id} id={id} />}</Route>
            <Route path="/fund/:id/:tab?">{({ id, tab }) => <FundPage key={id} id={id} tab={tab} />}</Route>
            <Route path="/join/:id">{({ id }) => <JoinPage id={id} />}</Route>
            <Route>
              <main className="loading">
                <h1>That page has wandered off</h1>
                <Link href="/" className="button">
                  Back to the start
                </Link>
              </main>
            </Route>
          </Switch>
        </Suspense>
      </ErrorBoundary>
    </>
  );
}
