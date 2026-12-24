import { useNavigate } from 'react-router-dom';
import { creditFor } from './photoCredits';
import { ArrowRight, Building2, Landmark, Sprout, Trees, Users, Wheat } from 'lucide-react';
import { CurveEdge, Reveal } from '../../public/story';

/**
 * The warm middle of the front page: the people it is for, how a reading flows from the field to their phone,
 * what it can do, and who uses it. Photos are real and credited (public/crops/CREDITS.md); no client data, no
 * invented figures, quotes or partner logos.
 */
const PEOPLE = [
  { src: '/crops/hero/field_logs.webp', alt: 'Two women farmers tending maize and vegetables on their smallholding in Kenya', label: 'Smallholders', className: 'sm:row-span-2' },
  { src: '/crops/hero/restoration.webp', alt: 'Two women in a tree nursery holding their phones among rows of seedlings in Tanzania', label: 'Co-operatives' },
  { src: '/crops/hero/advisor.webp', alt: 'A farmer kneeling among young plants in a shaded nursery', label: 'Field teams' },
];

const WHO = [
  { icon: Wheat, title: 'Estates and plantations', text: 'Every block on one map, with early warnings before small problems spread.' },
  { icon: Users, title: 'Co-operatives and groups', text: 'Thousands of small farms in one clear view, with every member connected by phone.' },
  { icon: Building2, title: 'Individual farmers', text: 'Your own farm checked and watched, with proof you can show whoever buys your crop.' },
  { icon: Trees, title: 'Carbon and restoration', text: 'Track how your plantings grow, with satellite evidence to prove it.' },
  { icon: Landmark, title: 'Banks, guarantors and insurers', text: 'Know each farm before you lend: real and farmed, what it grows, irrigated or not, and its flood, fire and security risk.' },
  { icon: Sprout, title: 'Programmes and grant givers', text: 'Choose the farms that will gain most, and show what changed on the land before and after.' },
];

const LandingStory = () => {
  const navigate = useNavigate();
  return (
    <>
      {/* The people it is for */}
      {/* The cream band with curved edges (owner, 23 Dec 2026: curves and flow, not straight bands). */}
      <section className="relative bg-[var(--band-cream)]">
        <CurveEdge at="top" line={false} />
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-24 sm:py-28 grid gap-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] items-center">
          <Reveal>
            <p className="text-sm font-medium text-[var(--brand-primary)]">For the people who grow our food</p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-gray-900 mt-3">
              Spend your time where your farm needs you most.
            </h2>
            <p className="text-gray-600 mt-5 leading-relaxed max-w-lg">
              Problems in the field are easy to miss until it is too late: a corner drying out, a block that has
              stopped growing, or a buyer asking for proof you do not have to hand. FarmIntelytics shows you these
              early, on your phone, so you can go straight to the fields that need attention.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <button type="button" onClick={() => navigate('/contact')}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-dark)] transition-colors">
                Get started<ArrowRight size={16} />
              </button>
              <button type="button" onClick={() => navigate('/docs')}
                className="inline-flex items-center px-6 py-3 rounded-xl text-sm font-semibold text-gray-800 bg-white hover:bg-gray-50 transition-colors">
                See how it works
              </button>
            </div>
          </Reveal>
          <Reveal delay={120} className="grid gap-3 sm:grid-cols-2 sm:grid-rows-2 sm:h-[440px]">
            {PEOPLE.map((p) => (
              <figure key={p.src} className={`relative overflow-hidden rounded-2xl ${p.className || ''} h-56 sm:h-auto`}>
                <img src={p.src} alt={p.alt} data-credit={creditFor(p.src)} loading="lazy" className="absolute inset-0 w-full h-full object-cover" />
                <figcaption className="absolute left-3 bottom-3 rounded-lg bg-white/95 px-3 py-1 text-xs font-semibold text-gray-800">{p.label}</figcaption>
              </figure>
            ))}
          </Reveal>
        </div>
        <CurveEdge flip />
      </section>

      {/* Who uses it */}
      <section className="bg-white">
        {/* Heading across the top, three cards a row (owner, 14 Dec 2026): six cards, two full rows */}
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
          <Reveal className="max-w-3xl">
            <p className="text-sm font-medium text-[var(--brand-primary)]">Who it is for</p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-gray-900 mt-3">From smallholder to estate</h2>
            <p className="text-gray-600 mt-5 leading-relaxed">Tell us what you grow and where. We set up FarmIntelytics for your crops and land, with only the services you need.</p>
          </Reveal>
          {/* No outlined boxes (owner, 16 Dec 2026): each audience on a soft ground, rising into place as it is seen. */}
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {WHO.map(({ icon: Icon, title, text }, i) => (
              <Reveal key={title} delay={(i % 3) * 90} className="rounded-2xl bg-[var(--band-grey-soft)] p-6">
                <Icon size={22} className="text-[var(--brand-primary)]" />
                <h3 className="font-display text-base font-semibold text-gray-900 mt-4">{title}</h3>
                <p className="text-sm text-gray-600 mt-1.5 leading-relaxed">{text}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>
    </>
  );
};

export default LandingStory;
