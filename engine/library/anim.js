// Small motion helpers for props that change inside a shot. t is the shot-local time passed to userData.update(t).
export const clamp01 = (x) => Math.min(1, Math.max(0, x));
/** 0..1 from t0 over dur seconds, eased */
export const phase = (t, t0, dur = 0.6) => { const u = clamp01((t - t0) / dur); return u * u * (3 - 2 * u); };
/** like phase but overshoots a little: for things that pop or land */
export const pop = (t, t0, dur = 0.45) => { const u = clamp01((t - t0) / dur) - 1; return 1 + 2.7 * u * u * u + 1.7 * u * u; };
/** run fn(t) every frame; keeps any update the object already has */
export function onUpdate(obj, fn) {
  const before = obj.userData.update;
  obj.userData.update = (t) => { before?.(t); fn(t); };
  fn(0);
  return obj;
}
/** items appear one after another, each popping from nothing to its own scale */
export function popIn(obj, items, { t0 = 0.2, step = 0.05 } = {}) {
  const own = items.map((m) => m.scale.clone());
  return onUpdate(obj, (t) => items.forEach((m, i) => { const k = Math.max(0.001, pop(t, t0 + i * step)); m.scale.copy(own[i]).multiplyScalar(k); }));
}
