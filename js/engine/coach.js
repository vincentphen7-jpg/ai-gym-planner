// Rule-based bilingual (English / Indonesian) coach intent parser. Pure; no API calls.
// The UI executes the returned actions. An optional LLM adapter can be plugged in later
// for open-ended questions (see js/coach-llm.js), but routine commands never need it.

const ID_WORDS = ['hari', 'mau', 'latihan', 'menit', 'saya', 'sedang', 'ganti', 'buat', 'buatkan', 'yang', 'tidak', 'apa', 'sebaiknya', 'kali', 'seminggu', 'kurangi', 'durasi', 'menjadi', 'masih', 'pegal', 'punggung', 'dada', 'setelah', 'dipakai', 'jam', 'aku', 'gue', 'dong', 'tolong', 'bisa', 'tanpa', 'selama', 'ini', 'lagi', 'kaki', 'bahu', 'mesin', 'olahraga', 'program', 'minggu', 'jadi', 'pakai', 'menggunakan', 'dan', 'berapa', 'cedera', 'cidera', 'sakit', 'nyeri', 'lutut', 'pinggang', 'siku', 'bagaimana', 'gimana', 'cara', 'itu', 'sudah', 'udah', 'belum', 'sembuh', 'kenapa', 'kapan', 'bikin', 'punya', 'gerakan', 'jelaskan', 'untuk', 'keseleo', 'terkilir', 'istirahat', 'beban', 'boleh', 'operasi'];

export function detectLang(text) {
  const w = text.toLowerCase().match(/[a-z]+/g) || [];
  const hits = w.filter(x => ID_WORDS.includes(x)).length;
  return hits >= 1 && hits / Math.max(1, w.length) > 0.12 ? 'id' : 'en';
}

// Ordered: longer phrases first so "upper chest" beats "chest".
const MUSCLE_WORDS = [
  ['upper chest', ['upper_chest']], ['dada atas', ['upper_chest']], ['front delt', ['front_delts']], ['bahu depan', ['front_delts']],
  ['side delt', ['side_delts']], ['lateral delt', ['side_delts']], ['bahu samping', ['side_delts']], ['rear delt', ['rear_delts']], ['bahu belakang', ['rear_delts']],
  ['lengan bawah', ['forearms']], ['forearm', ['forearms']], ['paha depan', ['quads']], ['paha belakang', ['hamstrings']],
  ['chest', ['chest']], ['pecs', ['chest']], ['dada', ['chest']], ['lats', ['lats']], ['sayap', ['lats']], ['punggung', ['back']], ['back', ['back']],
  ['traps', ['traps']], ['trapesius', ['traps']], ['shoulder', ['shoulders']], ['delts', ['shoulders']], ['bahu', ['shoulders']], ['pundak', ['shoulders']],
  ['bicep', ['biceps']], ['bisep', ['biceps']], ['tricep', ['triceps']], ['trisep', ['triceps']], ['lengan', ['biceps', 'triceps']], ['arms', ['biceps', 'triceps']], ['arm', ['biceps', 'triceps']],
  ['abs', ['abs']], ['perut', ['abs']], ['core', ['core']], ['quad', ['quads']], ['hamstring', ['hamstrings']], ['hams', ['hamstrings']],
  ['glute', ['glutes']], ['bokong', ['glutes']], ['pantat', ['glutes']], ['butt', ['glutes']], ['calves', ['calves']], ['calf', ['calves']], ['betis', ['calves']],
  ['legs', ['quads', 'hamstrings', 'glutes', 'calves']], ['leg', ['quads', 'hamstrings', 'glutes', 'calves']], ['kaki', ['quads', 'hamstrings', 'glutes', 'calves']],
];
const CATEGORY_WORDS = [
  ['push day', 'push'], ['pull day', 'pull'], ['leg day', 'legs'], ['hari kaki', 'legs'], ['upper body', 'upper'], ['tubuh atas', 'upper'], ['badan atas', 'upper'],
  ['lower body', 'lower'], ['tubuh bawah', 'lower'], ['badan bawah', 'lower'], ['full body', 'full'], ['seluruh tubuh', 'full'], ['full-body', 'full'],
  ['cardio', 'cardio'], ['kardio', 'cardio'], ['push', 'push'], ['pull', 'pull'],
];
export const EQUIP_WORDS = [
  ['chest press', ['chest_press']], ['pec deck', ['pec_deck']], ['lat pulldown', ['lat_pulldown']], ['pulldown', ['lat_pulldown']], ['seated row', ['seated_row']],
  ['shoulder press', ['shoulder_press']], ['leg press', ['leg_press']], ['leg extension', ['leg_ext']], ['leg curl', ['leg_curl']], ['hack squat', ['hack_squat']],
  ['squat rack', ['squat_rack']], ['rak squat', ['squat_rack']], ['smith', ['smith']], ['cable', ['cable']], ['kabel', ['cable']], ['barbell', ['barbell']], ['dumbbell', ['dumbbells']],
  ['bench', ['flat_bench', 'adj_bench']], ['bangku', ['flat_bench', 'adj_bench']], ['pull-up bar', ['pullup_bar']], ['pull up bar', ['pullup_bar']], ['band', ['bands']],
  ['treadmill', ['cardio']], ['kettlebell', ['kettlebell']], ['dip', ['dip_station']],
];
const MACHINES = ['smith', 'chest_press', 'pec_deck', 'lat_pulldown', 'seated_row', 'shoulder_press', 'leg_press', 'leg_ext', 'leg_curl', 'hack_squat', 'calf_machine', 'abductor_machine', 'assisted_pullup'];

