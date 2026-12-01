import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import firebaseConfig from '../../firebase-applet-config.json';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
  isQuotaError: boolean;
  isFreeDailyReadQuota: boolean;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      message: '',
      isQuotaError: false,
      isFreeDailyReadQuota: false,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const raw = error?.message || 'An unexpected error occurred.';
    let readable = raw;
    try {
      const parsed = JSON.parse(raw) as { error?: string; operationType?: string; path?: string };
      if (parsed && typeof parsed.error === 'string') {
        readable = `${parsed.error}${parsed.path ? ` (${parsed.operationType} on ${parsed.path})` : ''}`;
      }
    } catch {
      // Plain error string
    }

    const isQuotaError = readable.toLowerCase().includes('quota exceeded');
    const isFreeDailyReadQuota = readable.includes(
      "Free daily read units per project (free tier database)"
    );

    return {
      hasError: true,
      message: readable,
      isQuotaError,
      isFreeDailyReadQuota,
    };
  }

  handleReload = () => {
    this.setState({ hasError: false, message: '', isQuotaError: false, isFreeDailyReadQuota: false });
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const upgradeUrl = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/firestore/databases/${firebaseConfig.firestoreDatabaseId}/data?openUpgradeDialog=true`;

    return (
      <div className="min-h-screen flex items-center justify-center bg-neutral-50 dark:bg-black p-6">
        <div className="w-full max-w-md rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-8 shadow-sm">
          <div className="w-11 h-11 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400 flex items-center justify-center mb-5">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <h1 className="text-xl font-bold text-neutral-900 dark:text-neutral-100 mb-2">
            {this.state.isQuotaError ? 'Daily Database Quota Reached' : 'Something interrupted the feed'}
          </h1>
          <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed mb-5">
            {this.state.isQuotaError
              ? 'This Firebase database has reached its free daily usage quota. Quota resets automatically tomorrow.'
              : this.state.message}
          </p>
          {this.state.isFreeDailyReadQuota && (
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-5">
              Need more capacity today? You can upgrade in the{' '}
              <a
                href={upgradeUrl}
                target="_blank"
                rel="noreferrer"
                className="underline font-medium text-orange-600 dark:text-orange-400"
              >
                Firebase Console
              </a>
              .
            </p>
          )}
          <button
            type="button"
            onClick={this.handleReload}
            className="inline-flex items-center justify-center gap-2 w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-neutral-900 dark:bg-white text-white dark:text-black text-sm font-semibold hover:opacity-90 transition-opacity cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            Reload Campus Gist
          </button>
        </div>
      </div>
    );
  }
}
