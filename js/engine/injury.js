// Finds injuries and pain in a chat message (English / Indonesian). Pure.
// It only recognises words; it does not diagnose. When a word is ambiguous ("back", "kaki"), every possible part is returned.
const PART_WORDS = [ // longer phrases first
  ['lower_back', 'lower back|low back|lumbar|punggung bawah|pinggang|sciatica|saraf kejepit|syaraf kejepit|hnp|(?:herniated|slipped|bulging) dis[ck]s?'],
  ['upper_back', 'upper back|punggung atas'],
  ['wrist', 'pergelangan tangan|jari tangan|jempol tangan|telapak tangan|wrists?|hands?|fingers?|thumbs?|tangan'],
  ['ankle_foot', 'pergelangan kaki|jari kaki|jempol kaki|telapak kaki|ankles?|foot|feet|toes?|heels?|plantar(?: fasciitis)?|tumit|engkel'],
  ['calf', 'tulang kering|calf|calves|achilles|shins?|betis'],
  ['neck', 'neck|leher'], ['shoulder', 'shoulders?|rotator cuff|bahu|pundak'], ['elbow', 'elbows?|siku|sikut'],
  ['chest', 'ribs?|(?:tulang )?rusuk|chest|pecs?|(?:otot )?dada'], ['abdomen', 'hernia|turun berok|abdomen|abdominals?|stomach|abs|perut'],
  ['hip', 'hips?|groin|selangkangan|pinggul|panggul'], ['knee', 'knees?|lutut|acl|mcl|meniscus|patella'], ['thigh', 'thighs?|hamstrings?|quads?|paha'],
  [['knee', 'thigh', 'calf', 'ankle_foot'], 'legs?|kaki'], [['lower_back', 'upper_back'], 'back(?! (?:from|to|in|at)\\b)|punggung'], [['shoulder', 'elbow', 'wrist'], 'arms?|lengan'],
].map(([part, re]) => [[].concat(part), new RegExp(`(?<![a-z])(?:${re})(?![a-z])`, 'g')]);

