// Minimal dependency-free SVG charts. Tap a bar/point to see its value.
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const W = 340, H = 170, PL = 34, PR = 8, PT = 10, PB = 24;

function niceMax(v) { if (v <= 0) return 1; const p = Math.pow(10, Math.floor(Math.log10(v))); const n = v / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p; }
function short(v) { return v >= 10000 ? Math.round(v / 1000) + 'k' : v >= 1000 ? (v / 1000).toFixed(1) + 'k' : String(Math.round(v * 10) / 10); }
function axis(max) {
  return [0, 0.5, 1].map(f => { const y = PT + (H - PT - PB) * (1 - f); return `<line x1="${PL}" x2="${W - PR}" y1="${y}" y2="${y}" class="grid"/><text x="${PL - 4}" y="${y + 3}" text-anchor="end" class="ax">${short(max * f)}</text>`; }).join('');
}
function every(n) { return Math.max(1, Math.ceil(n / 7)); }

// data: [{label, value, tip?}]
import { T } from '../i18n.js';
export function barChart(data, { unit = '', empty = T('No data in this period') } = {}) {
  if (!data.length || data.every(d => !d.value)) return `<div class="chart empty">${esc(empty)}</div>`;
  const max = niceMax(Math.max(...data.map(d => d.value)));
  const bw = (W - PL - PR) / data.length;
  const k = every(data.length);
  const bars = data.map((d, i) => {
    const h = (H - PT - PB) * (d.value / max), x = PL + i * bw + bw * 0.15, y = H - PB - h;
    const tip = d.tip || `${d.label}: ${short(d.value)} ${unit}`;
    return `<rect x="${x}" y="${y}" width="${bw * 0.7}" height="${Math.max(h, d.value ? 1 : 0)}" rx="${Math.min(9, bw * 0.24).toFixed(1)}" class="bar" data-tip="${esc(tip)}"/>`
      + (i % k === 0 ? `<text x="${x + bw * 0.35}" y="${H - 8}" text-anchor="middle" class="ax">${esc(d.label)}</text>` : '');
  }).join('');
  return `<div class="chart"><svg viewBox="0 0 ${W} ${H}">${axis(max)}${bars}</svg><div class="tip">&nbsp;</div></div>`;
}

export function lineChart(data, { unit = '', empty = T('No data in this period') } = {}) {
  const pts = data.filter(d => d.value != null && !isNaN(d.value));
  if (pts.length < 1) return `<div class="chart empty">${esc(empty)}</div>`;
  const vals = pts.map(d => d.value);
  let lo = Math.min(...vals), hi = Math.max(...vals);
  if (hi === lo) { hi += 1; lo = Math.max(0, lo - 1); }
  const pad = (hi - lo) * 0.15; lo = Math.max(0, lo - pad); hi += pad;
  const x = i => PL + (pts.length === 1 ? (W - PL - PR) / 2 : i * (W - PL - PR) / (pts.length - 1));
  const y = v => PT + (H - PT - PB) * (1 - (v - lo) / (hi - lo));
  const path = pts.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(d.value).toFixed(1)}`).join(' ');
  const k = every(pts.length);
  const fmt = v => hi - lo < 2 ? v.toFixed(2) : short(v);
  const ticks = [lo, (lo + hi) / 2, hi].map(v => `<line x1="${PL}" x2="${W - PR}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${PL - 4}" y="${y(v) + 3}" text-anchor="end" class="ax">${fmt(v)}</text>`).join('');
  const dots = pts.map((d, i) => `<circle cx="${x(i)}" cy="${y(d.value)}" r="4" class="dot" data-tip="${esc(d.tip || `${d.label}: ${short(d.value)} ${unit}`)}"/>` + (i % k === 0 ? `<text x="${x(i)}" y="${H - 8}" text-anchor="${i && i === pts.length - 1 ? 'end' : 'middle'}" class="ax">${esc(d.label)}</text>` : '')).join('');
  return `<div class="chart"><svg viewBox="0 0 ${W} ${H}">${ticks}<path d="${path}" class="line"/>${dots}</svg><div class="tip">&nbsp;</div></div>`;
}

// Horizontal bars: [{label, value}]
export function hBars(data, { unit = '', max = null } = {}) {
  if (!data.length) return `<div class="chart empty">${T('No data in this period')}</div>`;
  const m = max || Math.max(...data.map(d => d.value)) || 1;
  return `<div class="hbars">${data.map(d => `<div class="hb"><span>${esc(d.label)}</span><div class="hbt"><i style="width:${Math.min(100, d.value / m * 100)}%"></i></div><b>${short(d.value)}${unit ? ' ' + esc(unit) : ''}</b></div>`).join('')}</div>`;
}
