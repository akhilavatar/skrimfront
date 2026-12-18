import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { APP_VERSION, buildErrorDetails, errorDetailsText, sendAppErrorReport } from '../lib/appErrorReport';

interface Props {
  children: React.ReactNode;
  /** Compact fallback for overlays (calls, popups) that sit over other screens. */
  compact?: boolean;
  /** Called when the person dismisses a compact fallback. */
  onDismiss?: () => void;
}

interface State {
  error: Error | null;
  componentStack?: string;
  /** Improvements round 2 (TRM-I12): what happened to "Report this" / "Copy details". */
  note?: string;
  reporting?: boolean;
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
    this.setState({ componentStack: info?.componentStack || undefined });
  }

  private retry = () => this.setState({ error: null, note: undefined, componentStack: undefined });

  private details() {
    return buildErrorDetails(this.state.error, typeof window !== 'undefined' ? window.location.href : '/', APP_VERSION, this.state.componentStack);
  }

  private copyDetails = async () => {
    try {
      await navigator.clipboard.writeText(errorDetailsText(this.details()));
      this.setState({ note: 'Details copied.' });
    } catch {
      this.setState({ note: "Couldn't copy. Your browser blocked it." });
    }
  };

  private report = async () => {
    if (this.state.reporting) return;
    this.setState({ reporting: true, note: undefined });
    const r = await sendAppErrorReport(this.details());
    this.setState({
      reporting: false,
      note: r === 'sent' ? 'Thanks. We got your report.'
        : r === 'signed_out' ? 'Sign in to send a report. You can copy the details instead.'
        : "Couldn't send the report. Please try again.",
    });
  };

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
          {/* Improvements round 2 (TRM-I12): send or copy what went wrong. */}
          <div className="flex gap-3 w-full max-w-xs">
            <button onClick={() => void this.report()} disabled={this.state.reporting} className="flex-1 min-h-11 px-4 rounded-xl text-sm font-semibold text-gray-300 border border-white/10 hover:bg-white/5 disabled:opacity-50" data-testid="error-report">
              {this.state.reporting ? 'Sending…' : 'Report this'}
            </button>
            <button onClick={() => void this.copyDetails()} className="flex-1 min-h-11 px-4 rounded-xl text-sm font-semibold text-gray-300 border border-white/10 hover:bg-white/5" data-testid="error-copy">
              Copy details
            </button>
          </div>
          {this.state.note && <p role="status" className="text-xs text-gray-400 max-w-xs">{this.state.note}</p>}
        </div>
      );
    }
    return this.props.children;
  }
}
