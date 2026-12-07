import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App.jsx'
import { installTokenRefresh } from './services/tokenRefresh'
import ScrollToTop from './components/ScrollToTop'
import { LoadingProvider } from './hooks/useLoading'

installTokenRefresh();   // a session that ends is renewed, not shown as "Invalid or expired token"

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <LoadingProvider>
      <BrowserRouter>
        <ScrollToTop />
        <App />
      </BrowserRouter>
    </LoadingProvider>
  </StrictMode>,
)


// Installable on phones: keep the app on the device (public/sw.js) and remember
// the phone's install offer (window.__fiInstallPrompt) for any page that offers to install.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}); });
}
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  window.__fiInstallPrompt = e;
  window.dispatchEvent(new Event('fi-install-available'));
});