const STRONG = /(?<![a-z])(injur(?:y|ies|ed)|sprain(?:ed)?|strain(?:ed)?|fractur(?:e|ed)|broken|broke|torn|tendin?itis|tendonitis|surgery|operated|dislocated|hernia(?:ted)?|slipped dis[ck]|acl|meniscus|sciatica|plantar fasciitis|swollen|inflamed|cedera|cidera|terkilir|keseleo|patah|retak|robek|operasi|bengkak|radang|keterbatasan|limitation|kejepit|hnp|turun berok|luka|bermasalah|belum sembuh|belum pulih|not healed|bad (?=knee|back|shoulder|hip|ankle|wrist|elbow|neck|foot))/;
const WEAK = /(?<![a-z])(hurt(?:s|ing)?|pains?|painful|ach(?:e|es|ing)|sakit|nyeri)(?![a-z])/;
const SORE = /(?<![a-z])(sore|soreness|doms|stiff|pegal|pegel|kaku)(?![a-z])/;
const AVOID = /(?<![a-z])(avoid|protect|spare|safe for|easy on|without (?:using|hurting|loading)|(?:do not|don't|doesn't|does not|won't) (?:use|hurt|load|stress)|hindari|menghindari|lindungi|aman (?:untuk|buat)|jangan (?:pakai|pake|gunakan|kena|membebani)|tanpa (?:pakai|membebani)|(?:tidak|nggak|gak|ga) (?:pakai|pake|menggunakan|membebani|menyakiti))(?![a-z])/;
const HEALED = /(?<![a-z])(sembuh|healed|recovered|pulih|better now|fine now|no longer (?:hurts?|injured|sore|painful)|(?:does not|doesn't|don't|not) hurt(?:ing)? anymore|(?:sudah|udah) (?:tidak|nggak|gak|ga) (?:sakit|nyeri|cedera))(?![a-z])/;
const NOT_HEALED = /(?<![a-z])(belum|not|hasn't|haven't|isn't|never|kapan|when|until|sampai|biar|supaya|agar)(?![a-z])[^.!?]{0,24}(sembuh|healed|recovered|pulih|better)/;
const NONE = /(?<![a-z])(no|not|without|never|don't have|do not have|tidak|tidak ada|nggak|gak|ga|tanpa|bukan)\s+(?:(?:any|an?|my|ada|punya|sedang|lagi|really|is)\s+){0,2}(?:injur\w*|pain\w*|hurt\w*|cedera|cidera|sakit|nyeri|surgery|operasi)(?!\s+(?:my|the)(?![a-z]))/g;
const URGENT = /(?<![a-z])(sesak(?: na[fp]as)?|susah na[fp]as|sulit bernapas|short(?:ness)? of breath|(?:can't|cannot|hard to) breathe|dizz(?:y|iness)|pusing|faint(?:ed|ing)?|passed out|pingsan|numb(?:ness)?|mati rasa|kebas|berdebar|palpitations?)(?![a-z])/;
const PAIN = new RegExp(WEAK.source, 'g');
const JOINT = new Set(['neck', 'elbow', 'wrist', 'lower_back', 'hip', 'knee', 'ankle_foot', 'abdomen']);
const AFTER_TRAINING = /(?<![a-z])(after|from|since|setelah|sehabis|habis|abis|gara-gara)(?![a-z])[^.!?]*(workout|training|gym|day|latihan|squat|press|deadlift|kemarin|yesterday)/;

// "latihan kaki" / "leg day" names what to train, not what hurts.
const isTarget = (t, from, to) => /(?:latihan|workout|olahraga|train|training|latih|melatih|exercises?|otot)\s+(?:(?:\d+\s*(?:menit|minutes?|min|jam|hours?)|untuk otot|my|for my|otot)\s+)?$/.test(t.slice(0, from)) && !/aman (?:untuk|buat)|safe for/.test(t.slice(Math.max(0, from - 24), from))
  || /^\s*(?:and [a-z]+ |& [a-z]+ )?(?:day|workout|exercises?|training|session|routine)(?![a-z])/.test(t.slice(to));

// → { parts: [[candidates]], healed, urgent, rest } ; rest is the message without the injured parts, for reading the request.
export function findInjury(text) {
  let t = text.toLowerCase().replace(/[’`]/g, "'");
  const urgentWord = URGENT.test(t);
  const healed = HEALED.test(t) && !NOT_HEALED.test(t);
  if (!healed) t = t.replace(NONE, m => ' '.repeat(m.length));
  const found = [], spans = [];
  let u = t;
  for (const [parts, re] of PART_WORDS) for (const m of u.matchAll(re)) {
    found.push({ parts, from: m.index, to: m.index + m[0].length, word: m[0] });
    u = u.slice(0, m.index) + '#'.repeat(m[0].length) + u.slice(m.index + m[0].length);
  }
  // A clause ends at punctuation or where the request starts ("..., buat latihan", "but make me").
  const cuts = [...t.matchAll(/[,.;!?\n]|(?<![a-z])(?:but|so|tapi|jadi|make|give me|build|create|plan|i want|can you|buat|buatkan|bikin|bikinin|mau|tolong|kasih)(?![a-z])/g)].map(m => m.index);
  const clause = i => cuts.filter(c => c <= i).length;
  const at = re => { const o = new Set(); for (const m of t.matchAll(new RegExp(re.source, 'g'))) o.add(clause(m.index)); return o; };
  const strong = at(STRONG), weak = at(WEAK), avoid = at(AVOID), sore = at(SORE), fresh = AFTER_TRAINING.test(t);
  let chestPain = false;
  const hit = found.sort((a, b) => a.from - b.from).filter(f => {
    if (isTarget(t, f.from, f.to)) return false;
    const c = clause(f.from), joint = f.parts.length === 1 && JOINT.has(f.parts[0]);
    if (healed) return true;
    if (weak.has(c) && !sore.has(c) && f.parts[0] === 'chest' && !/rusuk|rib|otot|pec/.test(f.word)) { chestPain = true; return false; }
    if (strong.has(c)) return true;
    if (avoid.has(c)) return joint || f.parts[0] === 'shoulder' || f.parts[0] === 'calf';
    // Aches after training in a muscle are soreness; in a joint they are treated as an injury.
    return weak.has(c) && !(sore.has(c) && !joint) && !(fresh && !joint);
  });
  // "kaki cedera, tepatnya lutut": a precise part named elsewhere settles a vague one.
  for (const f of hit) if (f.parts.length > 1) { const x = found.find(o => o.parts.length === 1 && f.parts.includes(o.parts[0]) && !isTarget(t, o.from, o.to)); if (x) f.parts = x.parts; }
  for (const f of hit) spans.push(f);
  let rest = t; for (const f of spans) rest = rest.slice(0, f.from) + ' '.repeat(f.to - f.from) + rest.slice(f.to);
  const seen = new Set(), parts = hit.map(f => f.parts).filter(p => { const k = p.join(); if (seen.has(k)) return false; seen.add(k); return true; });
  // "kaki ... lutut" means the knee: drop a vague word when a precise one from its list is there too.
  const exact = parts.filter(p => p.length === 1).map(p => p[0]);
  if (!SORE.test(t)) rest = rest.replace(PAIN, m => ' '.repeat(m.length)); // so the request itself can be read
  return { parts: parts.filter(p => p.length === 1 || !p.some(x => exact.includes(x))), healed, urgent: chestPain || urgentWord, injuryWord: !!(strong.size || weak.size && !sore.size), rest };
}
