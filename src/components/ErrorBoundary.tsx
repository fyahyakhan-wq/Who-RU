import React from 'react';
import { APP_VERSION } from '../version';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#060911] p-6 text-center">
          <div className="max-w-md w-full bg-[#0e1524] border border-[#d4a353]/40 rounded-2xl p-6 space-y-4 shadow-2xl">
            <span className="inline-block px-3 py-0.5 rounded-full bg-[#d4a353]/15 border border-[#d4a353]/40 text-[10px] font-bold tracking-widest text-[#d4a353]">
              WHO RU v{APP_VERSION}
            </span>
            <h2 className="font-display text-xl font-bold text-white">
              Recovery Mode
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed break-words">
              {this.state.message}
            </p>
            <p className="text-[11px] text-slate-400">
              Aapka game progress aur coins safe hain — reload kar ke wapas khel sakte hain.
            </p>
            <div className="flex items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => this.setState({ hasError: false, message: '' })}
                className="px-4 py-2.5 bg-[#141e30] border border-white/20 text-slate-200 font-bold text-xs rounded-lg hover:border-[#d4a353]"
              >
                Try Again
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="px-5 py-2.5 bg-[#d4a353] text-[#070b12] font-bold text-sm rounded-lg hover:bg-[#e5b867]"
              >
                Reload Game
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