function findAll(text, table) {
  const out = []; let t = ' ' + text + ' ';
  for (const [w, v] of table) {
    const re = new RegExp('[^a-z]' + w.replace(/[-\s]/g, '[-\\s]?') + '(s|es)?[^a-z]', 'i');
    if (re.test(t)) { out.push(v); t = t.replace(re, ' # '); }
  }
  return out;
}

export function parseDuration(t) {
  let m = t.match(/(\d+(?:[.,]\d+)?)\s*(jam|hours?|hrs?|h)\b/);
  let mins = m ? Math.round(parseFloat(m[1].replace(',', '.')) * 60) : 0;
  const mm = t.match(/(\d+)\s*(menit|minutes?|mins?|m)\b/);
  if (mm) mins += +mm[1];
  if (!mins && /setengah jam|half an hour|half hour/.test(t)) mins = 30;
  if (!mins && /(satu|1) jam|an hour|one hour/.test(t)) mins = 60;
  return mins || null;
}

export function parse(text) {
  const t = text.toLowerCase().trim();
  const lang = detectLang(t);
  const minutes = parseDuration(t);
  const muscles = [...new Set(findAll(t, MUSCLE_WORDS).flat())];
  const cats = findAll(t, CATEGORY_WORDS);
  const equipMentions = findAll(t, EQUIP_WORDS).flat();
  const negEquip = [];
  const negRe = /(no|without|tanpa|tidak (?:pakai|menggunakan|pake)|nggak (?:pakai|pake)|gak (?:pakai|pake)|ga (?:pakai|pake)|jangan (?:pakai|pake)|avoid|skip)\s+(?:the\s+|any\s+)?([a-z\- ]+)/g;
  let mm;
  while ((mm = negRe.exec(t))) {
    const words = mm[2].split(/\s+/).slice(0, 3).join(' ');
    findAll(words, EQUIP_WORDS).flat().forEach(e => negEquip.push(e));
    if (/machine|mesin/.test(words)) negEquip.push(...MACHINES);
  }
  const days = (t.match(/(\d)\s*(?:x|kali|times|days?|hari)\s*(?:a|per|in a|se|dalam)?\s*(?:week|minggu|seminggu)/) || [])[1];
  const has = re => re.test(t);
  let intent = 'unknown';
  if (days || has(/weekly (program|plan|schedule)|program (gym|latihan|mingguan)|jadwal (gym|latihan|mingguan)|split/)) intent = 'weekly';
  else if (has(/occupied|taken|busy|in use|being used|unavailable|not available|sedang dipakai|lagi dipakai|dipakai|penuh|tidak tersedia|ga ada|nggak ada|gak ada/) || (has(/\b(ganti|replace|swap|change|tukar)\b/) && !minutes)) intent = 'replace';
  else if (has(/\b(reduce|shorten|cut|kurangi|persingkat|pendekkan|jadikan|make it|ubah durasi|change duration)\b/) && minutes) intent = 'adjust_duration';
  else if (has(/sore|pegal|nyeri|capek|lelah|tired|doms|sakit|kaku/)) intent = 'soreness';
  else if (has(/what should i (train|do|work)|what to train|apa yang sebaiknya|latih apa|latihan apa|harus latih|recommend|rekomendasi|just plan|plan my workout|enaknya latihan/)) intent = 'recommend';
  else if (muscles.length || cats.length || minutes || negEquip.length || has(/workout|latihan|make me|buatkan|buat|generate|olahraga/)) intent = 'generate';
  else if (has(/^(hi|hello|hey|halo|hai)\b|help|bantuan|bisa apa/)) intent = 'help';
  return { lang, intent, minutes, muscles, category: cats[0] || null, equipMentions, excludeEquip: [...new Set(negEquip)], days: days ? +days : null, raw: text };
}

