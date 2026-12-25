// Rule-based bilingual (English / Indonesian) coach intent parser. Pure; no API calls.
// The UI executes the returned actions. An optional LLM adapter can be plugged in later
// for open-ended questions (see js/coach-llm.js), but routine commands never need it.

const ID_WORDS = ['hari', 'mau', 'latihan', 'menit', 'saya', 'sedang', 'ganti', 'buat', 'buatkan', 'yang', 'tidak', 'apa', 'sebaiknya', 'kali', 'seminggu', 'kurangi', 'durasi', 'menjadi', 'masih', 'pegal', 'punggung', 'dada', 'setelah', 'dipakai', 'jam', 'aku', 'gue', 'dong', 'tolong', 'bisa', 'tanpa', 'selama', 'ini', 'lagi', 'kaki', 'bahu', 'mesin', 'olahraga', 'minggu', 'jadi', 'pakai', 'menggunakan', 'dan', 'berapa', 'cedera', 'cidera', 'sakit', 'nyeri', 'lutut', 'pinggang', 'siku', 'bagaimana', 'gimana', 'cara', 'itu', 'sudah', 'udah', 'belum', 'sembuh', 'kenapa', 'kapan', 'bikin', 'punya', 'gerakan', 'jelaskan', 'untuk', 'keseleo', 'terkilir', 'istirahat', 'beban', 'boleh', 'operasi', 'apakah', 'kamu', 'suka', 'warna', 'berapa', 'kapan', 'jelaskan', 'mau', 'makan', 'minum', 'setiap', 'tiap', 'otot', 'saja', 'atau', 'lebih', 'cukup', 'sebelum', 'sesudah', 'hamil', 'demam', 'pilek', 'gerakannya', 'menurunkan', 'mengecilkan', 'latih', 'dari', 'dengan', 'terbaik', 'peregangan', 'suplemen', 'halo', 'hapus', 'bandingkan', 'jadwal', 'berat', 'badan'];

