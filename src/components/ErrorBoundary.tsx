import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'Непредвиденная ошибка интерфейса.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('AJ139 Studio UI Error:', error, info);
  }

  handleResetStorageAndReload = () => {
    try {
      localStorage.removeItem('aj139-studio-backups-v1');
      localStorage.removeItem('aj139-studio-benchmarks-v1');
    } catch {
      // ignore
    }
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-[var(--surface-canvas)] text-[var(--text-primary)]">
        <div className="max-w-md w-full rounded-md hw-panel p-6 space-y-4">
          <div className="flex items-center gap-2.5 text-[var(--accent)] font-semibold">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            Ошибка интерфейса / UI Error
          </div>
          <p className="text-xs text-[var(--text-secondary)] leading-relaxed font-mono break-words">
            {this.state.message}
          </p>
          <div className="flex flex-wrap gap-2 pt-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="hw-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-semibold cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Перезагрузить / Reload
            </button>
            <button
              type="button"
              onClick={this.handleResetStorageAndReload}
              className="hw-btn-surface inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-medium cursor-pointer"
            >
              Сбросить кэш / Clear cache
            </button>
          </div>
        </div>
      </div>
    );
  }
}
