// Movement pictures: small thumbnails in lists, and the moving picture in exercise details.
import { T } from '../i18n.js';
import { esc, on, $ } from './common.js';
import { mediaFor, mediaFile, thumbIndex, videoSearch, ARTS, THUMB_COLS } from '../data/media.js';

const ROWS = Math.ceil(ARTS.length / THUMB_COLS);
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function thumb(id) {
  const m = mediaFor(id);
  if (!m) return '<i class="thumb none" aria-hidden="true">–</i>';
  const i = thumbIndex(m.art), pos = (n, of) => of > 1 ? n / (of - 1) * 100 : 0;
  return `<i class="thumb" aria-hidden="true"><i style="background-size:${THUMB_COLS * 100}% ${ROWS * 100}%;background-position:${pos(i % THUMB_COLS, THUMB_COLS)}% ${pos(Math.floor(i / THUMB_COLS), ROWS)}%"></i></i>`;
}

// Returns the markup at once and fills in the picture when it has loaded.
export function movement(e) {
  const m = mediaFor(e.id);
  const video = `<a class="btn small ghost" href="${esc(videoSearch(e.name))}" target="_blank" rel="noopener noreferrer">▶ ${T('Find a video')}</a>`;
  if (!m) return `<div class="demo move"><p class="mute small">${T('No picture for this one yet. Use the video search and the steps below.')}</p><div class="row wrap">${video}</div></div>`;
  setTimeout(() => load(m.art, e.name));
  return `<div class="demo move"><div class="poses" data-art="${m.art}"></div>
    ${m.similar ? `<p class="note small">${T('The picture shows a close variation, not this exact version. Follow the written steps.')}</p>` : ''}
    <div class="row wrap"><button class="btn small ghost" data-a="poseToggle" hidden></button>${video}</div></div>`;
}

const read = new Map(); // art → { box, paths }, so a redraw shows the picture at once
async function readArt(art) {
  if (read.has(art)) return read.get(art);
  const res = await fetch(mediaFile(art)); if (!res.ok) throw 0;
  const svg = new DOMParser().parseFromString(await res.text(), 'image/svg+xml').documentElement;
  const box = svg.getAttribute('viewBox'), paths = [...svg.querySelectorAll('path')].map(p => p.getAttribute('d'));
  if (!box || !paths.length) throw 0;
  read.set(art, { box, paths });
  return read.get(art);
}
// One still line drawing for a colour tile. Decorative, so it stays empty when it cannot load.
const lineSVG = a => `<svg viewBox="${esc(a.box)}" preserveAspectRatio="xMaxYMax meet"><path fill-rule="evenodd" d="${esc(a.paths[1] || a.paths[0])}"/></svg>`;
export function tileArt(id) {
  const art = mediaFor(id)?.art; if (!art) return '';
  if (!read.has(art)) readArt(art).then(a => { const el = $(`.tart[data-art="${art}"]`); if (el) el.innerHTML = lineSVG(a); }).catch(() => {});
  return `<div class="tart" data-art="${art}" aria-hidden="true">${read.has(art) ? lineSVG(read.get(art)) : ''}</div>`;
}

async function load(art, name) {
  const at = () => $(`.poses[data-art="${art}"]`);
  try {
    const { box, paths } = await readArt(art);
    const el = at(); if (!el) return;
    el.setAttribute('role', 'img'); el.setAttribute('aria-label', T('Movement picture: {0}', name));
    el.innerHTML = paths.map(d => `<svg viewBox="${esc(box)}" aria-hidden="true"><path fill-rule="evenodd" d="${esc(d)}"/></svg>`).join('');
    el.classList.add('n' + paths.length);
    const b = el.closest('.move').querySelector('[data-a="poseToggle"]');
    if (paths.length > 1) { b.hidden = false; play(el, b, !still()); }
  } catch { const el = at(); if (el) el.innerHTML = `<p class="mute small">${T('The picture could not load. Connect to the internet once and open it again.')}</p>`; }
}
function play(el, b, go) {
  el.classList.toggle('play', go);
  b.textContent = go ? `❚❚ ${T('Side by side')}` : `▶ ${T('Play movement')}`;
}
on('poseToggle', b => { const el = b.closest('.move').querySelector('.poses'); play(el, b, !el.classList.contains('play')); });