const EN_WORDS = ['the', 'what', 'how', 'why', 'which', 'when', 'should', 'make', 'create', 'my', 'me', 'is', 'are', 'i', 'can', 'do', 'with', 'for', 'today', 'and', 'this', 'replace', 'give', 'want', 'without', 'minute', 'minutes', 'does', 'have', 'only', 'chest', 'back', 'legs', 'shoulders'];
/** The language of a message, or null when it does not show ("leg press", "RPE 8"). */
export function clearLang(text) {
  if (detectLang(text) === 'id') return 'id';
  return (text.toLowerCase().match(/[a-z]+/g) || []).some(x => EN_WORDS.includes(x)) ? 'en' : null;
}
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
  const mm = t.match(/(\d+)[\s-]*(menit|minutes?|mins?|m)\b/);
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
    if (/machine|mesin/.test(words) && !findAll(words, EQUIP_WORDS).length) negEquip.push(...MACHINES); // "no machines", but not "no cable machine"
  }
  const days = (t.match(/(\d)\s*(?:x|kali|times|days?|hari)\s*(?:a|per|in a|se|dalam)?\s*(?:week|minggu|seminggu)/) || [])[1]
    || (t.match(/(\d)[\s-]*(?:days?|hari)\s*(?:gym |workout |training )?(?:program|plan|schedule|split|routine)/) || t.match(/(?:program|jadwal|split)[a-z ]*?(\d)\s*hari/) || [])[1];
  const has = re => re.test(t);
  // "replace it with dumbbells", "ganti pakai dumbbell saja": what to use instead, not what is taken.
  const w = t.match(/(?<![a-z])(?:with|using|use|to|pakai|pake|dengan|jadi|ke)\s+(?:a\s+|the\s+|some\s+)?([a-z\- ]+)/g) || [];
  const wantEquip = w.filter(x => !/^(to|ke) (train|do|latih)/.test(x)).flatMap(x => findAll(x.split(/\s+/).slice(1, 4).join(' '), EQUIP_WORDS).flat()).filter(e => !negEquip.includes(e));
  const swap = has(/(?<![a-z])(ganti|gantikan|replace|swap|change|tukar|switch)(?![a-z])/);
  const thing = equipMentions.length > 0 || has(/machine|mesin|\balat|equipment|station|bench|rack|\bit'?s?\b|\bini\b|exercise|gerakan/);
  let intent = 'unknown';
  if (has(/(?<![a-z])(delete|erase|wipe|discard|hapus|buang|reset)(?![a-z])/) || has(/(cancel|batalkan|batal|finish|end|selesaikan|akhiri).{0,20}(workout|session|latihan|sesi)/)) intent = 'no_delete';
  else if (has(/(compare|bandingkan|perbandingan|dibanding\w*|versus|\bvs\b)/) || has(/(better|worse|stronger|progress|naik|turun|lebih baik).*(last week|minggu lalu)/)) intent = 'compare';
  else if (!swap && !days && has(/(how much|what|which|how heavy|berapa|seberapa)(?!.*(berat badan|body ?weight|lose|turun))[^.]*(weight|heavy|beban|berat|\bkg\b|\blbs?\b)/) && has(/use|today|should|lift|this|next|\bfor\b|pakai|gunakan|angkat|sebaiknya|hari ini|untuk/) && !has(/start|mulai|increase|when|kapan|add|naik|tambah/)) intent = 'weight';
  else if (minutes && !swap && has(/(minutes?|mins?|menit|jam|hours?|hour)\s*(left|remaining|lagi|tersisa|more)|(only|just|cuma|hanya|tinggal|sisa)[a-z ]*\d/)) intent = 'time_left';
  else if (!minutes && has(/(less|not much|short on|more|running out of|out of) time|waktu(nya)? (mepet|sedikit|terbatas|habis|lebih)|buru-?buru|in a hurry/)) intent = 'time_which';
  else
if (days || has(/weekly (program|plan|schedule)|program (gym|latihan|mingguan)|jadwal (gym|latihan|mingguan)|split/)) intent = 'weekly';
  else if (has(/occupied|unavailable|not available|in use|being used|dipakai|tidak tersedia|rusak|broken/) || thing && has(/taken|busy|penuh|ga ada|nggak ada|gak ada|tidak ada|no longer/) || swap && !minutes || !minutes && has(/(this|exercise|gerakan|it'?s?|ini)[a-z ]* too (hard|difficult|easy|heavy)|(gerakan|exercise|ini)[a-z ]* (terlalu|kesusahan|susah|gampang|mudah)/)) intent = 'replace';
  else if (has(/\b(reduce|shorten|cut|kurangi|persingkat|pendekkan|jadikan|make it|ubah durasi|change duration)\b/) && minutes) intent = 'adjust_duration';
  else if (has(/sore|pegal|nyeri|capek|lelah|tired|doms|sakit|kaku/)) intent = 'soreness';
  else if (has(/what should i (train|do|work)|(which|what) (muscles?|body parts?)|otot (apa|mana)|what to train|apa yang sebaiknya|latih apa|latihan apa|harus latih|recommend|rekomendasi|just plan|plan my workout|enaknya latihan/)) intent = 'recommend';
  else if (muscles.length || cats.length || minutes || negEquip.length || has(/workout|latihan|make me|buatkan|buat|generate|olahraga/)) intent = 'generate';
  else if (has(/^(hi|hello|hey|halo|hai)\b|help|bantuan|bisa apa/)) intent = 'help';
  return { lang, intent, minutes, muscles, category: cats[0] || null, equipMentions, excludeEquip: [...new Set(negEquip)], wantEquip: intent === 'replace' ? [...new Set(wantEquip)] : [],
    reason: has(/too (hard|difficult|heavy)|terlalu (sulit|susah|berat)|kesusahan|susah/) ? 'too_hard' : has(/too easy|terlalu (mudah|gampang)|gampang/) ? 'too_easy' : has(/unavailable|not available|tidak tersedia|ga ada|nggak ada|gak ada|tidak ada|rusak|broken/) ? 'equipment' : has(/occupied|taken|busy|in use|being used|dipakai|penuh/) ? 'occupied' : 'preference',
    days: days ? +days : null, raw: text };
}

const L = {
  en: {
    help: 'I can build workouts, swap exercises, adjust duration, plan your week, work around an injury and answer basic gym questions. Try: "45 minute back and biceps", "chest press is taken, replace it", or "make a 5-day program".',
    generate: (n, m) => `Here's your ${n} (${m} min). Tap Start when you're ready, or edit anything first.`,
    recommend: (n, why) => `I'd suggest ${n} today. ${why}`,
    offer: 'That sounds like a question I have no answer for, so nothing has changed. Do you want this workout instead?',
    offerRec: (n, why) => `I'd suggest ${n}. ${why} Your current plan has not changed.`,
    noAnswer: 'I have no good answer to that, and nothing has changed. I can answer questions about sets, reps, rest, weights, soreness, food, protein, sleep, warm-ups and how to do an exercise.',
    noPlan: 'There is no workout open to change yet. Tell me what you want to train and I\'ll build one.',
    replaced: (a, b) => `Swapped ${a} for ${b}. Same muscles, different equipment.`,
    noAlt: 'I couldn\'t find a suitable alternative with your current gym equipment.',
    notInPlan: 'None of the exercises in your current workout uses that equipment, so nothing needs replacing.',
    whichEx: 'Which exercise should I replace? Mention the machine or exercise name.',
    duration: (m, e) => `Done. The workout now fits about ${m} minutes (estimated ${e} min).`,
    sore: (ms) => `Noted that your ${ms} feel sore. I've lowered their readiness, so new workouts will steer around them. Light movement and mobility can help.`,
    soreGen: (n) => ` A suitable option now: ${n}.`,
    weekly: (d, s) => `I've drafted a ${d}-day ${s} program. Review it below and confirm to save it as your weekly plan.`,
    unknown: 'I didn\'t get that, or it is something I can\'t do. I work offline with fixed rules: building a workout by time and muscles, swapping an exercise, fitting the time you have left, weights for an exercise, comparing weeks, planning your week and basic gym questions.',
    noDelete: 'I never delete, cancel or finish anything from chat, so nothing has changed. Finish or discard a workout on the workout screen, delete a past one from its summary, and reset data in Profile.',
    timeLeft: (r) => `Done. ${r} Sets you already did are unchanged.`,
    timeWhich: 'How many minutes do you have left? For example: "20 minutes left".',
    timeOver: 'That time is already used up. You can finish now, or tell me how many minutes you still have.',
    whichOf: 'Which exercise do you mean?',
    whichWeight: 'For which exercise? Tap one, or type its name.',
    weightNone: 'Which exercise do you mean? Type its name, for example "how much weight for leg press". As a rule, pick a weight that leaves 2–3 good reps.',
    weightNew: (n, w) => `${n}: you have no sets logged yet. ${w ? `A careful starting guess is ${w}. ` : ''}Pick a weight that leaves 2–3 good reps, and adjust after the first set.`,
    weightDo: (n, t, why) => `${n}: aim for ${t} today. ${why}`,
    weightBw: (n) => `${n} uses your body weight, so there is no weight to pick.`,
    compareNone: 'I need workouts in both weeks to compare, and there are not enough yet. I only use what you logged.',
    compare: (a, b) => `This week so far against all of last week:\n${a}${b}`,
    ready: (a) => `Looking ready by estimate: ${a}.`,
    noWant: (e) => `I found no suitable ${e} version of that exercise for this gym, so nothing changed.`,
    already: 'That exercise already uses it, so nothing changed.',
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
    help: 'Saya bisa membuat latihan, mengganti gerakan, mengatur durasi, menyusun program mingguan, menghindari bagian yang cedera, dan menjawab pertanyaan dasar gym. Coba: "Latihan punggung dan biceps 45 menit", "Mesin chest press sedang dipakai, ganti gerakan", atau "Buat program gym 5 kali seminggu".',
    generate: (n, m) => `Ini rencananya: ${n} (${m} menit). Tekan Mulai kalau sudah siap, atau edit dulu.`,
    recommend: (n, why) => `Saran saya hari ini: ${n}. ${why}`,
    offer: 'Sepertinya itu pertanyaan yang belum bisa saya jawab, jadi tidak ada yang berubah. Atau kamu mau latihan ini?',
    offerRec: (n, why) => `Saran saya: ${n}. ${why} Rencanamu yang sekarang tidak berubah.`,
    noAnswer: 'Saya belum punya jawaban yang tepat untuk itu, dan tidak ada yang berubah. Saya bisa menjawab soal set, repetisi, istirahat, beban, pegal, makan, protein, tidur, pemanasan, dan cara melakukan sebuah gerakan.',
    noPlan: 'Belum ada latihan yang terbuka. Sebutkan otot yang mau dilatih, nanti saya buatkan.',
    replaced: (a, b) => `${a} sudah diganti dengan ${b}. Otot yang dilatih sama, alatnya berbeda.`,
    noAlt: 'Tidak ada alternatif yang cocok dengan alat di gym kamu saat ini.',
    notInPlan: 'Tidak ada gerakan di latihan kamu saat ini yang memakai alat itu, jadi tidak perlu diganti.',
    whichEx: 'Gerakan mana yang mau diganti? Sebutkan nama mesin atau gerakannya.',
    duration: (m, e) => `Selesai. Latihan sekarang disesuaikan ke sekitar ${m} menit (estimasi ${e} menit).`,
    sore: (ms) => `Oke, ${ms} kamu masih pegal. Skor pemulihan otot itu sudah saya turunkan, jadi latihan berikutnya akan menghindarinya. Gerakan ringan dan mobilitas bisa membantu.`,
    soreGen: (n) => ` Pilihan yang cocok sekarang: ${n}.`,
    weekly: (d, s) => `Saya sudah menyusun program ${s} ${d} hari. Cek di bawah lalu konfirmasi untuk menyimpannya sebagai jadwal mingguan.`,
    unknown: 'Maaf, saya tidak paham, atau itu di luar kemampuan saya. Saya bekerja offline dengan aturan tetap: membuat latihan berdasarkan durasi dan otot, mengganti gerakan, menyesuaikan sisa waktu, beban untuk sebuah gerakan, membandingkan minggu, menyusun program mingguan, dan pertanyaan dasar gym.',
    noDelete: 'Saya tidak pernah menghapus, membatalkan, atau menyelesaikan apa pun dari chat, jadi tidak ada yang berubah. Selesaikan atau buang latihan di layar latihan, hapus latihan lama dari ringkasannya, dan reset data di Profil.',
    timeLeft: (r) => `Selesai. ${r} Set yang sudah kamu kerjakan tidak berubah.`,
    timeWhich: 'Waktumu tinggal berapa menit? Contoh: "sisa 20 menit".',
    timeOver: 'Waktu itu sudah terlewati. Kamu bisa selesai sekarang, atau sebutkan sisa menitmu.',
    whichOf: 'Gerakan mana yang kamu maksud?',
    whichWeight: 'Untuk gerakan mana? Pilih salah satu, atau ketik namanya.',
    weightNone: 'Gerakan mana yang kamu maksud? Ketik namanya, misalnya "berapa beban untuk leg press". Patokannya, pilih beban yang menyisakan 2–3 repetisi bagus.',
    weightNew: (n, w) => `${n}: belum ada set yang tercatat. ${w ? `Perkiraan awal yang aman: ${w}. ` : ''}Pilih beban yang menyisakan 2–3 repetisi bagus, lalu sesuaikan setelah set pertama.`,
    weightDo: (n, t, why) => `${n}: targetkan ${t} hari ini. ${why}`,
    weightBw: (n) => `${n} memakai berat badanmu, jadi tidak perlu memilih beban.`,
    compareNone: 'Saya perlu latihan di kedua minggu untuk membandingkan, dan datanya belum cukup. Saya hanya memakai yang kamu catat.',
    compare: (a, b) => `Minggu ini sejauh ini dibanding seluruh minggu lalu:\n${a}${b}`,
    ready: (a) => `Menurut estimasi, yang siap: ${a}.`,
    noWant: (e) => `Tidak ada versi ${e} yang cocok untuk gerakan itu di gym ini, jadi tidak ada yang berubah.`,
    already: 'Gerakan itu sudah memakainya, jadi tidak ada yang berubah.',
    estimate: 'Hanya estimasi, bukan saran medis.',
    general: 'Panduan umum, bukan saran medis.',
    exercise: (n, m) => `${n} terutama melatih ${m}. Caranya:`,
    exLimited: (l) => `Lewati dulu gerakan ini karena memakai bagian yang kamu lindungi (${l}).`,
    urgent: 'Tolong berhenti latihan. Nyeri dada, sesak napas, pingsan, mati rasa mendadak, atau jantung berdebar bisa jadi serius. Kalau sedang terjadi atau muncul lagi, segera hubungi nomor darurat setempat atau ke dokter. Saya tidak akan membuat latihan untuk kondisi ini.',
    hurt: (l) => `Semoga cepat pulih. Saya bisa membuat latihan yang menghindari ${l}.`,
    hurtWhich: 'Semoga cepat pulih. Bagian mana tepatnya? Pilih di bawah supaya latihan bisa menghindarinya.',
    hurtSaved: (l) => `Profilmu sudah melindungi ${l}, jadi semua latihan menghindarinya.`,
    hurtSee: 'Kalau parah, bengkak, mati rasa, atau tidak membaik, periksakan dulu ke dokter atau fisioterapis.',
    protect: (l) => `Latihan ini menghindari ${l}. Kalau ada yang terasa sakit, hentikan gerakan itu.`,
    askSave: 'Profilmu belum berubah. Simpan supaya semua latihan berikutnya juga begitu?',
    protectEmpty: (l) => `Tidak ada gerakan yang cocok untuk permintaan itu sambil melindungi ${l}. Coba otot lain, atau istirahat dan tanya fisioterapis gerakan apa yang aman.`,
    healed: (l) => `Syukurlah. Hapus perlindungan ${l} dari Profil? Mulai ringan dulu ya.`,
    healedNone: 'Syukurlah. Bagian itu tidak dilindungi di Profil, jadi tidak ada yang perlu diubah. Mulai ringan dulu ya.',
  },
};
export function t(lang, key, ...a) { const v = (L[lang] || L.en)[key]; return typeof v === 'function' ? v(...a) : v; }
