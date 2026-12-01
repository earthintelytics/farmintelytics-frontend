import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import LandingNav from '../landing/components/LandingNav';
import LandingFooter from '../landing/components/LandingFooter';
import { creditFor } from '../landing/components/photoCredits';

/**
 * /services: everything FarmIntelytics does, in one place (owner, 1 Dec 2026), so the detail no longer sits on the
 * Developers page. One short row per service (a list that grows by rows, not tall cards), each with where it is
 * offered and its own page. The words are the front page's (LandingStory SERVICES); a service with its own page
 * (/eudr, /crop-suitability, /carbon) links there, the others to the guide.
 */
const SERVICES = [
  { img: '/crops/groundnut.webp', title: 'Crop health and growth', text: 'See at a glance which fields are doing well and which need attention.', where: 'Platform and app', more: '/crop-health' },
  { img: '/crops/sorghum.webp', title: 'Water and weather', text: 'Know when crops are short of water or flooded, and what to do next.', where: 'Platform and app', more: '/water-weather' },
  { img: '/crops/eudr.webp', title: 'EUDR deforestation check', text: 'Show, plot by plot, that no forest was cleared after 2020. Flagged plots are checked on the ground, and each shipment is linked to the farms it came from.', where: 'Platform and API', more: '/eudr' },
  { img: '/crops/millet.webp', title: 'Crop suitability', text: 'Find out where a crop will grow best before you plant a single seed.', where: 'Platform and API', more: '/crop-suitability' },
  { img: '/crops/finance.webp', title: 'Carbon accounting', text: 'How much carbon your land holds and how it has changed, with clear reports for buyers, banks and ESG reporting.', where: 'Platform and API', more: '/carbon' },
  { img: '/crops/field_logs.webp', title: 'Farmer groups', text: 'Keep every member, their plots and field visits in one place for the whole co-operative.', where: 'Platform and app', more: '/farmer-groups' },
  { img: '/crops/oil_palm.webp', title: 'Oil palm harvest (FFB)', text: 'Every bunch counted on the phone, checked nine ways, approved and paid, block by block.', where: 'Platform and FFB Counter app', more: '/ffb' },
  { img: '/crops/advisor.webp', title: 'FarmIntelytics Buddy app', text: 'The phone app for the people in the field: ask the farm advisor, see alerts and where to walk.', where: 'Android app', more: '/app' },
];

export default function ServicesPage() {
  useEffect(() => { document.title = 'Services | FarmIntelytics'; }, []);
  return (
    <div className="min-h-screen flex flex-col bg-white text-gray-900 font-sans">
      <LandingNav />
      <header className="bg-[#F5FAF3] border-b border-[#E3EFDF]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 pb-12 sm:pt-32 sm:pb-14">
          <p className="text-sm font-medium text-[var(--brand-primary)]">Services · One platform</p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold tracking-tight text-gray-900 mt-3 max-w-3xl">Everything your land is telling you, in one place</h1>
          <p className="mt-5 text-lg text-gray-600 leading-relaxed max-w-2xl">
            Satellite imagery and maps help identify areas of interest, while field teams verify conditions on the ground. Each service can be enabled based on your organisation's needs, and some can also be integrated directly into your own software.
          </p>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
        {/* The front page's service cards (owner, 1 Dec 2026): picture, name, what it does, where, and its page */}
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {SERVICES.map((s) => (
            <Link key={s.title} to={s.more} className="group flex flex-col rounded-3xl bg-white border border-[#E3EFDF] overflow-hidden">
              <div className="h-40 overflow-hidden"><img src={s.img} alt="" data-credit={creditFor(s.img)} loading="lazy" className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]" /></div>
              <div className="flex flex-1 flex-col p-5">
                <h2 className="font-display text-lg font-semibold text-gray-900">{s.title}</h2>
                <p className="text-sm text-gray-600 mt-1.5 leading-relaxed">{s.text}</p>
                <p className="mt-2 text-xs text-gray-500">{s.where}</p>
                <span className="mt-auto pt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--brand-primary)] group-hover:underline">Read more <ArrowRight size={15} /></span>
              </div>
            </Link>
          ))}
        </div>

        <div className="mt-12 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
          <Link to="/pricing" className="font-semibold text-[var(--brand-primary)] hover:underline">Prices per hectare</Link>
          <Link to="/developers" className="font-semibold text-[var(--brand-primary)] hover:underline">Use them through the API</Link>
          <Link to="/contact" className="font-semibold text-[var(--brand-primary)] hover:underline">Talk to us</Link>
        </div>
      </main>
      <LandingFooter />
    </div>
  );
}
