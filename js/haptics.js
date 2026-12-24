// v1.3.115 : retours haptiques Android / mobile — motifs courts, no-op si indisponible ou désactivé.

export const HAPTIC_PATTERNS = {
  perfect: 10,
  good: 6,
  miss: [18, 24, 18],
  fever: [10, 16, 16, 16, 24, 16, 36],
  victory: [14, 36, 14, 36, 28],
  record: [12, 28, 12, 28, 18, 28, 42],
};

let enabled = true;

export function hapticSupported(nav = typeof navigator !== 'undefined' ? navigator : null) {
  return !!(nav && typeof nav.vibrate === 'function');
}

export function defaultHapticsEnabled(nav = typeof navigator !== 'undefined' ? navigator : null, win = typeof window !== 'undefined' ? window : null) {
  if (hapticSupported(nav)) return true;
  try {
    if (win && ('ontouchstart' in win || (nav && nav.maxTouchPoints > 0))) return true;
  } catch {
    /* détection tactile indisponible */
  }
  return true;
}

export function setHapticsEnabled(on) {
  enabled = on !== false;
  return enabled;
}

export function hapticsEnabled() {
  return enabled;
}

export function hapticPattern(kind) {
  return Object.prototype.hasOwnProperty.call(HAPTIC_PATTERNS, kind) ? HAPTIC_PATTERNS[kind] : null;
}

export function pulseHaptic(kind, opts = {}) {
  const on = opts.enabled !== undefined ? opts.enabled !== false : enabled;
  if (!on) return false;
  const pattern = hapticPattern(kind);
  if (pattern == null) return false;
  const nav = opts.navigator !== undefined ? opts.navigator : (typeof navigator !== 'undefined' ? navigator : null);
  if (!hapticSupported(nav)) return false;
  try {
    return nav.vibrate(pattern) !== false;
  } catch {
    return false;
  }
}

export function cancelHaptic(opts = {}) {
  const nav = opts.navigator !== undefined ? opts.navigator : (typeof navigator !== 'undefined' ? navigator : null);
  if (!hapticSupported(nav)) return false;
  try {
    nav.vibrate(0);
    return true;
  } catch {
    return false;
  }
}
