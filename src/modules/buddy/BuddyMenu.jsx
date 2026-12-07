// The menu: EUDR field work and the field agents' forms, installing FarmIntelytics Buddy on the phone, and signing out.
import { useEffect, useState } from 'react';
import { ClipboardList, Download, LayoutGrid, LogOut, ShieldCheck } from 'lucide-react';
import Sheet from './Sheet';
import { rowButton, muted, main } from './ui';

function useInstallOffer() {
  const [offer, setOffer] = useState(() => (typeof window !== 'undefined' ? window.__fiInstallPrompt || null : null));
  useEffect(() => {
    const on = () => setOffer(window.__fiInstallPrompt || null);
    window.addEventListener('fi-install-available', on);
    return () => window.removeEventListener('fi-install-available', on);
  }, []);
  const install = async () => {
    if (!offer) return;
    offer.prompt();
    try { await offer.userChoice; } catch { /* closed */ }
    window.__fiInstallPrompt = null;
    setOffer(null);
  };
  return { canInstall: !!offer, install };
}

export default function BuddyMenu({ orgName, person, onSignOut, onClose, onForms, onEudr, onApps }) {
  const { canInstall, install } = useInstallOffer();
  return (
    <Sheet title="Menu" onClose={onClose}>
      <div className="mb-4">
        {orgName && <p className={`text-[15px] font-semibold ${main}`}>{orgName}</p>}
        {person && <p className={`text-sm ${muted} mt-0.5`}>Signed in as {person}</p>}
      </div>
      <ul className="space-y-2">
        {onApps && (
          <li>
            <button type="button" className={rowButton} onClick={onApps}>
              <LayoutGrid size={20} className="shrink-0 text-[var(--brand-primary)]" aria-hidden="true" />
              <span className={`text-[15px] font-medium ${main}`}>All FarmIntelytics apps</span>
            </button>
          </li>
        )}
        {onEudr && (
          <li>
            <button type="button" className={rowButton} onClick={onEudr}>
              <ShieldCheck size={20} className="shrink-0 text-[var(--brand-primary)]" aria-hidden="true" />
              <span className={`text-[15px] font-medium ${main}`}>EUDR field work (field agents)</span>
            </button>
          </li>
        )}
        {onForms && (
          <li>
            <button type="button" className={rowButton} onClick={onForms}>
              <ClipboardList size={20} className="shrink-0 text-[var(--brand-primary)]" aria-hidden="true" />
              <span className={`text-[15px] font-medium ${main}`}>Legality form (field agents)</span>
            </button>
          </li>
        )}
        {canInstall && (
          <li>
            <button type="button" className={rowButton} onClick={install}>
              <Download size={20} className="shrink-0 text-[var(--brand-primary)]" aria-hidden="true" />
              <span className={`text-[15px] font-medium ${main}`}>Install on this phone</span>
            </button>
          </li>
        )}
        <li>
          <button type="button" className={rowButton} onClick={onSignOut}>
            <LogOut size={20} className="shrink-0 text-[var(--status-critical)]" aria-hidden="true" />
            <span className={`text-[15px] font-medium ${main}`}>Sign out</span>
          </button>
        </li>
      </ul>
    </Sheet>
  );
}
