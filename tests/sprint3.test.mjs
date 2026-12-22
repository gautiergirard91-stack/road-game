import assert from 'node:assert/strict';
import { SKINS, IAP_SKINS, IAP_SKUS, TRAILS, ALL_SKINS, findSkin, WINDOWS } from '../js/data.js';
import { pointsFor, maxMissesFor } from '../js/core.js';
import { MODELS } from '../js/game.js';

assert.equal(SKINS.length, 29, '29 voitures gratuites inchangées');
assert.equal(IAP_SKINS.length, 4);
assert.equal(IAP_SKUS.length, 3);
assert.deepEqual(IAP_SKUS.map((s) => s.id), ['supporter_pack', 'pack_trails_neon', 'pack_collector_cars']);
assert.ok(IAP_SKINS.every((s) => s.iapSku && SKINS.every((f) => f.id !== s.id)));
assert.equal(ALL_SKINS.length, 33);
assert.equal(TRAILS[0].id, 'none');

for (const s of IAP_SKINS) {
  const m = MODELS[s.model];
  assert.ok(m, `modèle ${s.model} pour ${s.id}`);
  const twin = SKINS.find((f) => f.model === s.model);
  assert.ok(twin, `un modèle gratuit existe déjà pour ${s.id}`);
  assert.equal(MODELS[twin.model].w, m.w);
  assert.equal(MODELS[twin.model].bodyH, m.bodyH);
}

assert.deepEqual(WINDOWS, { perfect: 45, good: 100, passable: 160 });
assert.equal(pointsFor('perfect', 0), 100);
assert.equal(maxMissesFor('auto'), 3);
assert.equal(maxMissesFor('pilote'), 5);

const mem = {};
globalThis.localStorage = {
  getItem: (k) => (k in mem ? mem[k] : null),
  setItem: (k, v) => { mem[k] = String(v); },
  removeItem: (k) => { delete mem[k]; },
};

const store = await import('../js/store.js');
store.load();
assert.equal(store.get().trail, 'none');
assert.deepEqual(store.get().iapSkus, []);
assert.equal(store.buySkin('supporter_gt', 0), false);
assert.equal(store.selectTrail('gold'), false);

store.grantIapSku('supporter_pack');
assert.equal(store.isSupporter(), true);
assert.ok(store.get().skins.includes('supporter_gt'));
assert.equal(store.selectSkin('supporter_gt'), true);
assert.equal(store.selectTrail('gold'), true);
assert.equal(store.get().trail, 'gold');
assert.equal(store.selectTrail('neon_cyan'), false);

store.grantIapSku('pack_trails_neon');
assert.equal(store.selectTrail('plasma'), true);
store.grantIapSku('pack_collector_cars');
assert.ok(store.get().skins.includes('rallye_91'));
assert.equal(store.selectSkin('cyber_neon'), true);

const snap = store.snapshot();
assert.ok(snap.iapSkus.includes('supporter_pack'));
assert.equal(snap.trail, 'plasma');
assert.ok(snap.skins.includes('proto_or'));

store.load();
assert.equal(store.get().skin, 'cyber_neon');
assert.equal(store.get().trail, 'plasma');
assert.equal(store.isSupporter(), true);

const walletsBefore = { ...store.get().wallets };
const hearts = maxMissesFor('auto');
store.grantIapSku('supporter_pack');
assert.deepEqual(store.get().wallets, walletsBefore);
assert.equal(maxMissesFor('auto'), hearts);
assert.equal(pointsFor('perfect', 4), pointsFor('perfect', 4));

const billing = await import('../js/billing.js');

{
  mem['roadtap_save_v1'] = JSON.stringify({ skins: ['default'], trail: 'none', iapSkus: [] });
  store.load();
  delete globalThis.getDigitalGoodsService;
  if (typeof window !== 'undefined') delete window.getDigitalGoodsService;
  const st = await billing.initBilling();
  assert.equal(st.available, false);
  const buy = await billing.purchaseSku('supporter_pack');
  assert.equal(buy.ok, false);
  assert.equal(buy.reason, 'unavailable');
  const rest = await billing.restorePurchases();
  assert.equal(rest.ok, true);
  assert.equal(rest.available, false);
}

{
  const owned = new Set();
  const service = {
    async getDetails(ids) {
      return ids.map((itemId) => ({
        itemId,
        title: itemId,
        description: 'test',
        price: { currency: 'EUR', value: itemId === 'supporter_pack' ? '2.99' : '1.99' },
      }));
    },
    async listPurchases() {
      return [...owned].map((itemId) => ({ itemId, purchaseToken: 'tok-' + itemId }));
    },
    async acknowledge() { return true; },
  };
  globalThis.getDigitalGoodsService = async (method) => {
    assert.equal(method, 'https://play.google.com/billing');
    return service;
  };
  globalThis.PaymentRequest = class {
    constructor(methods) {
      this.sku = methods[0].data.sku;
    }
    async show() {
      owned.add(this.sku);
      return {
        details: { purchaseToken: 'tok-' + this.sku },
        complete: async () => {},
      };
    }
  };
  if (typeof globalThis.window === 'undefined') globalThis.window = globalThis;
  window.getDigitalGoodsService = globalThis.getDigitalGoodsService;
  window.PaymentRequest = globalThis.PaymentRequest;

  mem['roadtap_save_v1'] = JSON.stringify({ skins: ['default'], trail: 'none', iapSkus: [] });
  store.load();
  const st = await billing.initBilling();
  assert.equal(st.available, true);
  assert.equal(st.details.supporter_pack.price.value, '2.99');
  assert.match(billing.formatSkuPrice('supporter_pack'), /2[,.]99/);

  const buy = await billing.purchaseSku('pack_trails_neon');
  assert.equal(buy.ok, true);
  assert.equal(store.ownsIap('pack_trails_neon'), true);
  assert.equal(store.selectTrail('flame'), true);

  owned.add('pack_collector_cars');
  store.load();
  const restored = await billing.restorePurchases();
  assert.equal(restored.ok, true);
  assert.ok(restored.restored.includes('pack_collector_cars'));
  assert.ok(store.get().skins.includes('proto_or'));
}

assert.equal(findSkin('supporter_gt').iapSku, 'supporter_pack');
assert.equal(findSkin('rouge').iapSku, undefined);

console.log('OK - sprint 3 : Play Billing, cosmétiques, zéro pay-to-win');
