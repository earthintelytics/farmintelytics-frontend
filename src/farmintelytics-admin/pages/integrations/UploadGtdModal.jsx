import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Database, Upload } from 'lucide-react';
import { Button, Field, Modal, Note } from '../../components/ui';
import { completeGtdUpload, fetchGtdReleases, startGtdUpload, uploadGtdPart } from '../../../services/adminApi';
import { useLoader } from '../../../components/page/useLoader';

/**
 * Upload the Global Terrorism Database as CSV (owner, 14 Dec 2026) for the farm credit & risk check's security history.
 * Sent in parts like the WDPA, joined in storage, then cut into tiles by the pipeline (monitoring/services/gtd_upload.py,
 * pipeline farm_risk/gtd.py). Loading it does not switch it on: that needs a GTD licence and the GTD setting.
 */
const HELP = {
  intro: 'Loads the Global Terrorism Database (START, University of Maryland) for the security history of each farm in the farm credit & risk check.',
  items: [
    ['Licence first', 'Commercial use of the GTD needs a licence (through CHC Global). Load the file any time; it is used only once you switch it on with the licence reference.'],
    ['File', 'The GTD download, saved as CSV (open the Excel file and save as CSV). Any size: it is sent in parts.'],
    ['Version', 'As on the download (for example 0522dist). Shown with every check that used it.'],
    ['What it is', 'Attacks one by one, from 1970 to mid-2021, when the database stopped. It is the history of an area, never today\'s situation.'],
  ],
};

const mb = (b) => `${(b / 1048576).toLocaleString(undefined, { maximumFractionDigits: 0 })} MB`;

export default function UploadGtdModal({ open, onClose }) {
  const [file, setFile] = useState(null);
  const [version, setVersion] = useState('');
  const [stage, setStage] = useState('idle');           // idle, uploading, joining, processing, done
  const [sent, setSent] = useState(0);
  const [job, setJob] = useState(null);
  const [live, setLive] = useState(null);
  const [error, setError] = useState('');
  const cancelled = useRef(false);

  const load = useCallback(() => (open ? fetchGtdReleases() : Promise.resolve(null)), [open]);
  const loader = useLoader(load);
  const releases = live || loader.data;
  useEffect(() => { cancelled.current = !open; return () => { cancelled.current = true; }; }, [open]);

  useEffect(() => {
    if (stage !== 'processing' || !job) return undefined;
    const t = setInterval(async () => {
      try {
        const r = await fetchGtdReleases();
        setLive(r);
        const mine = (r.items || []).find((i) => i.job_id === job);
        if (mine && ['done', 'completed'].includes(mine.status)) setStage('done');
        if (mine && mine.status === 'failed') { setStage('idle'); setError(mine.error || 'The pipeline could not read the file.'); }
      } catch { /* try again next tick */ }
    }, 5000);
    return () => clearInterval(t);
  }, [stage, job]);

  const upload = async () => {
    if (!file) return setError('Choose the GTD CSV file.');
    setError(''); setSent(0); setStage('uploading');
    try {
      const s = await startGtdUpload({ filename: file.name, size: file.size, version: version || file.name.replace(/\.csv$/i, '') });
      for (let n = 1; n <= s.parts; n += 1) {
        if (cancelled.current) return;
        const blob = file.slice((n - 1) * s.part_bytes, Math.min(n * s.part_bytes, file.size));
        let tries = 0;
        for (;;) {
          try { await uploadGtdPart(s.id, n, blob); break; } catch (e) { tries += 1; if (tries >= 3) throw e; }
        }
        setSent(Math.min(file.size, n * s.part_bytes));
      }
      setStage('joining');
      const done = await completeGtdUpload(s.id);
      setJob(done.job_id); setStage('processing');
      loader.reload();
    } catch (e) {
      setStage('idle'); setError(e.message || 'The upload did not finish.');
    }
  };

  if (!open) return null;
  const busy = ['uploading', 'joining', 'processing'].includes(stage);
  const pct = file ? Math.round((sent / file.size) * 100) : 0;
  const mine = job && (releases?.items || []).find((i) => i.job_id === job);
  const cur = releases?.current;
  return (
    <Modal help={HELP} size="lg" title="Upload the Global Terrorism Database (CSV)" onClose={busy ? undefined : onClose}
      text="For the security history in the farm credit & risk check. Used only once switched on with a GTD licence."
      footer={<>
        <Button variant="secondary" onClick={onClose} disabled={busy && stage !== 'processing'}>{stage === 'processing' ? 'Close (it carries on)' : 'Close'}</Button>
        {stage !== 'done' && <Button onClick={upload} disabled={busy || !file}><Upload size={15} />{busy ? 'Working…' : 'Upload and process'}</Button>}
      </>}>
      {error && <Note tone="error">{error}</Note>}
      <div className="rounded-xl border border-gray-200 px-4 py-3 flex items-start gap-3">
        <Database size={18} className="mt-0.5 text-[var(--brand-primary)]" />
        <div className="text-sm text-gray-700">
          {cur ? <>Loaded: <strong>{cur.version}</strong> · {Number(cur.incidents || 0).toLocaleString()} attacks, {cur.first_year} to {cur.last_year} · built {String(cur.built_at || '').slice(0, 10)}</>
            : 'No GTD file is loaded yet.'}
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label="GTD file (CSV)" help="The GTD download saved as CSV. Any size." className="sm:col-span-2">
          <input type="file" accept=".csv" disabled={busy} onChange={(e) => setFile(e.target.files?.[0] || null)}
            className="w-full text-sm text-gray-600 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-sm file:font-semibold file:bg-green-50 file:text-green-800 hover:file:bg-green-100" />
        </Field>
        <Field label="Version" help="As on the download, for example 0522dist. Empty: the file name.">
          <input className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm" value={version} disabled={busy} onChange={(e) => setVersion(e.target.value)} placeholder="0522dist" />
        </Field>
      </div>

      {stage !== 'idle' && file && (
        <div className="space-y-2">
          <div className="flex justify-between text-sm"><span className="font-semibold text-gray-800">
            {stage === 'uploading' ? `Sending ${mb(sent)} of ${mb(file.size)}` : stage === 'joining' ? 'Joining the parts' : stage === 'processing' ? (mine?.step || 'The pipeline is cutting it into tiles') : 'Done'}
          </span><span className="font-mono text-gray-600">{stage === 'uploading' ? `${pct}%` : stage === 'processing' ? `${mine?.progress ?? 0}%` : ''}</span></div>
          <div className="h-2 rounded-full bg-gray-100 overflow-hidden">
            <div className="h-full bg-[var(--brand-primary)] transition-all" style={{ width: `${stage === 'uploading' ? pct : stage === 'processing' ? (mine?.progress ?? 5) : 100}%` }} />
          </div>
          {stage === 'done' && <p className="flex items-center gap-2 text-sm text-green-800"><CheckCircle2 size={16} />Loaded. Switch on GTD security history, with the licence reference, to use it.</p>}
          {stage === 'processing' && <p className="text-xs text-gray-500">You can close this window: the pipeline carries on.</p>}
        </div>
      )}
    </Modal>
  );
}
