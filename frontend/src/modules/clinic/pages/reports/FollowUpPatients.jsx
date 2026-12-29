import { Fragment, useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { CalendarClock, Search, Calendar, MessageCircle, Pencil, Check, X } from 'lucide-react';
import { CardHeader, Spinner, EmptyState, Toast } from '../../../../components/ui.jsx';
import { useToast } from '../../../../hooks/useToast.js';
import { prescriptionApi, clinicApi } from '../../api.js';
import { dayKey, localDateKey } from '../../../../utils/localDate.js';

const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-IN') : '-');

const PERIODS = [
  { key: 'day', label: 'Day' },
  { key: 'week', label: 'Week' },
  { key: 'month', label: 'Month' },
  { key: 'all', label: 'All' },
];

// "2026-12-29" -> that calendar day in the browser's own time zone.
const toLocalDate = (key) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
};

// First and last day of the period holding `key`. Weeks run Monday to Sunday.
const periodRange = (period, key) => {
  if (period === 'all') return {};
  if (period === 'day') return { from: key, to: key };
  const d = toLocalDate(key);
  const [y, m, day] = [d.getFullYear(), d.getMonth(), d.getDate()];
  if (period === 'month') return { from: localDateKey(new Date(y, m, 1)), to: localDateKey(new Date(y, m + 1, 0)) };
  const monday = day - ((d.getDay() + 6) % 7);
  return { from: localDateKey(new Date(y, m, monday)), to: localDateKey(new Date(y, m, monday + 6)) };
};

const longDate = (key) =>
  toLocalDate(key).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

const periodLabel = (period, key) => {
  if (period === 'all') return 'All dates';
  if (period === 'day') return key === localDateKey() ? `Today, ${longDate(key)}` : longDate(key);
  if (period === 'month') return toLocalDate(key).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  const { from, to } = periodRange(period, key);
  return `${fmtDate(toLocalDate(from))} to ${fmtDate(toLocalDate(to))}`;
};

// Assumes a 10-digit number is Indian (+91) since no country-code field
// exists on the patient record — matches the same convention used for the
// Doctor's -> Send action.
const normalizeMobile = (raw) => {
  const digits = (raw || '').replace(/\D/g, '');
  if (!digits) return '';
  return digits.length === 10 ? `91${digits}` : digits;
};

