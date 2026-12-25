/*
 * Light or dark, one setting for the whole of FarmIntelytics (owner, 26 Dec 2026: "if the landing page is on dark
 * mode and I log in, I should enter dark mode"). The website, the sign-in, the organisation pages and every service
 * share it: the device's setting until the person uses a switch, then their choice, kept in this browser.
 * ThemeRoot (App.jsx) puts the class on <html>; the switches only change the setting.
 */
import { useSyncExternalStore } from 'react';

const KEY = 'fi_theme';
const OLD_SITE_KEY = 'fi_site_theme_choice';   // the website's own switch before the two were joined
const SYSTEM_DARK = '(prefers-color-scheme: dark)';
const listeners = new Set();

const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } };

/** 'dark' or 'light' when the person chose one, else null. The website's old choice is carried over once. */
export function savedTheme() {
  const v = read(KEY);
  if (v === 'dark' || v === 'light') return v;
  const old = read(OLD_SITE_KEY);
  if (old === 'dark' || old === 'light') {
    try { localStorage.setItem(KEY, old); localStorage.removeItem(OLD_SITE_KEY); } catch { /* storage unavailable */ }
    return old;
  }
  return null;
}

const systemDark = () => typeof window !== 'undefined' && !!window.matchMedia?.(SYSTEM_DARK).matches;

export const currentTheme = () => savedTheme() || (systemDark() ? 'dark' : 'light');

const notify = () => listeners.forEach((f) => f());

export function setTheme(next) {
  try { localStorage.setItem(KEY, next); } catch { /* private mode: the choice lasts the visit */ }
  notify();
}

export const toggleTheme = () => setTheme(currentTheme() === 'dark' ? 'light' : 'dark');

function subscribe(fn) {
  listeners.add(fn);
  const mq = window.matchMedia?.(SYSTEM_DARK);
  mq?.addEventListener?.('change', fn);
  const other = (e) => { if (e.key === KEY || e.key === null) fn(); };   // another tab flipped the switch
  window.addEventListener('storage', other);
  return () => { listeners.delete(fn); mq?.removeEventListener?.('change', fn); window.removeEventListener('storage', other); };
}

/** The theme in force ('dark' or 'light'), kept up to date. */
export function useTheme() {
  return useSyncExternalStore(subscribe, currentTheme, () => 'light');
}
