/** Sending a filled legality form (EUDR checks page): only what changed, with new files uploaded first. */
import { serviceCall } from '../../services/serviceClient';

const empty = (v) => v == null || v === '' || (Array.isArray(v) && v.length === 0);

/** The answers that differ from what was already on file, without empty ones. */
export const changedOnly = (answers, known = {}) =>
  Object.fromEntries(Object.entries(answers || {}).filter(([k, v]) => !empty(v) && v !== known[k]));

/** Photos and PDFs are uploaded (kept privately for the organisation) and replaced by their stored paths. */
export async function withFiles(answers, fields) {
  const out = {};
  for (const [k, v] of Object.entries(answers)) {
    if (Array.isArray(v) && v[0] instanceof File) {
      out[k] = [];
      for (const file of v) {
        const form = new FormData();
        form.append('file', file);
        const up = await serviceCall('/eudr/legality/file', { method: 'POST', form, quiet: true });
        out[k].push({ file_path: up.file_path, name: file.name, document_type: fields.find((x) => x.id === k)?.label || 'Document' });
      }
    } else out[k] = v;
  }
  return out;
}

export const issuesText = (r) => (r?.issues || []).map((i) => `${i.question}: ${i.message}`).join(' ');