export default function FollowUpPatients() {
  const { toast, show } = useToast();
  const [period, setPeriod] = useState('day');
  const [date, setDate] = useState(() => localDateKey());
  const [search, setSearch] = useState('');
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [clinic, setClinic] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [editDate, setEditDate] = useState('');
  const [savingId, setSavingId] = useState(null);

  useEffect(() => { clinicApi.get().then(setClinic).catch(() => setClinic(null)); }, []);

  // Only the latest request may fill the list, so a slow answer for the
  // previous filter can't replace the current one.
  const requestNo = useRef(0);
  const load = useCallback((p, d, s) => {
    const no = ++requestNo.current;
    setLoading(true);
    prescriptionApi.followUp({ ...periodRange(p, d), search: s || undefined })
      .then((data) => { if (no === requestNo.current) setRows(data); })
      .catch(() => {
        if (no !== requestNo.current) return;
        setRows([]);
        show('Failed to load follow-up patients', 'error');
      })
      .finally(() => { if (no === requestNo.current) setLoading(false); });
  }, [show]);

  // Debounced so typing in the search box doesn't fire a request per keystroke.
  useEffect(() => {
    const t = setTimeout(() => load(period, date, search), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [period, date, search]);

  // One group per next visit day; the API already sorts by that day.
  const groups = useMemo(() => {
    const byDay = new Map();
    for (const r of rows) {
      const key = dayKey(r.NextVisitDate);
      if (!byDay.has(key)) byDay.set(key, []);
      byDay.get(key).push(r);
    }
    return [...byDay];
  }, [rows]);

  const startEdit = (row) => {
    setEditingId(row.PrescriptionId);
    setEditDate(row.NextVisitDate ? row.NextVisitDate.slice(0, 10) : '');
  };

  const saveNextVisitDate = async (row) => {
    setSavingId(row.PrescriptionId);
    try {
      await prescriptionApi.updateNextVisitDate(row.PrescriptionId, editDate || null);
      show('Next visit date updated', 'success');
      setEditingId(null);
      load(period, date, search);
    } catch (err) {
      show(err.response?.data?.error || 'Update failed', 'error');
    } finally {
      setSavingId(null);
    }
  };

  const sendReminder = (row) => {
    const mobile = normalizeMobile(row.MobileNo);
    if (!mobile) return show(`${row.Name} has no mobile number on file`, 'error');

    const message = [
      `${clinic?.Name || 'Clinic'} - Follow Up Reminder`,
      `Patient: ${row.Name}`,
      `Last Visit Date: ${fmtDate(row.LastVisitDate)}`,
      `Plan Date: ${fmtDate(row.NextVisitDate)}`,
    ].join('\n');

    window.open(`https://wa.me/${mobile}?text=${encodeURIComponent(message)}`, '_blank');
  };

  return (
    <div>
      <div className="card">
        <CardHeader
          icon={CalendarClock}
          title="Follow Up Patients"
          subtitle="Patients with a next visit date scheduled from Examine"
          actions={
            <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
              <div className="flex rounded-lg border border-ink-200 bg-ink-50 p-0.5" role="group" aria-label="Period">
                {PERIODS.map((p) => (
                  <button
                    key={p.key}
                    type="button"
                    aria-pressed={period === p.key}
                    onClick={() => setPeriod(p.key)}
                    className={`rounded-md px-3 py-1 text-13 font-medium transition-colors ${period === p.key ? 'bg-brand-600 text-white shadow-sm' : 'text-ink-600 hover:bg-white'}`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <div className="relative flex-1 sm:w-64 sm:flex-none">
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
                <input
                  className="input pl-9"
                  placeholder="Search name or mobile..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <div className="relative flex-1 sm:w-56 sm:flex-none">
                <Calendar size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
                <input
                  type="date"
                  className="input pl-9 disabled:opacity-50"
                  aria-label="Date"
                  value={date}
                  disabled={period === 'all'}
                  onChange={(e) => setDate(e.target.value || localDateKey())}
                />
              </div>
            </div>
          }
        />

        <p className="mb-2 text-13 text-ink-500">
          Showing <span className="font-semibold text-ink-700">{periodLabel(period, date)}</span>
          {!loading && ` · ${rows.length} patient${rows.length === 1 ? '' : 's'}`}
        </p>

        {loading ? (
          <Spinner />
        ) : rows.length === 0 ? (
          <EmptyState message={period === 'day' && date === localDateKey() ? 'No follow-up patients today.' : 'No follow-up patients found.'} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-13">
              <thead>
                <tr className="table-head">
                  <th className="rounded-l-lg px-2.5 py-1.5">Patient Name</th>
                  <th className="px-2.5 py-1.5">Mobile No</th>
                  <th className="px-2.5 py-1.5">Last Visit Date</th>
                  <th className="px-2.5 py-1.5">Next Visit Date</th>
                  <th className="rounded-r-lg px-2.5 py-1.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {groups.map(([day, list]) => (
                  <Fragment key={day}>
                    <tr>
                      <th colSpan={5} scope="colgroup" className="border-b border-brand-100 bg-brand-50 px-2.5 py-1.5 text-left text-13 font-semibold text-brand-700">
                        {day === localDateKey() ? `Today, ${longDate(day)}` : longDate(day)}
                        <span className="ml-2 font-normal text-ink-500">{list.length} patient{list.length === 1 ? '' : 's'}</span>
                      </th>
                    </tr>
                    {list.map((r) => (
                      <tr key={r.PatientId} className="table-row">
                        <td className="px-2.5 py-1">
                          <p className="font-medium text-slate-700">{r.Name}</p>
                          <p className="text-xs text-slate-400">ID #{r.PatientId}</p>
                        </td>
                        <td className="px-2.5 py-1 text-slate-500">{r.MobileNo || '-'}</td>
                        <td className="px-2.5 py-1 text-slate-500">{fmtDate(r.LastVisitDate)}</td>
                        <td className="px-2.5 py-1">
                          {editingId === r.PrescriptionId ? (
                            <div className="flex items-center gap-1">
                              <input
                                type="date"
                                className="input h-9 w-40"
                                value={editDate}
                                onChange={(e) => setEditDate(e.target.value)}
                              />
                              <button
                                className="btn-ghost !p-1.5 text-emerald-600 hover:bg-emerald-50 disabled:opacity-30"
                                title="Save"
                                onClick={() => saveNextVisitDate(r)}
                                disabled={savingId === r.PrescriptionId}
                              >
                                <Check size={15} />
                              </button>
                              <button
                                className="btn-ghost !p-1.5 text-red-500 hover:bg-red-50"
                                title="Cancel"
                                onClick={() => setEditingId(null)}
                                disabled={savingId === r.PrescriptionId}
                              >
                                <X size={15} />
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-2">
                              <span className="badge bg-brand-100 text-brand-700">{fmtDate(r.NextVisitDate)}</span>
                              <button className="btn-ghost px-1.5 py-1 text-ink-400 hover:text-brand-600" title="Edit next visit date" onClick={() => startEdit(r)}>
                                <Pencil size={13} />
                              </button>
                            </div>
                          )}
                        </td>
                        <td className="px-2.5 py-1 text-right">
                          <button className="btn-secondary py-1.5" onClick={() => sendReminder(r)} title="Send a WhatsApp reminder">
                            <MessageCircle size={15} /> Send
                          </button>
                        </td>
                      </tr>
                    ))}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Toast toast={toast} />
    </div>
  );
}
