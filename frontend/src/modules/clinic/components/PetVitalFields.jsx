import { PET_VITAL_FIELDS, TEMPERATURE_UNITS, setTemperatureUnit, switchTemperature } from '../config/petVitals.js';

const byKind = (kind) => PET_VITAL_FIELDS.filter((f) => f.kind === kind);

/**
 * Pet clinical examination inputs: readings in one row, short findings in a
 * second row (with suggestions), long examinations as two text areas.
 * `values` is keyed by field key; `onChange(key, value)` updates one field.
 * `singleRow` puts readings and findings together on one row on wide
 * screens, with short labels (the full label shows on hover).
 */
export default function PetVitalFields({ values, onChange, idPrefix = 'pv', compact = false, withComments = false, singleRow = false }) {
  const set = (key) => (e) => onChange(key, e.target.value);

  const shortLabel = (f) => (f.short && f.unit && f.key !== 'temperature' ? `${f.short} (${f.unit})` : f.short && f.kind === 'number' ? f.short : f.label);

  const renderInput = (f) => (
    <div key={f.key} className="min-w-0">
      <label className={`label ${singleRow ? 'truncate' : ''}`} htmlFor={`${idPrefix}-${f.key}`} title={f.label}>
        {singleRow ? shortLabel(f) : f.label}
      </label>
      <input
        id={`${idPrefix}-${f.key}`}
        type={f.kind === 'number' ? 'number' : 'text'}
        step={f.step}
        min={f.kind === 'number' ? '0' : undefined}
        maxLength={f.maxLength}
        className={`input ${singleRow ? 'px-2' : ''}`}
        value={values[f.key] ?? ''}
        onChange={set(f.key)}
        placeholder={singleRow ? '' : f.placeholder || (f.options ? `e.g. ${f.options[0]}` : '')}
        list={f.options ? `${idPrefix}-${f.key}-list` : undefined}
      />
      {f.options && (
        <datalist id={`${idPrefix}-${f.key}-list`}>
          {f.options.map((o) => <option key={o} value={o} />)}
        </datalist>
      )}
    </div>
  );

  const tempUnit = values.temperatureUnit || 'C';
  const changeTempUnit = (e) => {
    const next = e.target.value;
    setTemperatureUnit(next);
    onChange('temperature', switchTemperature(values.temperature, tempUnit, next));
    onChange('temperatureUnit', next);
  };

  // Temperature is one box: the reading with its °C / °F dropdown inside.
  const renderTemperature = (f) => (
    <div key={f.key} className="min-w-0">
      <label className="label" htmlFor={`${idPrefix}-${f.key}`}>{singleRow ? shortLabel(f) : f.label}</label>
      <div className="relative">
        <input
          id={`${idPrefix}-${f.key}`}
          type="number"
          step={f.step}
          min="0"
          className={`input ${singleRow ? 'pl-2' : ''} !pr-12 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none`}
          value={values[f.key] ?? ''}
          onChange={set(f.key)}
          placeholder={singleRow ? '' : tempUnit === 'F' ? 'e.g. 101.3' : f.placeholder}
        />
        <select
          aria-label="Temperature unit"
          className="absolute inset-y-px right-px w-11 cursor-pointer rounded-r-lg border-0 border-l border-slate-200 bg-slate-50 px-0.5 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-brand-200"
          value={tempUnit}
          onChange={changeTempUnit}
        >
          {TEMPERATURE_UNITS.map((u) => <option key={u.value} value={u.value}>{u.label}</option>)}
        </select>
      </div>
    </div>
  );
  const renderField = (f) => (f.key === 'temperature' ? renderTemperature(f) : renderInput(f));

  const readings = PET_VITAL_FIELDS.filter((f) => ['number'].includes(f.kind) || (f.kind === 'text' && !f.options));
  const findings = byKind('text').filter((f) => f.options);

  return (
    <div className="space-y-2">
      {singleRow ? (
        <div className="grid grid-cols-2 gap-x-2 gap-y-2 sm:grid-cols-4 md:grid-cols-6 xl:grid-cols-11">
          {[...readings, ...findings].map(renderField)}
        </div>
      ) : (
        <>
          <div className={`grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3 ${compact ? 'lg:grid-cols-3' : 'lg:grid-cols-7'}`}>
            {readings.map(renderField)}
          </div>
          <div className={`grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-2 ${compact ? '' : 'lg:grid-cols-4'}`}>
            {findings.map(renderInput)}
          </div>
        </>
      )}
      <div className={`grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-2 ${withComments && !compact ? 'lg:grid-cols-3' : ''}`}>
        {byKind('textarea').map((f) => (
          <div key={f.key}>
            <label className="label" htmlFor={`${idPrefix}-${f.key}`}>{f.label}</label>
            <textarea
              id={`${idPrefix}-${f.key}`}
              className="input"
              rows={2}
              maxLength={f.maxLength}
              value={values[f.key] ?? ''}
              onChange={set(f.key)}
            />
          </div>
        ))}
        {withComments && (
          <div>
            <label className="label" htmlFor={`${idPrefix}-comments`}>Comments</label>
            <textarea
              id={`${idPrefix}-comments`}
              className="input"
              rows={2}
              maxLength={1000}
              value={values.comments ?? ''}
              onChange={set('comments')}
            />
          </div>
        )}
      </div>
    </div>
  );
}
