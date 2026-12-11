/**
 * /developers/tutorial: the step-by-step Python and JavaScript tutorial on its own page, opened in a new tab from
 * the Developers page so the reader keeps that page open.
 */
import LandingNav from '../landing/components/LandingNav';
import LandingFooter from '../landing/components/LandingFooter';
import DevTutorial from './DevTutorial';

const API = `${typeof window !== 'undefined' ? window.location.origin : 'https://farmintelytics.earthintelytics.com'}/public-api/v1`;

export default function DevTutorialPage() {
  return (
    <div className="min-h-screen flex flex-col bg-white text-gray-900 font-sans">
      <LandingNav />
      <main className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-8">
        <header>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight">Step by step in Python and JavaScript</h1>
          <p className="mt-3 text-[15px] text-gray-600 leading-relaxed max-w-2xl">
            Choose a guide on the side: the EUDR check, crop suitability, the carbon estimate, farm credit &amp; risk, webhooks or your wallet and usage. Every code
            block has a copy button, and each guide can be copied as one whole script.
          </p>
        </header>
        <DevTutorial api={API} />
      </main>
      <LandingFooter />
    </div>
  );
}
