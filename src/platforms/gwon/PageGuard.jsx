/**
 * A safety net around each GWON page: if one page fails while drawing, it says so and offers to try again, and the
 * rest of GWON (menu, filters, other pages) keeps working, instead of the whole platform going white.
 */
import { Component } from 'react';

export default class PageGuard extends Component {
  constructor(props) { super(props); this.state = { failed: null }; }
  static getDerivedStateFromError(e) { return { failed: e }; }
  componentDidCatch(e) { console.error('GWON page failed:', e); }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center space-y-3">
        <p className="font-display text-lg font-semibold text-gray-900">This page could not be shown</p>
        <p className="text-sm text-gray-600">The rest of GWON still works: choose another page from the menu, or try this one again.</p>
        <button type="button" onClick={() => this.setState({ failed: null })} className="px-4 py-2 rounded-xl bg-[#007248] text-white text-sm font-semibold">Try again</button>
      </div>
    );
  }
}