const L = {
  en: {
    help: 'I can build workouts, swap exercises, adjust duration, plan your week, work around an injury and answer basic gym questions. Try: "45 minute back and biceps", "chest press is taken, replace it", or "make a 5-day program".',
    generate: (n, m) => `Here's your ${n} (${m} min). Tap Start when you're ready, or edit anything first.`,
    recommend: (n, why) => `I'd suggest ${n} today. ${why}`,
    noPlan: 'There is no workout open to change yet. Tell me what you want to train and I\'ll build one.',
    replaced: (a, b) => `Swapped ${a} for ${b}. Same muscles, different equipment.`,
    noAlt: 'I couldn\'t find a suitable alternative with your current gym equipment.',
    notInPlan: 'None of the exercises in your current workout uses that equipment, so nothing needs replacing.',
    whichEx: 'Which exercise should I replace? Mention the machine or exercise name.',
    duration: (m, e) => `Done. The workout now fits about ${m} minutes (estimated ${e} min).`,
    sore: (ms) => `Noted that your ${ms} feel sore. I've lowered their readiness, so new workouts will steer around them. Light movement and mobility can help.`,
    soreGen: (n) => ` A suitable option now: ${n}.`,
    weekly: (d, s) => `I've drafted a ${d}-day ${s} program. Review it below and confirm to save it as your weekly plan.`,
    unknown: 'I didn\'t quite get that. You can ask for a workout by time and muscles, replace an exercise, plan your week, or ask what an exercise is.',
    estimate: 'Estimates only, not medical advice.',
    general: 'General guidance, not medical advice.',
    exercise: (n, m) => `${n} trains mainly your ${m}. Here is how to do it:`,
    exLimited: (l) => `Skip this one for now: it uses a body part you protect (${l}).`,
    urgent: 'Please stop training. Chest pain, trouble breathing, fainting, sudden numbness or a racing heartbeat can be serious. If it is happening now, or comes back, call your local emergency number or see a doctor right away. I will not plan a workout for this.',
    hurt: (l) => `Sorry to hear that. I can keep workouts away from your ${l}.`,
    hurtWhich: 'Sorry to hear that. Which part exactly? Pick it below so workouts can work around it.',
    hurtSaved: (l) => `Your Profile already protects your ${l}, so every workout works around it.`,
    hurtSee: 'If it is severe, swollen, numb or not improving, see a doctor or physio first.',
    protect: (l) => `This workout works around your ${l}. If anything hurts, stop that exercise.`,
    askSave: 'Your Profile has not changed. Save this so every future workout does the same?',
    protectEmpty: (l) => `Nothing I know for that request is suitable while protecting your ${l}. Try other muscles, or rest and ask a physio which movements are fine.`,
    healed: (l) => `Good to hear. Remove the protection for your ${l} from your Profile? Start light when you do.`,
    healedNone: 'Good to hear. That part is not protected in your Profile, so nothing needs to change. Start light.',
  },
  id: {
    help: 'Saya bisa membuat workout, mengganti exercise, mengatur durasi, menyusun program mingguan, menghindari bagian yang cedera, dan menjawab pertanyaan dasar gym. Coba: "Latihan punggung dan biceps 45 menit", "Mesin chest press sedang dipakai, ganti exercise", atau "Buat program gym 5 kali seminggu".',
    generate: (n, m) => `Ini workout ${n} kamu (${m} menit). Tekan Mulai kalau sudah siap, atau edit dulu.`,
    recommend: (n, why) => `Saran saya hari ini: ${n}. ${why}`,
    noPlan: 'Belum ada workout yang terbuka. Sebutkan otot yang mau dilatih, nanti saya buatkan.',
    replaced: (a, b) => `${a} sudah diganti dengan ${b}. Otot yang dilatih sama, alatnya berbeda.`,
    noAlt: 'Tidak ada alternatif yang cocok dengan alat di gym kamu saat ini.',
    notInPlan: 'Tidak ada exercise di workout kamu saat ini yang memakai alat itu, jadi tidak perlu diganti.',
    whichEx: 'Exercise mana yang mau diganti? Sebutkan nama mesin atau exercise-nya.',
    duration: (m, e) => `Selesai. Workout sekarang disesuaikan ke sekitar ${m} menit (estimasi ${e} menit).`,
    sore: (ms) => `Oke, ${ms} kamu masih pegal. Skor pemulihan otot itu sudah saya turunkan, jadi workout berikutnya akan menghindarinya. Gerakan ringan dan mobilitas bisa membantu.`,
    soreGen: (n) => ` Pilihan yang cocok sekarang: ${n}.`,
    weekly: (d, s) => `Saya sudah menyusun program ${s} ${d} hari. Cek di bawah lalu konfirmasi untuk menyimpannya sebagai jadwal mingguan.`,
    unknown: 'Maaf, saya kurang paham. Kamu bisa minta workout berdasarkan durasi dan otot, ganti exercise, susun program mingguan, atau tanya arti sebuah gerakan.',
    estimate: 'Hanya estimasi, bukan saran medis.',
    general: 'Panduan umum, bukan saran medis.',
    exercise: (n, m) => `${n} terutama melatih ${m}. Caranya (langkah dalam bahasa Inggris, lihat juga gambarnya):`,
    exLimited: (l) => `Lewati dulu gerakan ini karena memakai bagian yang kamu lindungi (${l}).`,
    urgent: 'Tolong berhenti latihan. Nyeri dada, sesak napas, pingsan, mati rasa mendadak, atau jantung berdebar bisa jadi serius. Kalau sedang terjadi atau muncul lagi, segera hubungi nomor darurat setempat atau ke dokter. Saya tidak akan membuat workout untuk kondisi ini.',
    hurt: (l) => `Semoga cepat pulih. Saya bisa membuat workout yang menghindari ${l}.`,
    hurtWhich: 'Semoga cepat pulih. Bagian mana tepatnya? Pilih di bawah supaya workout bisa menghindarinya.',
    hurtSaved: (l) => `Profilmu sudah melindungi ${l}, jadi semua workout menghindarinya.`,
    hurtSee: 'Kalau parah, bengkak, mati rasa, atau tidak membaik, periksakan dulu ke dokter atau fisioterapis.',
    protect: (l) => `Workout ini menghindari ${l}. Kalau ada yang terasa sakit, hentikan gerakan itu.`,
    askSave: 'Profilmu belum berubah. Simpan supaya semua workout berikutnya juga begitu?',
    protectEmpty: (l) => `Tidak ada gerakan yang cocok untuk permintaan itu sambil melindungi ${l}. Coba otot lain, atau istirahat dan tanya fisioterapis gerakan apa yang aman.`,
    healed: (l) => `Syukurlah. Hapus perlindungan ${l} dari Profil? Mulai ringan dulu ya.`,
    healedNone: 'Syukurlah. Bagian itu tidak dilindungi di Profil, jadi tidak ada yang perlu diubah. Mulai ringan dulu ya.',
  },
};
export function t(lang, key, ...a) { const v = (L[lang] || L.en)[key]; return typeof v === 'function' ? v(...a) : v; }
