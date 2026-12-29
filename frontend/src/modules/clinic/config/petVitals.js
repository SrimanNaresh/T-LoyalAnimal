// Temperature is always saved in °C. °C / °F is only how it is typed and shown,
// remembered on this device.
export const TEMPERATURE_UNITS = [{ value: 'C', label: '°C' }, { value: 'F', label: '°F' }];
const TEMP_UNIT_KEY = 'clinic.temperatureUnit';
export const getTemperatureUnit = () => {
  try { return localStorage.getItem(TEMP_UNIT_KEY) === 'F' ? 'F' : 'C'; } catch { return 'C'; }
};
export const setTemperatureUnit = (unit) => {
  try { localStorage.setItem(TEMP_UNIT_KEY, unit); } catch { /* storage unavailable: stays °C */ }
};

const isNumber = (v) => v != null && String(v).trim() !== '' && Number.isFinite(Number(v));
const cToF = (v) => (isNumber(v) ? Number(((Number(v) * 9) / 5 + 32).toFixed(1)) : v);
// Two decimals, so a °F reading comes back exactly as it was typed.
const fToC = (v, digits = 2) => (isNumber(v) ? Number((((Number(v) - 32) * 5) / 9).toFixed(digits)) : v);

// Value to keep in the box when the unit is switched. A reading that fits the old
// unit is converted; one that does not (101 while on °C) was typed for the new unit.
export const switchTemperature = (v, from, to) => {
  if (from === to || !isNumber(v)) return v;
  const isFahrenheit = Number(v) > 50;
  if (from === 'C') return isFahrenheit ? v : cToF(v);
  return isFahrenheit ? fToC(v, 1) : v;
};

// A saved reading as shown on screen and in print: { value, unit }.
export const vitalDisplay = (col, value, unit = '') =>
  col === 'Temperature' && isNumber(value) && getTemperatureUnit() === 'F'
    ? { value: cToF(value), unit: '°F' }
    // No unit after words ("Normal", not "Normal /min").
    : { value, unit: /\d/.test(String(value ?? '')) ? unit : '' };

// Pet clinical examination fields for the Vital Sign screen and its list.
// key = API body key, col = VitalSign column, kind = how it is entered.
export const PET_VITAL_FIELDS = [
  { key: 'weight', col: 'Weight', label: 'Weight (kg)', kind: 'number', step: '0.01', placeholder: 'e.g. 12.5', short: 'Wt', unit: 'kg' },
  { key: 'temperature', col: 'Temperature', label: 'Temperature', kind: 'number', step: '0.1', placeholder: 'e.g. 38.5', short: 'Temp', unit: '°C' },
  { key: 'pulseRate', col: 'PulseRate', label: 'Pulse (/min)', kind: 'text', maxLength: 8, short: 'Pulse', unit: '/min' },
  { key: 'heartRate', col: 'HeartRate', label: 'Heart Rate (bpm)', kind: 'text', maxLength: 8, short: 'HR', unit: 'bpm' },
  { key: 'respiratoryRate', col: 'RespiratoryRate', label: 'Respiratory Rate (/min)', kind: 'text', maxLength: 8, short: 'RR', unit: '/min' },
  { key: 'crp', col: 'CRP', label: 'CRP', kind: 'text', maxLength: 50, short: 'CRP' },
  { key: 'stt', col: 'STT', label: 'STT', kind: 'text', maxLength: 50, short: 'STT' },
  { key: 'skinCoat', col: 'SkinCoat', label: 'Skin Coat', kind: 'text', maxLength: 200, options: ['Normal', 'Rough', 'Dull', 'Alopecia', 'Ectoparasites'] },
  { key: 'cmm', col: 'CMM', label: 'CMM', kind: 'text', maxLength: 100, options: ['Pink', 'Pale', 'Congested', 'Cyanotic', 'Icteric'], short: 'CMM' },
  { key: 'vmm', col: 'VMM', label: 'VMM', kind: 'text', maxLength: 100, options: ['Pink', 'Pale', 'Congested', 'Cyanotic', 'Icteric'] },
  { key: 'oralCavity', col: 'OralCavity', label: 'Oral Cavity', kind: 'text', maxLength: 500, options: ['Normal', 'Pale', 'Ulcers', 'Tartar'] },
  { key: 'abdominalExam', col: 'AbdominalExam', label: 'Abdominal Examination', kind: 'textarea', maxLength: 1000 },
  { key: 'rectalExam', col: 'RectalExam', label: 'Rectal Examination', kind: 'textarea', maxLength: 1000 },
];

export const emptyPetVitals = () =>
  Object.fromEntries([...PET_VITAL_FIELDS.map((f) => [f.key, '']), ['temperatureUnit', getTemperatureUnit()], ['comments', '']]);

// A saved VitalSign row -> form values.
export const petVitalsFromRow = (row) => ({
  ...Object.fromEntries(PET_VITAL_FIELDS.map((f) => [f.key, vitalDisplay(f.col, row?.[f.col]).value ?? ''])),
  temperatureUnit: getTemperatureUnit(),
  comments: row?.Comments ?? '',
});

// Form values -> API body (blank -> null, temperature in °C).
export const petVitalsPayload = (form) =>
  Object.fromEntries(
    [...PET_VITAL_FIELDS.map((f) => f.key), 'comments'].map((k) => {
      const v = k === 'temperature' && form.temperatureUnit === 'F' ? fToC(form[k]) : form[k];
      return [k, v === '' || v == null ? null : typeof v === 'string' ? v.trim() || null : v];
    }),
  );
