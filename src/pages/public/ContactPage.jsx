import { useState } from 'react';
import { Check, Mail, MapPin, Send } from 'lucide-react';
import PublicLayout from './PublicLayout';
import { API_BASE } from '../../services/apiBase';

const EMAIL = 'earthintelytics@gmail.com';   // the contact address for now (owner, 1 Dec 2026)
const SUBJECTS = ['A demo for my organisation', 'Pricing and licences', 'Help with my account', 'Data and privacy', 'Something else'];
const inputCls = 'w-full px-3.5 py-2.5 rounded-xl border border-gray-300 bg-white text-[15px] outline-none focus:border-[var(--brand-primary)]';
const EMPTY = { name: '', email: '', organisation: '', subject: SUBJECTS[0], message: '', website: '' };

/**
 * Contact (Talk to us): the message is sent from the page and arrives as an email in the Earthintelytics inbox, with
 * Reply going back to the visitor (monitoring/router/public_contact.py). The hidden "website" field catches bots.
 */
export default function ContactPage() {
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const send = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.message.trim()) { setError('Please add your name and a message.'); return; }
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) { setError('Please give an email address we can reply to.'); return; }
    setError(''); setBusy(true);
    try {
      const r = await fetch(`${API_BASE}/public/contact`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
      const data = await r.json().catch(() => ({}));
      if (r.status === 429) throw new Error(`Too many messages from here. Please try again later, or write to ${EMAIL}.`);
      if (!r.ok) throw new Error(data.detail || data.message || `Your message could not be sent. Please write to ${EMAIL}.`);
      setSent(true); setForm(EMPTY);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <PublicLayout eyebrow="Contact" title="Talk to us" wide image="/crops/hero/restoration.webp" imageAlt="Two women in a tree nursery with their phones"
      intro="For a demo, pricing, help with your account or anything about your data.">
      <div className="grid gap-10 lg:grid-cols-[1fr_1.4fr]">
        <div className="space-y-6">
          <div className="flex gap-3">
            <Mail size={18} className="mt-0.5 shrink-0 text-[var(--brand-primary)]" />
            <div>
              <p className="font-semibold">Email</p>
              <a href={`mailto:${EMAIL}`} className="text-[var(--brand-primary)] underline">{EMAIL}</a>
            </div>
          </div>
          <div className="flex gap-3">
            <MapPin size={18} className="mt-0.5 shrink-0 text-[var(--brand-primary)]" />
            <div>
              <p className="font-semibold">Where we are</p>
              <p className="text-gray-600">Abuja and Lagos, Nigeria</p>
            </div>
          </div>
          <p className="text-sm text-gray-500">Already a client? Signed-in users can send a problem report from any page in the platform.</p>
        </div>

        {sent ? (
          <div className="bg-[var(--band-grey-soft)] rounded-2xl p-6">
            <p className="flex items-center gap-2 font-semibold text-gray-900"><Check size={18} className="text-[var(--brand-primary)]" />Thank you, your message is sent</p>
            <p className="mt-2 text-sm text-gray-600">We will reply to the email address you gave.</p>
            <button type="button" onClick={() => setSent(false)} className="mt-4 text-sm font-semibold text-[var(--brand-primary)] hover:underline">Send another message</button>
          </div>
        ) : (
          <form onSubmit={send} className="bg-[var(--band-grey-soft)] space-y-4 rounded-2xl p-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5"><span className="text-sm font-medium">Your name</span><input className={inputCls} value={form.name} onChange={set('name')} autoComplete="name" /></label>
              <label className="block space-y-1.5"><span className="text-sm font-medium">Your email</span><input type="email" className={inputCls} value={form.email} onChange={set('email')} autoComplete="email" /></label>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5"><span className="text-sm font-medium">Organisation <span className="text-gray-400 font-normal">(optional)</span></span><input className={inputCls} value={form.organisation} onChange={set('organisation')} autoComplete="organization" /></label>
              <label className="block space-y-1.5"><span className="text-sm font-medium">About</span>
                <select className={inputCls} value={form.subject} onChange={set('subject')}>{SUBJECTS.map((s) => <option key={s}>{s}</option>)}</select>
              </label>
            </div>
            <label className="block space-y-1.5"><span className="text-sm font-medium">Message</span>
              <textarea rows={5} className={`${inputCls} resize-y`} value={form.message} onChange={set('message')} placeholder="Tell us about your farm or what you need" />
            </label>
            {/* Hidden from people; a bot that fills it is ignored */}
            <input type="text" name="website" value={form.website} onChange={set('website')} tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
            {error && <p className="text-sm text-red-700">{error}</p>}
            <button type="submit" disabled={busy} className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold text-white bg-[var(--brand-primary)] hover:bg-[var(--brand-primary-dark)] disabled:opacity-60">
              <Send size={15} />{busy ? 'Sending…' : 'Send message'}
            </button>
          </form>
        )}
      </div>
    </PublicLayout>
  );
}
