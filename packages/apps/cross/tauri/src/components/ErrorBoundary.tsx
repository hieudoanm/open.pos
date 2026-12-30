'use client';

import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';
import { PiWarningCircle, PiArrowCounterClockwise } from 'react-icons/pi';

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Open POS render failure', error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="grid min-h-dvh place-items-center p-6">
        <div className="card bg-base-100 border-base-300 w-full max-w-lg border shadow-xl">
          <div className="card-body items-center text-center">
            <PiWarningCircle className="text-error size-10" />
            <h1 className="text-xl font-black">Something went wrong</h1>
            <p className="text-base-content/60 text-sm">
              The interface hit an unexpected error. Your workspace data is
              stored separately and has not been modified.
            </p>
            <pre className="bg-base-200 mt-2 max-h-32 w-full overflow-auto rounded-xl p-3 text-left font-mono text-xs">
              {this.state.error.message}
            </pre>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button
                className="btn btn-primary btn-sm"
                onClick={() => this.setState({ error: null })}>
                <PiArrowCounterClockwise /> Try again
              </button>
              <button
                className="btn btn-outline btn-sm"
                onClick={() => window.location.reload()}>
                Reload app
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }
}
