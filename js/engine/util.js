// Shared helpers (pure).
export const KG_PER_LB = 0.45359237;
export const uid = (p = 'id') => p + '_' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const round = (v, step) => Math.round(v / step) * step;
export const sum = (a, f = x => x) => a.reduce((s, x) => s + (f(x) || 0), 0);
export const toDisplay = (kg, units) => units === 'lb' ? kg / KG_PER_LB : kg;
export const fromDisplay = (v, units) => units === 'lb' ? v * KG_PER_LB : v;
export function fmtW(kg, units, dec) {
  if (kg == null || isNaN(kg)) return '–';
  const v = toDisplay(kg, units);
  const d = dec ?? (Math.abs(v - Math.round(v)) < 0.05 ? 0 : 1);
  return v.toFixed(d) + ' ' + units;
}
export function fmtDur(sec) {
  sec = Math.max(0, Math.round(sec));
  const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
}
export function localDate(d = new Date()) {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}
export function parseLocalDate(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
export const DAY_MS = 86400000;
export function addDays(dateStr, n) { const d = parseLocalDate(dateStr); d.setDate(d.getDate() + n); return localDate(d); }
export function startOfWeek(d = new Date()) { const x = new Date(d); const day = (x.getDay() + 6) % 7; x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - day); return x; }
// Weight increment by load type (kg) for rounding and progression suggestions.
export const INC = { bb: 2.5, db: 2, db1: 2, machine: 5, cable: 2.5, wbw: 2.5, abw: 5, band: 0, bw: 0, time: 0, cardio: 0 };
export function roundLoad(kg, load) { const s = INC[load] || 0; return s ? Math.max(s, round(kg, s)) : 0; }
export function deepClone(o) { return JSON.parse(JSON.stringify(o)); }
