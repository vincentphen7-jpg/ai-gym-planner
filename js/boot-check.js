// Shown when the app's own files cannot start, for instance after an interrupted download. Saved workouts are not touched.
setTimeout(function () {
  if (window.__booted) return;
  var id = false; try { id = JSON.parse(localStorage.getItem('gymplanner.v1')).settings.lang === 'id'; } catch (e) {}
  var p = document.querySelector('.boot'); if (!p) return;
  p.innerHTML = (id ? 'Aplikasi belum bisa dibuka. Data latihanmu tetap tersimpan. Cek koneksi, lalu coba lagi.' : 'The app could not start. Your workouts are still saved. Check your connection and try again.') + '<br><br><button class="btn">' + (id ? 'Coba lagi' : 'Try again') + '</button>';
  p.querySelector('button').addEventListener('click', function () { location.reload(); });
}, 10000);
