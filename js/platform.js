// Détection de plateforme : le PWA web ne charge JAMAIS les plugins Capacitor.
// isNativeIOS() s'appuie uniquement sur window.Capacitor (injecté par la coque native).

function cap() {
  try {
    if (typeof window !== 'undefined' && window.Capacitor) return window.Capacitor;
    if (typeof globalThis !== 'undefined' && globalThis.Capacitor) return globalThis.Capacitor;
  } catch {
    /* ignore */
  }
  return null;
}

export function capacitorPlatform() {
  const c = cap();
  try {
    if (c && typeof c.getPlatform === 'function') return String(c.getPlatform() || 'web');
  } catch {
    /* ignore */
  }
  return 'web';
}

export function isNativeApp() {
  const c = cap();
  try {
    if (c && typeof c.isNativePlatform === 'function') return Boolean(c.isNativePlatform());
  } catch {
    /* ignore */
  }
  const p = capacitorPlatform();
  return p === 'ios' || p === 'android';
}

export function isNativeIOS() {
  return capacitorPlatform() === 'ios';
}

export function shouldRegisterServiceWorker() {
  return !isNativeApp();
}

export function billingBackend() {
  if (isNativeIOS()) return 'storekit';
  const w = typeof window !== 'undefined' ? window : globalThis;
  if (w && typeof w.getDigitalGoodsService === 'function') return 'play';
  return 'web';
}

export function authBackend() {
  return isNativeIOS() ? 'native' : 'popup';
}

export function appCheckBackend() {
  return isNativeIOS() ? 'appattest' : 'recaptcha';
}

export function gameCenterAvailable() {
  return isNativeIOS();
}
