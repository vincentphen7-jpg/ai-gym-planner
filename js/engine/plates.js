// Plate loading and warm-up maths (pure). Works in whatever unit the numbers are in.
export const PLATES = { kg: [25, 20, 15, 10, 5, 2.5, 1.25], lb: [45, 35, 25, 10, 5, 2.5] };
export const BARS = { kg: [20, 15, 10, 0], lb: [45, 35, 25, 0] };

// Plates for ONE side. `loaded` is the closest total at or below the target.
export function platesFor(total, bar, plates) {
  let left = (total - bar) / 2;
  const side = [];
  if (!(left > 0)) return { side, loaded: Math.min(bar, Math.max(total, bar)), exact: Math.abs(total - bar) < 0.01 };
  // Fewest plates that get closest to the target without going over (greedy fails for sets like 15+10 vs 20).
  const unit = 0.25, goal = Math.floor(left / unit + 1e-6), sizes = [...plates].sort((a, b) => b - a).map(p => Math.round(p / unit)).filter(p => p > 0);
  const best = new Array(goal + 1).fill(null); best[0] = [];
  for (let v = 1; v <= goal; v++) for (const p of sizes) if (v >= p && best[v - p] && (!best[v] || best[v - p].length + 1 < best[v].length)) best[v] = [...best[v - p], p];
  let v = goal; while (v > 0 && !best[v]) v--;
  side.push(...(best[v] || []).map(p => p * unit).sort((a, b) => b - a));
  const loaded = bar + 2 * v * unit;
  return { side, loaded, exact: Math.abs(loaded - total) < 0.01 };
}
