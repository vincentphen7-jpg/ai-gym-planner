// Builds media/*.svg and media/thumbs.webp from the open illustration set.
// Usage: git clone https://github.com/InlitX/GymMane, then
//   node tools/build-media.cjs path/to/GymMane/assets/art      (needs Playwright)
// Source files hold one SVG path per line, one line per pose, on a 512 x 512 grid.
const fs = require('fs'), path = require('path'), { pathToFileURL } = require('url');
const { chromium } = require('playwright');
const src = process.argv[2], out = path.join(__dirname, '..', 'media'), CELL = 112;

// The middle pose is often drawn at another scale, so first + last is the default.
const POSES = { burpee: [0, 1, 2], 'jump-squat': [0, 1], 'flutter-kick': [0, 1], 'mountain-climber': [0, 1], 'treadmill-incline-walk': [0, 1], 'ab-wheel': [1], 'cable-crunch': [1], plank: [2], 'side-plank': [0], 'dead-hang': [2] };
// Thumbnails show the first pose unless the last one is easier to recognise.
const LAST = new Set('squat front-squat bodyweight-squat smith-machine-squat bulgarian-split-squat cossack-squat crunch decline-sit-up lying-leg-raise hanging-leg-raise hanging-knee-raise jump-squat wall-sit sissy-squat v-up superman-hold romanian-deadlift deadlift bird-dog dead-bug cable-upright-row dumbbell-upright-row bicep-curl band-biceps-curl reverse-curl zottman-curl plate-front-raise hollow-body-hold reverse-crunch donkey-kick single-leg-glute-bridge barbell-rear-delt-row smith-rear-delt-row lying-rear-lateral-raise reverse-pec-deck bayesian-cable-curl'.split(' '));

(async () => {
  const { ARTS, THUMB_COLS } = await import(pathToFileURL(path.join(__dirname, '../js/data/media.js')));
  const b = await chromium.launch(), p = await b.newPage();
  for (const f of fs.readdirSync(out)) if (f.endsWith('.svg')) fs.unlinkSync(path.join(out, f));
  const thumbs = [];
  for (const art of ARTS) {
    const all = fs.readFileSync(path.join(src, art + '.txt'), 'utf8').split('\n').map(s => s.trim()).filter(Boolean);
    const poses = (POSES[art] || [0, all.length - 1]).map(i => all[i]);
    if (poses.some(d => !/^[Mm][\d\s.,a-zA-Z-]+$/.test(d))) throw new Error('Unexpected path data in ' + art);
    // Crop to what is drawn, with the same crop for each pose so the figure stays put.
    const box = await p.evaluate(ds => {
      document.body.innerHTML = `<svg viewBox="0 0 512 512">${ds.map(d => `<path d="${d}"/>`).join('')}</svg>`;
      const r = [...document.querySelectorAll('path')].map(x => x.getBBox());
      const x0 = Math.max(0, Math.min(...r.map(q => q.x)) - 8), y0 = Math.max(0, Math.min(...r.map(q => q.y)) - 8);
      return [x0, y0, Math.min(512, Math.max(...r.map(q => q.x + q.width)) + 8) - x0, Math.min(512, Math.max(...r.map(q => q.y + q.height)) + 8) - y0].map(Math.round);
    }, poses);
    fs.writeFileSync(path.join(out, art + '.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box.join(' ')}"><!-- CC BY-SA 4.0. Everkinetic; Bryl Lim (Workout Guide); GymMane. See CREDITS.md -->\n${poses.map(d => `<path fill-rule="evenodd" d="${d}"/>`).join('\n')}\n</svg>\n`);
    thumbs.push({ d: poses[LAST.has(art) ? poses.length - 1 : 0], art });
  }
  const url = await p.evaluate(({ thumbs, cols, C }) => {
    const c = document.createElement('canvas'); c.width = cols * C; c.height = Math.ceil(thumbs.length / cols) * C;
    const g = c.getContext('2d'); g.fillStyle = g.strokeStyle = '#fff';
    document.body.innerHTML = '<svg viewBox="0 0 512 512"><path/></svg>'; const el = document.querySelector('path');
    thumbs.forEach((t, i) => {
      el.setAttribute('d', t.d); const r = el.getBBox(), s = (C - 12) / Math.max(r.width, r.height);
      g.save(); g.translate((i % cols + .5) * C, (Math.floor(i / cols) + .5) * C); g.scale(s, s); g.translate(-r.x - r.width / 2, -r.y - r.height / 2);
      const q = new Path2D(t.d); g.fill(q, 'evenodd'); g.lineWidth = .7 / s; g.stroke(q); g.restore();
    });
    return c.toDataURL('image/webp', .8);
  }, { thumbs, cols: THUMB_COLS, C: CELL });
  fs.writeFileSync(path.join(out, 'thumbs.webp'), Buffer.from(url.split(',')[1], 'base64'));
  await b.close(); console.log(ARTS.length + ' pictures written');
})();
