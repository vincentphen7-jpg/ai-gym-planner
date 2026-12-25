// Every text the screens pass to T() must exist in Indonesian. Lists what is missing. No browser needed.
import fs from 'node:fs';
globalThis.document = { documentElement: {} };
const { T, setLang } = await import('../js/i18n.js'); setLang('id');
const root = new URL('../', import.meta.url).pathname, SAME = new Set(['Volume', 'Set', 'Sets', 'Total', 'Superset', 'OK', 'Smith', 'Barbell', 'Dumbbell', 'AI Coach', 'Drop', 'Drop set', 'Edit', 'Edit set', 'Split', 'Target', 'Generator', 'Compound', 'compound', 'Back-off', 'band', '2-digit', 'AI Gym Planner', 'English', 'Bahasa Indonesia', 'Indonesia', 'Barbell (total)', 'Browser', 'Error']);
const files = ['js/app.js', 'js/engine/validate.js', 'js/engine/recovery.js', ...fs.readdirSync(root + 'js/ui').map(f => 'js/ui/' + f)], miss = new Set();
const check = s => { if (/[a-z]{3}/.test(s) && !SAME.has(s) && T(s) === s) miss.add(s); };
const un = s => s.replace(/\\(.)/g, '$1');
for (const f of files) {
  const t = fs.readFileSync(root + f, 'utf8');
  for (const m of t.matchAll(/\bT\(\s*(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")/g)) check(un(m[1] ?? m[2]));
  for (const m of t.matchAll(/\bT\([^()'"]*\?\s*'((?:[^'\\]|\\.)*)'\s*:\s*(?:[^'"()]*\?\s*'((?:[^'\\]|\\.)*)'\s*:\s*)?'((?:[^'\\]|\\.)*)'/g)) m.slice(1).filter(Boolean).forEach(x => check(un(x)));
  for (const m of t.matchAll(/(?:\w+: |\['\w*', |line\(|lift\()'([A-Z1-9](?:[^'\\]|\\.)*)'/g)) if (/^[A-Z0-9][^<>]*$/.test(m[1]) && !/^[MW]\d/.test(m[1])) check(un(m[1]));
}
console.log(miss.size ? `FAIL ${miss.size} texts have no Indonesian version` : 'PASS every screen text has an Indonesian version');
for (const s of miss) console.log(JSON.stringify(s));
process.exit(miss.size ? 1 : 0);
