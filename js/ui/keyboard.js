// Keeps the field you type in above the phone's keyboard. iPhones lay the keyboard over the page, so its height is
// measured and given to the stylesheet as --kb; most Android browsers make the page smaller by themselves.
const root = document.documentElement, field = el => el?.matches?.('input:not([type=checkbox]):not([type=radio]):not([type=file]),textarea') ? el : null;
let t = null;
export const keyboardHeight = (inner, vv) => { const h = Math.round(inner - vv.height - vv.offsetTop); return h > 120 && vv.scale < 1.1 ? h : 0; };
function measure() {
  const h = keyboardHeight(window.innerHeight, window.visualViewport);
  root.style.setProperty('--kb', h + 'px'); document.body.classList.toggle('typing', h > 0 && !!field(document.activeElement));
  show();
}
function show() {
  clearTimeout(t); t = setTimeout(() => {
    const el = field(document.activeElement); if (!el) return; const r = el.getBoundingClientRect(), vv = window.visualViewport;
    if (r.bottom <= vv.offsetTop + vv.height - 12 && r.top >= vv.offsetTop + 60) return;
    // "center" is the middle of the whole page area, which can lie behind the keyboard. A sheet is already made shorter.
    if (el.closest('.sheet')) el.scrollIntoView({ block: 'center' }); else window.scrollBy(0, (r.top + r.bottom) / 2 - (vv.offsetTop + vv.height / 2));
  }, 80);
}
export function watchKeyboard() {
  if (!window.visualViewport) return;
  window.visualViewport.addEventListener('resize', measure);
  document.addEventListener('focusin', e => { if (field(e.target)) show(); });
  document.addEventListener('focusout', () => setTimeout(() => { if (!field(document.activeElement)) document.body.classList.remove('typing'); }, 50));
}
