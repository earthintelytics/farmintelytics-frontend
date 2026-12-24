import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import LandingNav from '../landing/components/LandingNav';
import LandingFooter from '../landing/components/LandingFooter';
import LandingEudrTry from '../landing/components/LandingEudrTry';
import EudrScope from './EudrScope';
import { BigFigure, CurveEdge, Reveal, RoundPhoto, StoryPath } from './story';

/**
 * /eudr: the EUDR deforestation check on its own page (owner, 30 Nov 2026), in the story style (owner, 23 Dec 2026):
 * a curved hero with round photos and the date that matters, the two ways in (the EUDR check for plots sent as files
 * or through the API; the EUDR passport for a co-operative's members), the journey from a file to the EU, then the
 * free check, who does what, and the questions.
 */
const JOURNEY = [
  { title: 'Send your plots', text: 'A CSV or GeoJSON file, the API, or your members’ register.' },
  { title: 'Locations', text: 'Checked by the EU’s own rules, free, before anything is paid.' },
  { title: 'Forest', text: 'The EU’s 2020 forest map, tree loss each year since 2021, and protected areas.' },
  { title: 'Ground check', text: 'Flagged plots are visited, with photos, before any decision.' },
  { title: 'Legality', text: 'Land, labour, consent and tax, signed by your own auditor.' },
  { title: 'Report and EU file', text: 'A report per farmer or estate, and the file EU TRACES accepts.' },
];

const WAYS = [
  {
    name: 'EUDR check', who: 'For companies, estates and exporters', photo: '/crops/estate_carbon.webp',
    alt: 'Oil palm plantation beside a fragment of rainforest',
    lines: ['Send your plots as a file or through the API, from one plot to 50,000.', 'Group the results by farmer, estate or any column of your file.', 'Each farmer or estate gets its report; the upload gets its Excel workbook and its EU file.'],
    cta: ['Use it through the API', '/developers'],
  },
  {
    name: 'EUDR passport', who: 'For co-operatives and outgrower schemes', photo: '/crops/field_logs.webp',
    alt: 'Two women smallholder farmers tending their crops in Kenya',
    lines: ['Keep every member and their farms in one register, from your forms, a CSV list or an upload.', 'See each member’s farms with their forest check and their legality.', 'The farms already checked in an upload keep their result: nothing is paid twice.'],
    cta: ['See farmer groups', '/farmer-groups'],
  },
];

