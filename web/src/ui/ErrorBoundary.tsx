import { Component, type ReactNode } from 'react';

/** The last resort when a screen fails to load or draw. Everything that matters is already saved. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="loading">
        <h1>This page didn’t load</h1>
        <p>Your funds and your key are still saved in this browser.</p>
        <button type="button" className="button" onClick={() => location.reload()}>
          Load it again
        </button>
      </main>
    );
  }
}
