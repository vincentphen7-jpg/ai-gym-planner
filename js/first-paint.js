// Runs before the page is drawn: the saved colours, so the screen does not flash. A plain script, not a module.
try { const t = (localStorage.getItem('gymplanner.theme') || '').split(','); if (t[0]) { document.documentElement.dataset.theme = t[0]; document.documentElement.dataset.amoled = t[1] || ''; } } catch {}
