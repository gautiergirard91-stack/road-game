// StoreKit via CdvPurchase (capacitor-plugin-cdv-purchase v13) — iOS uniquement.
// Les 3 product IDs App Store Connect DOIVENT être identiques aux SKU Play :
// supporter_pack, pack_trails_neon, pack_collector_cars.
import { IAP_SKU_IDS, findIapSku } from './data.js';
import * as store from './store.js';
import { loadScript } from './native-bridge.js';

const APPLE = 'ios-appstore';

let storeApi = null;
let initialized = false;

function skuFromProductId(id) {
  return IAP_SKU_IDS.includes(id) ? id : '';
}

function applyOwned(skuId) {
  if (!skuId) return false;
  return store.grantIapSku(skuId);
}

function readOwnedFromStore(api) {
  const owned = [];
  for (const skuId of IAP_SKU_IDS) {
    try {
      const product = api.get(skuId, api.Platform ? api.Platform.APPLE_APPSTORE : APPLE)
        || api.get(skuId);
      if (product && (product.owned || product.canPurchase === false)) {
        applyOwned(skuId);
        owned.push(skuId);
      }
    } catch {
      /* produit absent du catalogue */
    }
  }
  return owned;
}

async function ensureStore() {
  if (storeApi) return storeApi;
  const w = typeof window !== 'undefined' ? window : globalThis;
  if (w.__ROADTAP_STOREKIT__) {
    storeApi = w.__ROADTAP_STOREKIT__;
    return storeApi;
  }
  w.CdvPurchaseCapacitor = { installed: true };
  if (!w.CdvPurchase || !w.CdvPurchase.store) {
    await loadScript('./vendor/cdv-purchase-store.js');
  }
  if (!w.CdvPurchase || !w.CdvPurchase.store) {
    throw new Error('CdvPurchase indisponible');
  }
  storeApi = w.CdvPurchase.store;
  return storeApi;
}

export async function initStoreKit() {
  const api = await ensureStore();
  const Cdv = (typeof window !== 'undefined' && window.CdvPurchase) || {};
  const ProductType = Cdv.ProductType || { NON_CONSUMABLE: 'non consumable' };
  const Platform = Cdv.Platform || { APPLE_APPSTORE: APPLE };
  api.register(IAP_SKU_IDS.map((id) => ({
    id,
    type: ProductType.NON_CONSUMABLE,
    platform: Platform.APPLE_APPSTORE,
  })));
  api.when()
    .approved((tr) => {
      const id = skuFromProductId(tr.products && tr.products[0] && tr.products[0].id);
      if (id) applyOwned(id);
      try { tr.finish(); } catch { /* déjà finalisé */ }
    })
    .receiptUpdated(() => { readOwnedFromStore(api); });
  if (!initialized) {
    await api.initialize([{ platform: Platform.APPLE_APPSTORE }]);
    initialized = true;
  }
  try { await api.update(); } catch { /* catalogue best-effort */ }
  const details = {};
  for (const skuId of IAP_SKU_IDS) {
    try {
      const product = api.get(skuId, Platform.APPLE_APPSTORE) || api.get(skuId);
      if (!product) continue;
      const price = product.pricing || {};
      details[skuId] = {
        itemId: skuId,
        title: product.title || skuId,
        description: product.description || '',
        price: {
          currency: price.currency || 'EUR',
          value: price.priceMicros != null ? String(Number(price.priceMicros) / 1e6) : (findIapSku(skuId) || {}).priceValue,
        },
      };
    } catch {
      /* ignore */
    }
  }
  readOwnedFromStore(api);
  return { available: true, details };
}

export async function purchaseStoreKit(skuId) {
  const sku = findIapSku(skuId);
  if (!sku) return { ok: false, reason: 'unknown' };
  if (store.ownsIap(skuId)) return { ok: true, alreadyOwned: true, skuId };
  const api = await ensureStore();
  const Cdv = (typeof window !== 'undefined' && window.CdvPurchase) || {};
  const Platform = Cdv.Platform || { APPLE_APPSTORE: APPLE };
  try {
    const product = api.get(skuId, Platform.APPLE_APPSTORE) || api.get(skuId);
    if (!product) return { ok: false, reason: 'unavailable' };
    const offer = typeof product.getOffer === 'function' ? product.getOffer() : null;
    const order = offer && typeof offer.order === 'function' ? offer.order() : api.order(product);
    const result = await order;
    if (result && result.isError) {
      const code = result.code;
      if (code === 6777006 || /cancel/i.test(String(result.message || ''))) {
        return { ok: false, reason: 'cancelled' };
      }
      return { ok: false, reason: 'error', message: String(result.message || 'storekit') };
    }
    applyOwned(skuId);
    return { ok: true, skuId };
  } catch (e) {
    const msg = String((e && e.message) || e);
    if (/cancel/i.test(msg)) return { ok: false, reason: 'cancelled' };
    return { ok: false, reason: 'error', message: msg };
  }
}

export async function restoreStoreKit() {
  const api = await ensureStore();
  try {
    if (typeof api.restorePurchases === 'function') await api.restorePurchases();
    else if (typeof api.restore === 'function') await api.restore();
  } catch (e) {
    return { ok: false, restored: [], available: true, message: String((e && e.message) || e) };
  }
  const restored = [];
  for (const skuId of IAP_SKU_IDS) {
    try {
      const Cdv = (typeof window !== 'undefined' && window.CdvPurchase) || {};
      const Platform = Cdv.Platform || { APPLE_APPSTORE: APPLE };
      const product = api.get(skuId, Platform.APPLE_APPSTORE) || api.get(skuId);
      const owned = product && (product.owned || (typeof api.owned === 'function' && api.owned(skuId)));
      if (owned || store.ownsIap(skuId)) {
        applyOwned(skuId);
        restored.push(skuId);
      }
    } catch {
      if (store.ownsIap(skuId)) restored.push(skuId);
    }
  }
  // Relire aussi les transactions listées par le store de test / plugin
  if (typeof api.ownedProducts === 'function') {
    for (const p of api.ownedProducts() || []) {
      const id = skuFromProductId(p && (p.id || p.productId));
      if (id && !restored.includes(id)) {
        applyOwned(id);
        restored.push(id);
      }
    }
  }
  return { ok: true, restored, available: true };
}

export function _resetStoreKitForTests() {
  storeApi = null;
  initialized = false;
}
