// Calendar dates in the browser's own time zone, as YYYY-MM-DD.
// Don't use toISOString().slice(0, 10) for this: that is the UTC date, which in
// India is still "yesterday" until 5:30 AM.
export const localDateKey = (date = new Date()) => {
  const d = date instanceof Date ? date : new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

// The calendar day of a value from the API, as YYYY-MM-DD. DATE columns arrive
// as midnight UTC ("2026-12-04T00:00:00.000Z") and are read as written;
// timestamps (CreatedAt, ConfirmedAt...) are real moments and take the
// browser's own day, so a visit at 1 AM India time isn't filed under yesterday.
export const dayKey = (v) => {
  if (!v) return '';
  const s = v instanceof Date ? v.toISOString() : String(v);
  if (s.length <= 10 || /T00:00:00(\.0+)?Z$/.test(s)) return s.slice(0, 10);
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? s.slice(0, 10) : localDateKey(d);
};
