import React from 'react';
import { AlertCircle } from 'lucide-react';

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, errorMessage: error?.message || 'Unexpected rendering error' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-[var(--card)] border border-[var(--border)] rounded-[var(--radius-container)] p-6 space-y-4">
            <div className="flex items-start gap-3">
              <span
                className="w-9 h-9 rounded-[var(--radius-control)] bg-[var(--destructive-subtle)] text-[var(--destructive-text)] flex items-center justify-center shrink-0"
                aria-hidden="true"
              >
                <AlertCircle className="w-4 h-4" strokeWidth={1.75} />
              </span>
              <div className="space-y-1">
                <h1 className="text-[16px] font-semibold text-[var(--foreground)]">
                  Something interrupted this view
                </h1>
                <p className="text-[13px] text-[var(--muted-foreground)] leading-relaxed">
                  Your saved account and project data remain intact. Reloading restores the active
                  workspace.
                </p>
              </div>
            </div>
            <div className="p-3 bg-[var(--card-subtle)] border border-[var(--border)] rounded-[var(--radius-control)] text-[12px] font-mono text-[var(--muted-foreground)] break-words">
              {this.state.errorMessage}
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center min-h-[36px] px-4 rounded-[var(--radius-control)] text-[13px] font-medium bg-[var(--primary)] text-[var(--primary-foreground)] hover:bg-[var(--primary-hover)] transition-colors"
            >
              Reload workspace
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
