// Interactive front/back muscle map (simplified anatomical illustration).
import { T, ML } from '../i18n.js';
// Regions carry data-m="<muscle>" so taps can select muscles.

const FRONT_SIDE = [ // left side; mirrored for the right
  ['traps', 'M53 33 L42 40 L54 41 Z'],
  ['front_delts', 'M44 41 Q35 41 34 52 Q39 55 44 52 Z'],
  ['side_delts', 'M34 43 Q27 46 28 58 L33 57 Q33 48 37 43 Z'],
  ['upper_chest', 'M58.5 42 L45 42.5 Q42 46 44 51 L58.5 51 Z'],
  ['chest', 'M58.5 51 L44 51 Q43 60 50 64 L58.5 63 Z'],
  ['biceps', 'M29 60 Q27 70 30 80 L37 79 Q39 68 35 58 Z'],
  ['forearms', 'M28 82 Q24 95 27 106 L32 106 Q36 94 36 82 Z'],
  ['core', 'M51 65 L45 66 Q43 84 47 101 L51.5 101 Z'],
  ['quads', 'M58 109 L46 106 Q41 130 46 154 L56 154 Q59.5 130 58 109 Z'],
  ['adductors', 'M59.5 110 L58.6 110 Q59.8 126 57.5 142 L59.5 136 Z'],
  ['calves', 'M45 166 Q42 182 46 200 L50 200 Q52 182 50 166 Z'],
];
const FRONT_CENTER = [['abs', 'M52.5 65 h15 v36 h-15 Z']];
const BACK_SIDE = [
  ['rear_delts', 'M44 41 Q35 41 34 52 Q39 55 45 51 Z'],
  ['side_delts', 'M34 43 Q27 46 28 58 L33 57 Q33 48 37 43 Z'],
  ['lats', 'M57 64 L45 52 Q40 68 48 88 L57 92 Z'],
  ['back', 'M59.5 46 L53 47 L58 64 L58 98 L59.5 98 Z'],
  ['triceps', 'M29 60 Q27 70 30 80 L37 79 Q39 68 35 58 Z'],
  ['forearms', 'M28 82 Q24 95 27 106 L32 106 Q36 94 36 82 Z'],
  ['glutes', 'M59.5 104 L46 104 Q41 117 47 128 L59.5 126 Z'],
  ['hamstrings', 'M58 130 L46 130 Q43 146 47 162 L57 162 Q59.5 146 58 130 Z'],
  ['calves', 'M45 166 Q41 182 46 202 L51 202 Q54 182 50 166 Z'],
];
const BACK_CENTER = [['traps', 'M60 28 L45 40 L60 66 L75 40 Z']];

const SILHOUETTE = `
<circle cx="60" cy="17" r="11"/><rect x="54" y="27" width="12" height="9" rx="3"/>
<path d="M42 38 Q60 32 78 38 L86 44 Q92 52 92 60 L95 82 L94 108 L88 108 L85 84 L82 64 L80 100 Q82 106 80 112 L76 158 L74 204 L66 206 L63 160 L61 116 L59 116 L57 160 L54 206 L46 204 L44 158 L40 112 Q38 106 40 100 L38 64 L35 84 L32 108 L26 108 L25 82 L28 60 Q28 52 34 44 Z"/>
<ellipse cx="29" cy="112" rx="4" ry="5"/><ellipse cx="91" cy="112" rx="4" ry="5"/>
<ellipse cx="50" cy="208" rx="6" ry="3"/><ellipse cx="70" cy="208" rx="6" ry="3"/>`;

function regions(side, center, fill, sel, interactive) {
  const shape = ([m, d], mirror) => {
    const f = fill(m);
    const s = sel?.has(m);
    return `<path d="${d}" data-m="${m}" ${mirror ? 'transform="translate(120 0) scale(-1 1)"' : ''} fill="${f}" class="mreg${s ? ' sel' : ''}${interactive ? ' tap' : ''}"><title>${ML(m)}</title></path>`;
  };
  return side.map(r => shape(r, false) + shape(r, true)).join('') + center.map(r => shape(r, false)).join('');
}

/**
 * fill: (muscle) => css color; sel: Set of selected muscles; interactive: adds tap class.
 */
export function bodyMap({ fill = () => 'var(--m-base)', sel = null, interactive = false, labels = [T('Front'), T('Back')] } = {}) {
  const view = (side, center, label) => `<figure class="bm"><svg viewBox="16 4 88 210" role="img" aria-label="${T('Muscle map')}: ${label}">
    <g class="sil">${SILHOUETTE}</g>${regions(side, center, fill, sel, interactive)}</svg><figcaption>${label}</figcaption></figure>`;
  return `<div class="bodymap">${view(FRONT_SIDE, FRONT_CENTER, labels[0])}${view(BACK_SIDE, BACK_CENTER, labels[1])}</div>`;
}

// Small diagram for an exercise: primary strong, secondary lighter.
export function exerciseDiagram(ex, labels) {
  const p = new Set(ex.primary), s = new Set(ex.secondary);
  return bodyMap({ fill: m => p.has(m) ? 'var(--accent)' : s.has(m) ? 'var(--accent-soft)' : 'var(--m-base)', labels });
}
