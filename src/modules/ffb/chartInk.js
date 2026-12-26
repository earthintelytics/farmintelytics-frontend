/*
 * The colours the FFB counter's charts draw their grid, axis labels and legend in. The charts are drawn on a canvas,
 * which the dark stylesheet (styles/ffb-dark.css) cannot reach, so they take these from the one light/dark setting
 * (theme.js) and redraw when it changes.
 */
import { useTheme } from '../../theme';

const LIGHT = { grid: '#F1F5F9', tick: '#64748B', text: '#0F172A' };
const DARK = { grid: 'rgba(210, 221, 214, 0.10)', tick: '#ADBDB3', text: '#D2DDD6' };

export function useChartInk() {
  return useTheme() === 'dark' ? DARK : LIGHT;
}
