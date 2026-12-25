// Runs before the page is drawn: the saved colours and language, so the screen does not flash. A plain script, not a module.
try { const t = (localStorage.getItem('gymplanner.theme') || '').split(','); if (t[0]) { document.documentElement.dataset.theme = t[0]; document.documentElement.dataset.amoled = t[1] || ''; } } catch {}
try { document.documentElement.lang = localStorage.getItem('gymplanner.lang') || (/^(id|in)\b/i.test(navigator.languages?.[0] || navigator.language) ? 'id' : 'en'); } catch {}
