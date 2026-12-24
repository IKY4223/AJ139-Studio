import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { I18nProvider } from './i18n.tsx';
import './index.css';

// Mark React boot and remove static file:// fallback if present
(window as unknown as { __AJ139_BOOTED__?: boolean }).__AJ139_BOOTED__ = true;
document.getElementById('boot-fallback')?.remove();

// Register offline PWA service worker only in production secure contexts
if (import.meta.env.PROD && 'serviceWorker' in navigator && window.isSecureContext) {
  registerSW({ immediate: true });
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <I18nProvider>
      <App />
    </I18nProvider>
  </ErrorBoundary>
);
