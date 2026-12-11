import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import LandingNav from '../landing/components/LandingNav';
import LandingFooter from '../landing/components/LandingFooter';
import LandingEudrTry from '../landing/components/LandingEudrTry';
import EudrScope from './EudrScope';

/**
 * /eudr: the EUDR deforestation check on its own page (owner, 30 Nov 2026). It opens in a new tab from "Read more" on
 * the front page's EUDR card. The free check (EU location rules, country and its EU risk level) and the EUDR
 * responsibility matrix live here, not on the front page.
 */
export default function EudrPage() {
  useEffect(() => { document.title = 'EUDR deforestation check | FarmIntelytics'; }, []);
  return (
    <div className="min-h-screen flex flex-col bg-white text-gray-900 font-sans">
      <LandingNav />
      <header className="bg-[var(--band-green-soft)] border-b border-[var(--band-green-line)]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 pb-14 sm:pt-32 sm:pb-16 grid gap-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] items-end">
          <div>
            <p className="text-sm font-medium text-[var(--brand-primary)]">EUDR deforestation check</p>
            <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-tight text-gray-900 mt-3">Show, plot by plot, that no forest was cleared after 2020</h1>
            <p className="mt-5 text-lg text-gray-600 leading-relaxed max-w-2xl">
              Every plot is checked against the EU's own 2020 forest map, yearly tree loss since 2021 and protected areas. Flagged plots are
              visited on the ground, and every plot gets its evidence, ready for your traceability system and your due diligence statement.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 lg:justify-end">
            <a href="#eudr-try" className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-dark)]">Try it free <ArrowRight size={16} /></a>
            <a href="#eudr-scope" className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold text-gray-800 border border-gray-300 bg-white hover:bg-gray-50">What we cover</a>
          </div>
        </div>
      </header>
      <main className="flex-1">
        <LandingEudrTry />
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
          <EudrScope />
          <div className="mt-14 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-gray-100 pt-8 text-sm">
            <Link to="/pricing" className="font-semibold text-[var(--brand-primary)] hover:underline">Prices per hectare</Link>
            <Link to="/developers" className="font-semibold text-[var(--brand-primary)] hover:underline">Use it through the API</Link>
            <Link to="/contact" className="font-semibold text-[var(--brand-primary)] hover:underline">Talk to us</Link>
          </div>
        </div>
      </main>
      <LandingFooter />
    </div>
  );
}
