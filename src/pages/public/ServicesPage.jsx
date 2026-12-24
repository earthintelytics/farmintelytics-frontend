import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Download } from 'lucide-react';
import LandingNav from '../landing/components/LandingNav';
import LandingFooter from '../landing/components/LandingFooter';
import { creditFor } from '../landing/components/photoCredits';
import { CurveEdge, Reveal, RoundPhoto } from './story';

/**
 * /services: everything FarmIntelytics does, in one place (owner, 1 Dec 2026), so the detail no longer sits on the
 * Developers page. One short row per service (a list that grows by rows, not tall cards), each with where it is
 * offered and its own page. The words are the front page's (LandingStory SERVICES); a service with its own page
 * (/eudr, /crop-suitability, /carbon) links there, the others to the guide.
 */
const SERVICES = [
  { img: '/crops/groundnut.webp', title: 'Crop health and growth', text: 'See at a glance which fields are doing well and which need attention.', where: 'Platform and app', more: '/crop-health' },
  { img: '/crops/sorghum.webp', title: 'Water and weather', text: 'Know when crops are short of water or flooded, and what to do next.', where: 'Platform and app', more: '/water-weather' },
  { img: '/crops/eudr.webp', title: 'EUDR deforestation check', text: 'Show, plot by plot, that no forest was cleared after 2020: plots sent as a file or through the API, or a passport for each co-operative member.', where: 'Platform and API', more: '/eudr' },
  { img: '/crops/millet.webp', title: 'Crop suitability', text: 'Find out where a crop will grow best before you plant a single seed.', where: 'Platform and API', more: '/crop-suitability' },
  { img: '/crops/group_carbon.webp', title: 'Carbon accounting', text: 'How much carbon your land holds and how it has changed, with clear reports for buyers, banks and ESG reporting.', where: 'Platform and API', more: '/carbon' },
  { img: '/crops/finance.webp', title: 'Farm credit & risk', text: 'For banks, NIRSAL-style guarantees and grant givers: is the farm real, what it grows, is it irrigated or fit for an irrigation loan, and is it safe from violence, theft and disasters.', where: 'Platform and API', more: '/credit-risk' },
  { img: '/crops/field_logs.webp', title: 'Farmer groups', text: 'Keep every member, their plots and field visits in one place for the whole co-operative.', where: 'Platform and app', more: '/farmer-groups' },
  { img: '/crops/estate_carbon.webp', title: 'Oil palm harvest (FFB)', text: 'Every bunch counted on the phone, checked nine ways, approved and paid, block by block.', where: 'Platform and FFB Counter app', more: '/ffb' },
  { img: '/crops/advisor.webp', title: 'FarmIntelytics app', text: 'One phone app for the field: FarmBuddy (the farm advisor), the EUDR field agent and Plantation360, with one sign-in.', where: 'Android app', more: '/app' },
];

export default function ServicesPage() {
  useEffect(() => { document.title = 'Services | FarmIntelytics'; }, []);
  return (
    <div className="min-h-screen flex flex-col bg-white text-gray-900 font-sans">
      <LandingNav />
      {/* The hero in the story style (owner, 23 Dec 2026): words on the left, round photos on the right where the
          band used to stand empty, a curved lower edge. */}
      <header className="relative overflow-hidden bg-[var(--band-green-soft)]">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-28 pt-28 sm:px-6 sm:pt-32 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:px-8 lg:pb-32">
          <div>
            <p className="text-sm font-medium text-[var(--brand-primary)]">Services · One platform</p>
            <h1 className="mt-3 max-w-3xl font-display text-4xl font-semibold tracking-tight text-gray-900 sm:text-5xl">Everything your land is telling you, <span className="text-[var(--brand-primary)]">in one place</span></h1>
            <p className="mt-5 max-w-2xl text-lg leading-relaxed text-gray-600">
              Satellites show where to look, and field teams confirm what is on the ground. Choose the services your organisation needs; many also work inside your own software.
            </p>
            {/* The brochure (docs/brochure, copied here by its build): one page per service (owner, 14 Dec 2026) */}
            <a href="/FarmIntelytics-brochure.pdf" download="FarmIntelytics-brochure.pdf"
              className="mt-8 inline-flex items-center gap-2 rounded-md bg-[var(--brand-primary)] px-5 py-3 text-sm font-semibold text-white hover:bg-[var(--brand-primary-dark)]">
              <Download size={16} />Download the brochure (PDF)
            </a>
          </div>
          <Reveal delay={120} className="relative mx-auto hidden h-[320px] w-full max-w-[420px] sm:block">
            <RoundPhoto src="/crops/field_logs.webp" alt="Two women smallholder farmers tending their crops in Kenya" className="absolute left-6 top-0 h-56 w-56" />
            <RoundPhoto src="/crops/groundnut.webp" alt="A groundnut field in Kaduna State, Nigeria" className="absolute bottom-0 right-2 h-40 w-40" />
            <RoundPhoto src="/crops/eudr.webp" alt="Satellite picture of forest loss near Kisangani" className="absolute bottom-6 left-0 h-24 w-24" ring={false} />
          </Reveal>
        </div>
        <CurveEdge fill="var(--surface-page)" />
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-12 sm:px-6 sm:py-14 lg:px-8">
        {/* The front page's service cards (owner, 1 Dec 2026): picture, name, what it does, where, and its page; on a soft
            ground without an outline (owner, 16 Dec 2026), rising into place as they are seen. */}
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {SERVICES.map((s, i) => (
            <Reveal key={s.title} delay={(i % 3) * 90}>
              <Link to={s.more} className="group flex h-full flex-col overflow-hidden rounded-lg bg-[var(--band-grey-soft)] transition-colors hover:bg-[var(--band-green-hover)]">
                <div className="h-44 overflow-hidden"><img src={s.img} alt="" data-credit={creditFor(s.img)} loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" /></div>
                <div className="flex flex-1 flex-col p-5">
                  <h2 className="font-display text-lg font-semibold text-gray-900">{s.title}</h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-gray-600">{s.text}</p>
                  <p className="mt-2 text-xs text-gray-500">{s.where}</p>
                  <span className="mt-auto inline-flex items-center gap-1.5 pt-4 text-sm font-semibold text-[var(--brand-primary)] group-hover:underline">Read more <ArrowRight size={15} /></span>
                </div>
              </Link>
            </Reveal>
          ))}
        </div>
      </main>
      <LandingFooter />
    </div>
  );
}
