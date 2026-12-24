import { isShown, typeInfo } from './fieldTypes';
import { GpsPointInput, BoundaryWalkInput, BoundaryFileInput } from './inputs/GpsInputs';
import { DocumentInput, PhotoInput, SignatureInput } from './inputs/MediaInputs';
import MapDrawInput from './inputs/MapDrawInput';

const inputCls = 'w-full px-3 py-2.5 rounded-xl border border-gray-300 bg-white text-sm text-gray-900 focus:border-green-600 focus:outline-none';

/** One choice as a standard radio row: a radio circle and its words, the chosen one lightly marked (owner, 7-8 Dec 2026). */
function RadioRow({ name, checked, onPick, compact = false, children }) {
  return (
    <label className={`flex cursor-pointer items-center gap-2 rounded-lg border text-sm transition-colors ${compact ? 'min-h-[36px] px-3 py-1.5' : 'min-h-[40px] px-3 py-2'} ${checked ? 'border-[var(--brand-primary-dark)] bg-[var(--brand-primary-dark)] text-white' : 'border-transparent text-gray-800 hover:bg-gray-50'}`}>
      <input type="radio" name={name} checked={checked} onChange={onPick} className="h-4 w-4 shrink-0 accent-green-700" />
      <span className="min-w-0">{children}</span>
    </label>
  );
}

export function Input({ field, value, onChange, near }) {
  switch (field.type) {
    case 'number':
      return <input type="number" inputMode="decimal" className={inputCls} value={value ?? ''} min={field.min ?? undefined} max={field.max ?? undefined} onChange={(e) => onChange(e.target.value)} />;
    case 'date':
      return <input type="date" className={inputCls} value={value ?? ''} onChange={(e) => onChange(e.target.value)} />;
    case 'phone':
      return <input type="tel" inputMode="tel" className={inputCls} value={value ?? ''} onChange={(e) => onChange(e.target.value)} />;
    case 'choice':
      return (
        <div className="space-y-0.5 rounded-xl border border-gray-200 bg-white p-1" role="radiogroup">
          {field.choices.map((c) => <RadioRow key={c} name={field.id} checked={value === c} onPick={() => onChange(c)}>{c}</RadioRow>)}
        </div>
      );
    case 'multi_choice': {
      const list = Array.isArray(value) ? value : [];
      return (
        <div className="space-y-2">
          {field.choices.map((c) => (
            <label key={c} className="flex items-center gap-3 px-4 py-3 rounded-xl border border-gray-200 bg-white text-sm">
              <input type="checkbox" checked={list.includes(c)} onChange={() => onChange(list.includes(c) ? list.filter((x) => x !== c) : [...list, c])} /> {c}
            </label>
          ))}
        </div>
      );
    }
    case 'photo': return <PhotoInput value={value} onChange={onChange} max={field.max_photos || 1} />;
    case 'document': return <DocumentInput value={value} onChange={onChange} max={field.max_photos || 5} />;
    case 'yes_no':
      // Yes on top, No below (owner, 11 Dec 2026): a simple list, like the choices.
      return (
        <div className="max-w-sm space-y-0.5 rounded-xl border border-gray-200 bg-white p-1" role="radiogroup">
          {[['yes', 'Yes'], ['no', 'No']].map(([v, word]) => <RadioRow key={v} name={field.id} checked={value === v} onPick={() => onChange(v)}><span className="font-medium">{word}</span></RadioRow>)}
        </div>
      );
    case 'draw_point': return <MapDrawInput shape="point" value={value} onChange={onChange} near={near} />;
    case 'draw_line': return <MapDrawInput shape="line" value={value} onChange={onChange} near={near} />;
    case 'draw_polygon': return <MapDrawInput shape="area" value={value} onChange={onChange} near={near} />;
    case 'gps_point': return <GpsPointInput value={value} onChange={onChange} />;
    case 'boundary_walk': return <BoundaryWalkInput value={value} onChange={onChange} />;
    case 'boundary_file': return <BoundaryFileInput value={value} onChange={onChange} />;
    case 'signature': return <SignatureInput value={value} onChange={onChange} />;
    default: {
      // Written answers have a limit, with a counter (owner, 11 Dec 2026): short facts 200, explanations 1,000.
      const max = field.max_length || 2000;     // a field's own limit, else a generous one
      const used = String(value ?? '').length;
      return (
        <div>
          {field.multiline
            ? <textarea className={inputCls} rows={3} maxLength={max} value={value ?? ''} onChange={(e) => onChange(e.target.value)} />
            : <input type="text" className={inputCls} maxLength={max} value={value ?? ''} onChange={(e) => onChange(e.target.value)} />}
          {used > max * 0.6 && <p className={`mt-1 text-right text-xs ${used >= max ? 'text-amber-800' : 'text-gray-500'}`}>{used.toLocaleString()} / {max.toLocaleString()}</p>}
        </div>
      );
    }
  }
}

// The first other area or line already answered, so the next map opens there.
const nearFor = (field, fields, answers) => {
  const other = fields.find((o) => o.id !== field.id && answers[o.id]?.coordinates && answers[o.id].type !== 'Point');
  return other ? answers[other.id] : null;
};

/**
 * Renders a form for filling in, phone-first. Used by the builder preview and
 * by the public page farmers open from a link.
 */
const FormRenderer = ({ fields, answers, onChange, errors = {} }) => (
  <div className="space-y-6">
    {fields.filter((f) => isShown(f, answers)).map((f) => {
      if (typeInfo(f.type).noAnswer) {
        return (
          <div key={f.id} className="pt-2">
            <h3 className="font-display text-lg font-semibold text-gray-900">{f.label}</h3>
            {f.help && <p className="text-sm text-gray-500 mt-1">{f.help}</p>}
          </div>
        );
      }
      return (
        <div key={f.id} className="space-y-2">
          <p className="text-sm font-semibold text-gray-900">{f.label}{f.required && <span className="text-red-700"> *</span>}</p>
          {f.help && <p className="text-xs text-gray-500">{f.help}</p>}
          <Input field={f} value={answers[f.id]} onChange={(v) => onChange({ ...answers, [f.id]: v })} near={nearFor(f, fields, answers)} />
          {errors[f.id] && <p className="text-xs text-red-700">{errors[f.id]}</p>}
        </div>
      );
    })}
  </div>
);

export default FormRenderer;
