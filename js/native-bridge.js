// Accès aux plugins Capacitor via le pont natif (window.Capacitor.Plugins).
// Sur le web, ces fonctions ne sont jamais appelées : platform.isNativeIOS() est faux.

export function nativePlugin(name) {
  try {
    const cap = (typeof window !== 'undefined' && window.Capacitor)
      || (typeof globalThis !== 'undefined' && globalThis.Capacitor)
      || null;
    if (!cap) return null;
    if (cap.Plugins && cap.Plugins[name]) return cap.Plugins[name];
    if (typeof cap.registerPlugin === 'function') return cap.registerPlugin(name);
  } catch {
    /* ignore */
  }
  return null;
}

export function loadScript(src) {
  return new Promise((resolve, reject) => {
    if (typeof document === 'undefined') {
      reject(new Error('document absent'));
      return;
    }
    const existing = document.querySelector(`script[data-roadtap-src="${src}"]`);
    if (existing) {
      resolve();
      return;
    }
    const s = document.createElement('script');
    s.src = src;
    s.async = true;
    s.dataset.roadtapSrc = src;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('script ' + src));
    document.head.appendChild(s);
  });
}
