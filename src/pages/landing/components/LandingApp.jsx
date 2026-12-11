import { useNavigate } from 'react-router-dom';
import { ArrowRight, Leaf, LogIn, MessageCircle, ShieldCheck, Smartphone } from 'lucide-react';

// The front page's phone app section (owner, 7 Dec 2026): one FarmIntelytics app that holds the field apps, signed in
// with the organisation's code; each organisation chooses its apps and forms in Settings.
const APPS = [
  { icon: MessageCircle, name: 'FarmBuddy', text: 'Ask about your farm by voice and hear the answer; alerts when a block needs a visit, and the way to the spot.' },
  { icon: ShieldCheck, name: 'EUDR field agent', text: 'The legality form with simple Yes or No and choices, once per estate or farm by farm, and visits to the farms the satellite flagged, with a photo and the GPS position, even without signal.' },
  { icon: Leaf, name: 'Plantation360', text: 'Fresh fruit bunches counted block by block at harvest.' },
];

export default function LandingApp() {
  const navigate = useNavigate();
  return (
    <section className="bg-[var(--band-green-soft)] border-y border-[var(--border-light)]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
        <p className="text-sm font-semibold text-[var(--brand-primary)] inline-flex items-center gap-2"><Smartphone size={16} />The FarmIntelytics app</p>
        <h2 className="mt-2 font-display text-3xl sm:text-4xl font-semibold tracking-tight max-w-2xl">One app for everyone in the field</h2>
        <p className="mt-4 text-gray-600 max-w-2xl leading-relaxed">
          Open FarmIntelytics, type your organisation's code and sign in. Your apps are inside: only the ones your organisation
          has, chosen in its Settings, with the forms your field team fills.
        </p>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {APPS.map(({ icon: Icon, name, text }) => (
            <div key={name} className="rounded-2xl border border-[var(--border-light)] bg-white p-6">
              <Icon size={22} className="text-[var(--brand-primary)]" />
              <h3 className="mt-4 font-display text-lg font-semibold">{name}</h3>
              <p className="mt-2 text-sm text-gray-600 leading-relaxed">{text}</p>
            </div>
          ))}
        </div>
        <div className="mt-8 flex flex-wrap items-center gap-4">
          <a href="/app" onClick={(e) => { e.preventDefault(); navigate('/app'); }}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--brand-primary)] px-5 py-3 text-sm font-semibold text-white hover:bg-[var(--brand-primary-dark)]">
            Get the app<ArrowRight size={16} />
          </a>
          <span className="inline-flex items-center gap-2 text-sm text-gray-600"><LogIn size={15} />Sign in with your organisation code</span>
        </div>
      </div>
    </section>
  );
}
