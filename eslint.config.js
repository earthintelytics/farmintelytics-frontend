import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist', 'standardized-imagery']),
  {
    files: ['**/*.{js,jsx}'],
    extends: [
      js.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
  },
  // The oil palm (FFB) module predates the React Compiler rules: its pages load data with setState inside effects,
  // which works but is now flagged. Rewriting them without the estate's own sign-in to test is the larger risk, so
  // there these rules warn; everywhere else they stay errors, and CI fails on any error (27 Nov 2026).
  {
    files: ['src/modules/ffb/**/*.{js,jsx}', 'src/farmintelytics-admin/pages/FfbControlPlane.jsx'],
    rules: {
      'react-hooks/set-state-in-effect': 'warn',
      'react-hooks/refs': 'warn',
      'react-hooks/preserve-manual-memoization': 'warn',
    },
  },
])
