import React, { Component, ErrorInfo, ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected application error occurred.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('SylTour ErrorBoundary caught:', error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false, message: '' });
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      let friendly = 'Something went wrong while syncing with SylTour cloud services.';
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed && typeof parsed.error === 'string') {
          friendly = parsed.error.includes('permission')
            ? 'You do not have permission for that operation, or your email needs verification.'
            : parsed.error;
        }
      } catch {
        if (this.state.message) {
          friendly = this.state.message;
        }
      }

      return (
        <div className="min-h-screen bg-[#F7F5EF] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white rounded-2xl border border-[#DCE6DC] p-7 shadow-lg text-center flex flex-col items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-[#244B3D]/10 text-[#244B3D] flex items-center justify-center">
              <span className="material-symbols-outlined text-[26px]">eco</span>
            </div>
            <h2 className="font-serif text-xl font-semibold text-[#18372D]">
              SylTour Cloud Sync Interrupted
            </h2>
            <p className="text-sm text-[#414844] leading-relaxed">{friendly}</p>
            <button
              type="button"
              onClick={this.handleReset}
              className="px-5 py-2.5 rounded-lg bg-[#244B3D] hover:bg-[#18372D] text-white text-sm font-semibold cursor-pointer transition-colors"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
