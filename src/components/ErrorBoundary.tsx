import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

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
      message: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch() {
    // Keep error handling strictly client-side with zero external telemetry.
  }

  handleReset = () => {
    this.setState({ hasError: false, message: '' });
    window.location.hash = '#/';
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen w-full bg-[#09090B] text-[#F4F4F5] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[#111114] border border-[#27272A] rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-3 text-[#E5A93C]">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <h1 className="text-base font-semibold text-[#F4F4F5]">Workspace paused safely</h1>
          </div>
          <p className="text-xs text-[#A1A1AA] leading-relaxed">{this.state.message}</p>
          <p className="text-xs text-[#71717A] leading-relaxed">
            Try reloading with a smaller image or lower column count if your browser ran low on memory.
          </p>
          <div className="flex items-center gap-3 pt-2">
            <button
              type="button"
              onClick={this.handleReset}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-semibold bg-[#E5A93C] text-[#09090B] hover:bg-[#F2BA54] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Return to Studio</span>
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-md text-xs font-medium bg-[#18181B] hover:bg-[#222226] text-[#F4F4F5] transition-colors cursor-pointer"
            >
              Reload Page
            </button>
          </div>
        </div>
      </div>
    );
  }
}
