import { Component, StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

interface ErrorBoundaryState {
  hasError: boolean;
}

class AppErrorBoundary extends Component<
  { children: ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  handleReload = async () => {
    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.update()));
      }
    } catch {
      // ignore
    }
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-white px-6 text-center text-[#111827]">
          <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#ECFDF5] text-2xl">
            🚕
          </div>
          <h1 className="text-lg font-extrabold">
            Қосымшаны жаңарту қажет / Обновите приложение
          </h1>
          <p className="mt-1.5 max-w-xs text-sm text-gray-500">
            Жаңа нұсқа шықты. Жалғастыру үшін төмендегі батырманы басыңыз.
          </p>
          <button
            type="button"
            onClick={this.handleReload}
            className="mt-5 rounded-2xl bg-[#10B981] px-6 py-3 text-sm font-bold text-white shadow-md active:scale-95"
          >
            Жаңарту / Обновить
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </StrictMode>
);

// Register service worker for PWA installation & check for updates
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then((reg) => {
        void reg.update();
      })
      .catch(() => {
        // ignore SW registration failure in restricted contexts
      });
  });
}
