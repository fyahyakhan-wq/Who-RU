import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { GoogleAuthBridgeView } from './components/GoogleAuthBridgeView.tsx';
import './index.css';

if (typeof window !== 'undefined') {
  window.addEventListener('unhandledrejection', (event) => {
    // Gracefully absorb transient network/pointer-lock/audio rejections
    event.preventDefault();
  });
}

const authParams =
  typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
const isDesktopAuthBridge = Boolean(
  authParams &&
    (authParams.get('authBridge') === '1' || authParams.get('authBridgeComplete') === '1'),
);

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    {isDesktopAuthBridge ? <GoogleAuthBridgeView /> : <App />}
  </ErrorBoundary>,
);
