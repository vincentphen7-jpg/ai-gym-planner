// The first text in the person's own language, and a way out when the app's own files cannot start, for instance after an
// interrupted download. Saved workouts are not touched. A plain script, not a module, so it also runs when those fail.
(function () {
  var id = document.documentElement.lang === 'id', p = document.querySelector('main .boot'); if (!p) return;
  if (id) p.textContent = 'Menyiapkan pelatihmu…';
  setTimeout(function () {
    if (window.__booted) return;
    p.innerHTML = (id ? 'Aplikasi belum bisa dibuka. Data latihanmu tetap tersimpan. Cek koneksi, lalu coba lagi.' : 'The app could not start. Your workouts are still saved. Check your connection and try again.') + '<br><br><button class="btn">' + (id ? 'Coba lagi' : 'Try again') + '</button>';
    p.querySelector('button').addEventListener('click', function () { location.reload(); });
  }, 10000);
})();