export default function EudrPage() {
  useEffect(() => { document.title = 'EUDR deforestation check | FarmIntelytics'; }, []);
  return (
    <div className="min-h-screen flex flex-col bg-white text-gray-900 font-sans">
      <LandingNav />

      {/* The hero: words on the left, round photos and the date that matters on the right, a curved lower edge. */}
      <header className="relative overflow-hidden bg-[var(--band-green-soft)]">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-28 pt-28 sm:px-6 sm:pt-32 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:px-8 lg:pb-36">
          <div>
            <p className="text-sm font-medium text-[var(--brand-primary)]">EUDR deforestation check</p>
            <h1 className="mt-3 font-display text-4xl font-semibold tracking-tight text-gray-900 sm:text-5xl">
              Show, plot by plot, that no forest was cleared <span className="text-[var(--brand-primary)]">after 2020</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-gray-600">
              Every plot is checked against the EU’s own forest map. Flagged plots are checked on the ground, and every plot gets its evidence.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href="#eudr-try" className="inline-flex items-center gap-2 rounded-md bg-[var(--brand-primary)] px-5 py-3 text-sm font-semibold text-white hover:bg-[var(--brand-primary-dark)]">Try it free <ArrowRight size={16} /></a>
              <a href="#eudr-ways" className="inline-flex items-center gap-2 rounded-md bg-white px-5 py-3 text-sm font-semibold text-gray-800 hover:bg-gray-50">Which one is for me?</a>
            </div>
          </div>
          <Reveal delay={150} className="mx-auto w-full max-w-[440px]">
            <div className="relative h-[270px] sm:h-[290px]">
              <RoundPhoto src="/crops/forestry.webp" alt="Rainforest canopy in Gabon seen from above" className="absolute right-3 top-2 h-56 w-56 sm:h-64 sm:w-64" />
              <RoundPhoto src="/crops/eudr.webp" alt="Satellite picture of forest loss near Kisangani" className="absolute bottom-0 left-2 h-32 w-32 sm:h-36 sm:w-36" ring={false} />
            </div>
            <BigFigure value="30 Dec 2026" label="The EUDR applies to large and medium companies from this date. Micro and small companies follow on 30 June 2027." className="mt-8 sm:pl-8" />
          </Reveal>
        </div>
        <CurveEdge fill="var(--surface-page)" />
      </header>

      <main className="flex-1">
        {/* Two ways in (owner, 23 Dec 2026: the EUDR check and the EUDR passport must read as two clear choices). */}
        <section id="eudr-ways" className="scroll-mt-24 mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
          <Reveal className="max-w-2xl">
            <p className="text-sm font-medium text-[var(--brand-primary)]">One check, two ways in</p>
            <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-gray-900 sm:text-4xl">Plots in a file, or members in a register</h2>
            <p className="mt-4 leading-relaxed text-gray-600">Both run the same checks at the same price per hectare. Choose by how you keep your farms.</p>
          </Reveal>
          <div className="relative mt-12 grid overflow-hidden rounded-lg md:grid-cols-2">
            {/* The S-curve between the two sides, as in the approved decks. */}
            <svg aria-hidden="true" viewBox="0 0 120 600" preserveAspectRatio="none" className="pointer-events-none absolute inset-y-0 left-1/2 z-10 hidden h-full w-24 -translate-x-1/2 md:block">
              <path d="M0 0 L60 0 C 120 160, 0 440, 60 600 L0 600 Z" fill="var(--brand-forest-panel)" />
            </svg>
            {WAYS.map((w, i) => {
              const dark = i === 0;
              return (
                <Reveal key={w.name} delay={i * 150} className={`relative px-7 py-10 sm:px-10 ${dark ? 'bg-[var(--brand-forest-panel)] text-white' : 'bg-[var(--band-green-soft)]'}`}>
                  <div className="flex items-center gap-5">
                    <RoundPhoto src={w.photo} alt={w.alt} className="h-20 w-20" />
                    <div>
                      <p className={`text-sm font-medium ${dark ? 'text-[#9FDC7F]' : 'text-[var(--brand-primary)]'}`}>{w.who}</p>
                      <h3 className={`font-display text-2xl font-semibold ${dark ? 'text-white' : 'text-gray-900'}`}>{w.name}</h3>
                    </div>
                  </div>
                  <ol className="mt-7 space-y-3">
                    {w.lines.map((t, k) => (
                      <li key={t} className="flex gap-3">
                        <span className={`font-display text-sm font-semibold ${dark ? 'text-[var(--accent-sun)]' : 'text-[var(--accent-sun-text)]'}`}>{String(k + 1).padStart(2, '0')}</span>
                        <span className={`text-[15px] leading-relaxed ${dark ? 'text-[#E1EBE2]' : 'text-gray-700'}`}>{t}</span>
                      </li>
                    ))}
                  </ol>
                  <Link to={w.cta[1]} className={`mt-8 inline-flex items-center gap-1.5 text-sm font-semibold hover:underline ${dark ? 'text-white' : 'text-[var(--brand-primary-dark)]'}`}>{w.cta[0]} <ArrowRight size={15} /></Link>
                </Reveal>
              );
            })}
          </div>
        </section>

        {/* The journey from a file to the EU. */}
        <section className="relative bg-[var(--band-cream)] pb-24 pt-16 sm:pt-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <Reveal className="max-w-2xl">
              <p className="text-sm font-medium text-[var(--brand-primary)]">How it works</p>
              <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-gray-900 sm:text-4xl">From your file to the EU, in six stops</h2>
            </Reveal>
            <div className="mt-12"><StoryPath stops={JOURNEY} label="From your file to the EU" /></div>
          </div>
          <CurveEdge fill="var(--surface-page)" line={false} flip />
        </section>

        <LandingEudrTry />
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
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
