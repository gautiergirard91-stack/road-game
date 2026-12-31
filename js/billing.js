// v1.3.107 : Google Play Billing via Digital Goods API + Payment Request API (TWA Android).
// Achats non consommables, 100 % cosmétiques. Hors TWA : repli web sans erreur bloquante.
import { IAP_SKU_IDS, findIapSku } from './data.js';
import * as store from './store.js';
import { billingBackend } from './platform.js';

export const PLAY_BILLING_METHOD = 'https://play.google.com/billing';

const state = {
  available: false,
  ready: false,
  service: null,
  details: {},
  lastError: '',
};

const listeners = [];

function root() {
  return typeof window !== 'undefined' ? window : globalThis;
}

function notify() {
  for (const fn of listeners) {
    try { fn(getBillingState()); } catch { /* UI best-effort */ }
  }
}

export function onBillingChange(fn) {
  if (typeof fn === 'function') listeners.push(fn);
}

export function getBillingState() {
  return {
    available: state.available,
    ready: state.ready,
    details: { ...state.details },
    lastError: state.lastError,
  };
}

export function isBillingAvailable() {
  return state.available;
}

export function getSkuDetails(skuId) {
  return state.details[skuId] || null;
}

export function formatSkuPrice(skuId) {
  const live = state.details[skuId];
  if (live && live.price && live.price.currency && live.price.value != null) {
    try {
      return new Intl.NumberFormat(undefined, { style: 'currency', currency: live.price.currency }).format(Number(live.price.value));
    } catch {
      return `${live.price.value} ${live.price.currency}`;
    }
  }
  const sku = findIapSku(skuId);
  return sku ? sku.priceLabel : '';
}

async function acknowledgeIfSupported(purchaseToken) {
  const svc = state.service;
  if (!svc || !purchaseToken) return false;
  if (typeof svc.acknowledge !== 'function') return false;
  try {
    await svc.acknowledge(purchaseToken, 'onetime');
    return true;
  } catch {
    // Digital Goods plus ancien : l'accusé de réception pourra être fait côté serveur
    // (Google Play Developer API) — voir android/PLAY_BILLING_SETUP.md.
    return false;
  }
}

function applyOwnedSku(skuId) {
  if (!IAP_SKU_IDS.includes(skuId)) return false;
  return store.grantIapSku(skuId);
}

async function restoreFromService() {
  if (!state.service || typeof state.service.listPurchases !== 'function') return [];
  const purchases = await state.service.listPurchases();
  const owned = [];
  for (const p of Array.isArray(purchases) ? purchases : []) {
    const skuId = p && (p.itemId || p.sku);
    if (!skuId || !IAP_SKU_IDS.includes(skuId)) continue;
    if (p.purchaseToken) await acknowledgeIfSupported(p.purchaseToken);
    applyOwnedSku(skuId);
    owned.push(skuId);
  }
  return owned;
}

export function getBillingBackend() {
  return billingBackend();
}

export async function initBilling() {
  state.ready = false;
  state.available = false;
  state.service = null;
  state.details = {};
  state.lastError = '';
  if (billingBackend() === 'storekit') {
    try {
      const sk = await import('./billing-storekit.js');
      const res = await sk.initStoreKit();
      state.available = Boolean(res && res.available);
      state.details = (res && res.details) || {};
    } catch (e) {
      state.available = false;
      state.lastError = String((e && e.message) || e || 'storekit');
    }
    state.ready = true;
    notify();
    return getBillingState();
  }
  const w = root();
  if (!w || typeof w.getDigitalGoodsService !== 'function') {
    state.ready = true;
    notify();
    return getBillingState();
  }
  try {
    const service = await w.getDigitalGoodsService(PLAY_BILLING_METHOD);
    if (!service) throw new Error('Digital Goods indisponible');
    state.service = service;
    state.available = true;
    if (typeof service.getDetails === 'function') {
      const details = await service.getDetails(IAP_SKU_IDS.slice());
      for (const d of Array.isArray(details) ? details : []) {
        if (d && d.itemId) state.details[d.itemId] = d;
      }
    }
    await restoreFromService();
  } catch (e) {
    state.available = false;
    state.service = null;
    state.lastError = String((e && e.message) || e || 'billing');
  }
  state.ready = true;
  notify();
  return getBillingState();
}

export async function purchaseSku(skuId) {
  const sku = findIapSku(skuId);
  if (!sku) return { ok: false, reason: 'unknown' };
  if (store.ownsIap(skuId)) return { ok: true, alreadyOwned: true, skuId };
  if (billingBackend() === 'storekit') {
    const sk = await import('./billing-storekit.js');
    const res = await sk.purchaseStoreKit(skuId);
    if (res && res.ok) notify();
    return res;
  }
  if (!state.available || !state.service) {
    return { ok: false, reason: 'unavailable' };
  }
  const w = root();
  if (typeof w.PaymentRequest !== 'function') {
    return { ok: false, reason: 'unavailable' };
  }
  const live = state.details[skuId];
  const currency = (live && live.price && live.price.currency) || sku.currency;
  const value = (live && live.price && live.price.value != null) ? String(live.price.value) : sku.priceValue;
  try {
    const request = new w.PaymentRequest(
      [{ supportedMethods: PLAY_BILLING_METHOD, data: { sku: skuId } }],
      { total: { label: sku.name, amount: { currency, value } } },
    );
    const response = await request.show();
    const details = (response && response.details) || {};
    const token = details.purchaseToken || details.token || '';
    if (!token) {
      try { await response.complete('fail'); } catch { /* ignore */ }
      return { ok: false, reason: 'invalid' };
    }
    await acknowledgeIfSupported(token);
    applyOwnedSku(skuId);
    try { await response.complete('success'); } catch { /* ignore */ }
    notify();
    return { ok: true, skuId, purchaseToken: token };
  } catch (e) {
    const name = e && e.name;
    if (name === 'AbortError') return { ok: false, reason: 'cancelled' };
    return { ok: false, reason: 'error', message: String((e && e.message) || e) };
  }
}

export async function restorePurchases() {
  if (billingBackend() === 'storekit') {
    try {
      const sk = await import('./billing-storekit.js');
      const res = await sk.restoreStoreKit();
      notify();
      return res;
    } catch (e) {
      return { ok: false, restored: [], available: true, message: String((e && e.message) || e) };
    }
  }
  if (!state.available || !state.service) {
    // Hors TWA : on ré-applique seulement ce qui est déjà dans la save (cloud / local).
    const local = store.get().iapSkus || [];
    return { ok: true, restored: local.slice(), available: false };
  }
  try {
    const restored = await restoreFromService();
    notify();
    return { ok: true, restored, available: true };
  } catch (e) {
    return { ok: false, restored: [], available: true, message: String((e && e.message) || e) };
  }
}
