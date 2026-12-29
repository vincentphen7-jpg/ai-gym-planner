// During a workout the controls are spread over three pages. Opens the page that holds `sel`, by the button a person would tap.
export const openPage = async (p, sel) => { const hit = await p.evaluate(sel => {
  if (location.hash !== '#active' || document.querySelector('.modal')) return false; let l = []; try { l = [...document.querySelectorAll(sel)]; } catch { return false; }
  if (!l.length || l[0].checkVisibility()) return false; const box = l[0].closest('.p1,.p2,.stage,#resttile'); if (!box) return false;
  document.querySelector(`.panes [data-v="${box.matches('.p1') ? 1 : box.matches('.p2') ? 2 : 0}"]`).click(); return true; }, sel).catch(() => false); if (hit) await p.waitForTimeout(220); };
