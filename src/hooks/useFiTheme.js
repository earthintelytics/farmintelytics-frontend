/*
 * Light or dark for the services (owner, 24 Dec 2026). The choice is kept in this browser (fi_theme) and applied to
 * <html> only while a service is open, so the public pages and the sign-in stay light.
 */
import { useCallback, useEffect, useState } from 'react';

const KEY = 'fi_theme';
const read = () => { try { return localStorage.getItem(KEY) === 'dark' ? 'dark' : 'light'; } catch { return 'light'; } };

export default function useFiTheme() {
  const [theme, setTheme] = useState(read);
  useEffect(() => {
    document.documentElement.classList.toggle('fi-dark', theme === 'dark');
    return () => document.documentElement.classList.remove('fi-dark');
  }, [theme]);
  const toggle = useCallback(() => setTheme((t) => {
    const next = t === 'dark' ? 'light' : 'dark';
    try { localStorage.setItem(KEY, next); } catch { /* private mode: the choice lasts the visit */ }
    return next;
  }), []);
  return [theme, toggle];
}
