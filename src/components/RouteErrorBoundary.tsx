import React from 'react';
import { AlertTriangle } from 'lucide-react';

interface Props {
  children: React.ReactNode;
  /** Compact fallback for overlays (calls, popups) that sit over other screens. */
  compact?: boolean;
  /** Called when the person dismisses a compact fallback. */
  onDismiss?: () => void;
}

interface State {
  error: Error | null;
}

/**
 * Catches render-time crashes anywhere in the routed screen tree and shows a
 * recovery UI instead of leaving a blank/frozen frame on screen. Resets
 * automatically when the route (children) changes via the `key` prop passed
 * from the parent.
 */
export class RouteErrorBoundary extends React.Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    // eslint-disable-next-line no-console
    console.error('[RouteErrorBoundary] caught render error:', error, info);
  }

  private retry = () => this.setState({ error: null });

  render() {
    if (this.state.error) {
      if (this.props.compact) {
        return (
          <div role="alert" className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[10001] max-w-xs w-[calc(100%-2rem)] bg-[#0A0A0A] border border-white/10 rounded-2xl p-4 text-white text-center shadow-2xl">
            <p className="text-sm">This part of the app ran into an error.</p>
            <div className="mt-3 flex gap-2 justify-center">
              <button onClick={this.retry} className="min-h-11 px-4 rounded-xl bg-white/10 text-sm font-semibold">Try again</button>
              {this.props.onDismiss && (
                <button onClick={() => { this.setState({ error: null }); this.props.onDismiss?.(); }} className="min-h-11 px-4 rounded-xl text-gray-300 text-sm">Close</button>
              )}
            </div>
          </div>
        );
      }
      return (
        <div role="alert" className="w-full h-full min-h-[100dvh] flex flex-col items-center justify-center bg-[#0A0A0A] text-white p-6 text-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-neon-purple/15 border border-neon-purple/30 flex items-center justify-center">
            <AlertTriangle className="w-7 h-7 text-neon-purple" aria-hidden="true" />
          </div>
          <h2 className="text-lg font-bold">Something went wrong</h2>
          <p className="text-sm text-gray-400 max-w-xs">
            This screen ran into an error. Your data is safe.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 mt-2 w-full max-w-xs">
            <button onClick={this.retry} className="btn-primary flex-1 min-h-11 px-6 rounded-xl text-sm font-bold">
              Try again
            </button>
            <button
              onClick={() => {
                this.setState({ error: null });
                window.location.href = '/';
              }}
              className="flex-1 min-h-11 px-6 bg-white/10 text-white font-bold rounded-xl text-sm"
            >
              Go Home
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
