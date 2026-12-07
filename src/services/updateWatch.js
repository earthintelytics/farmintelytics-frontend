/**
 * A new version of the portal reaches an open tab (owner, 7 Dec 2026). A tab keeps running the code it loaded, so after
 * a release it kept the old pages (and, for sessions, the old sign-in). When the live page names a newer app file than
 * the one this tab runs, a bar at the bottom asks to reload; nothing is reloaded by itself, so no one loses what they
 * were typing. Checked 30 seconds after opening, whenever the tab is focused again, and every 10 minutes.
 */
const bundleOf = (text) => ((text || '').match(/assets\/index-[^"'\s]+\.js/) || [])[0];

function showBar() {
  if (document.getElementById('fi-new-version')) return;
  const bar = document.createElement('div');
  bar.id = 'fi-new-version';
  bar.setAttribute('role', 'status');
  Object.assign(bar.style, {
    position: 'fixed', left: '50%', bottom: '16px', transform: 'translateX(-50%)', zIndex: '2147483000', display: 'flex', alignItems: 'center',
    gap: '14px', padding: '10px 14px', background: '#fff', border: '1px solid #E5E7EB', borderRadius: '12px', font: '500 14px/1.3 system-ui, sans-serif', color: '#111827',
  });
  const text = document.createElement('span');
  text.textContent = 'A new version is ready.';
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = 'Reload';
  Object.assign(btn.style, { background: 'var(--brand-primary, #2E7D32)', color: '#fff', border: '0', borderRadius: '8px', padding: '7px 14px', font: '600 14px system-ui, sans-serif', cursor: 'pointer' });
  btn.onclick = () => window.location.reload();
  bar.append(text, btn);
  document.body.appendChild(bar);
}

export function watchForNewVersion() {
  if (typeof window === 'undefined' || !import.meta.env.PROD) return;
  const mine = [...document.scripts].map((s) => bundleOf(s.src)).find(Boolean);
  if (!mine) return;
  let shown = false;
  const check = async () => {
    if (shown || document.hidden) return;
    try {
      const live = bundleOf(await fetch('/', { cache: 'no-store' }).then((r) => r.text()));
      if (live && live !== mine) { shown = true; showBar(); }
    } catch { /* no signal: try again later */ }
  };
  setTimeout(check, 30 * 1000);
  window.addEventListener('focus', check);
  setInterval(check, 10 * 60 * 1000);
}
