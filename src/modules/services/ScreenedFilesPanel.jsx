/**
 * The files an organisation screened ("Upload plots"), listed on the EUDR passport as well. Open one to get its
 * report page (results, PDF, table, EU file); the page that lists them decides what Open does (onOpen).
 * Backend: monitoring/router/eudr_screen.py.
 */
import { useEffect, useState } from 'react';
import { serviceCall } from '../../services/serviceClient';
import { Card, EmptyState } from '../../components/page/PageKit';

export default function ScreenedFilesPanel({ onOpen }) {
  const [past, setPast] = useState(null);   // null until loaded

  useEffect(() => {
    let alive = true;
    serviceCall('/eudr/screen', { quiet: true }).then((r) => { if (alive) setPast(r.data); }).catch(() => { if (alive) setPast([]); });
    return () => { alive = false; };
  }, []);

  if (past === null) return null;
  return (
    <section className="space-y-3">
      <h3 className="text-lg font-bold text-gray-900">Your uploads</h3>
      <p className="text-sm text-gray-600">The lists of plots you uploaded under Upload plots. Open one for its results, the PDF and the table.</p>
      {past.length === 0 ? <EmptyState title="Nothing uploaded yet" text="Upload a list of plots under Upload plots and it appears here." /> : (
        <Card className="overflow-x-auto">
          <table className="w-full text-sm">
            <tbody className="divide-y divide-gray-100">
              {past.map((p) => (
                <tr key={p.id}>
                  <td className="px-5 py-3 font-semibold text-gray-900">{p.name || 'Screening'}</td>
                  <td className="px-5 py-3 text-gray-600">{p.plots} plots</td>
                  <td className="px-5 py-3 text-gray-600 whitespace-nowrap">{new Date(p.created_at).toLocaleDateString()}</td>
                  <td className="px-5 py-3 text-gray-600 capitalize">{p.status}</td>
                  <td className="px-5 py-3 text-right"><button type="button" onClick={() => onOpen(p.id)} className="text-sm font-semibold text-green-800 hover:underline">Open</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </section>
  );
}
