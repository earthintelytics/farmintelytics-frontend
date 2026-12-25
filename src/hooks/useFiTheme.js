/*
 * Light or dark for the switch in the service top bar. One setting with the website and the sign-in (src/theme.js);
 * ThemeRoot in App.jsx puts it on <html>.
 */
import { toggleTheme, useTheme } from '../theme';

export default function useFiTheme() {
  return [useTheme(), toggleTheme];
}
