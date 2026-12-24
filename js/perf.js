// v1.3.118 : helpers 120 Hz — clamp dt, DPR, pools, cache de gradients (zéro alloc / frame).

export const MAX_DT = 0.05;
export const MAX_DPR = 2;
export const POPUP_POOL = 24;
export const CONFETTI_POOL = 72;
export const DROP_POOL = 90;

export function clampDt(dt, maxDt = MAX_DT) {
  const n = Number(dt);
  if (!Number.isFinite(n) || n <= 0) return 0;
  const cap = Number.isFinite(maxDt) && maxDt > 0 ? maxDt : MAX_DT;
  return n > cap ? cap : n;
}

export function capDpr(dpr, max = MAX_DPR) {
  const n = Number(dpr);
  if (!Number.isFinite(n) || n <= 0) return 1;
  const cap = Number.isFinite(max) && max > 0 ? max : MAX_DPR;
  return n > cap ? cap : n;
}

export function makePopupSlot() {
  return { alive: false, text: '', y: 0, life: 0, color: '#fff', age: 0, bounce: false };
}

export function makeConfettiSlot() {
  return { alive: false, x: 0, y: 0, vx: 0, vy: 0, rot: 0, size: 5, color: '#ffd54a', life: 0 };
}

export function makeDropSlot() {
  return { x: 0, y: 0, s: 0, r: 0 };
}

export function fillPool(size, factory) {
  const n = Math.max(0, size | 0);
  const pool = new Array(n);
  for (let i = 0; i < n; i++) pool[i] = factory(i);
  return pool;
}

export function acquirePoolSlot(pool) {
  if (!pool || !pool.length) return null;
  for (let i = 0; i < pool.length; i++) {
    if (!pool[i].alive) return pool[i];
  }
  return null;
}

export function acquireOldestSlot(pool) {
  const free = acquirePoolSlot(pool);
  if (free) return free;
  if (!pool || !pool.length) return null;
  let best = pool[0];
  for (let i = 1; i < pool.length; i++) {
    if ((pool[i].life || 0) < (best.life || 0)) best = pool[i];
  }
  return best;
}

export function compactInPlace(arr, keep) {
  if (!arr || !arr.length) return arr;
  let w = 0;
  for (let i = 0; i < arr.length; i++) {
    if (keep(arr[i], i)) arr[w++] = arr[i];
  }
  arr.length = w;
  return arr;
}

export function createGradientCache() {
  let stamp = '';
  const store = new Map();
  return {
    sync(nextStamp) {
      const key = String(nextStamp || '');
      if (key !== stamp) {
        store.clear();
        stamp = key;
      }
      return stamp;
    },
    get(id, factory) {
      const key = String(id);
      if (store.has(key)) return store.get(key);
      const value = factory();
      store.set(key, value);
      return value;
    },
    size() {
      return store.size;
    },
    stamp() {
      return stamp;
    },
    clear() {
      store.clear();
      stamp = '';
    },
  };
}
