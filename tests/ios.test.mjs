import assert from 'node:assert/strict';

const mem = {};
globalThis.localStorage = {
  getItem: (k) => (k in mem ? mem[k] : null),
  setItem: (k, v) => { mem[k] = String(v); },
  removeItem: (k) => { delete mem[k]; },
  key: (i) => Object.keys(mem)[i] || null,
  get length() { return Object.keys(mem).length; },
};

let passed = 0;
const ok = (name, cond) => {
  assert.ok(cond, name);
  passed++;
  console.log(`  ok - ${name}`);
};

function setCapacitor(platform) {
  if (!platform) {
    delete globalThis.Capacitor;
    if (globalThis.window) delete globalThis.window.Capacitor;
    return;
  }
  const cap = {
    getPlatform: () => platform,
    isNativePlatform: () => platform === 'ios' || platform === 'android',
    Plugins: {},
  };
  globalThis.Capacitor = cap;
  globalThis.window = globalThis.window || globalThis;
  globalThis.window.Capacitor = cap;
}

globalThis.window = globalThis;
setCapacitor(null);

const platform = await import('../js/platform.js');
ok('web : pas iOS natif', platform.isNativeIOS() === false);
ok('web : SW autorisé', platform.shouldRegisterServiceWorker() === true);
ok('web : billing web', platform.billingBackend() === 'web');
ok('web : auth popup', platform.authBackend() === 'popup');
ok('web : App Check recaptcha', platform.appCheckBackend() === 'recaptcha');
ok('web : Game Center none', (await import('../js/gamecenter.js')).gameCenterRouting() === 'none');

setCapacitor('ios');
ok('iOS : isNativeIOS', platform.isNativeIOS() === true);
ok('iOS : SW interdit', platform.shouldRegisterServiceWorker() === false);
ok('iOS : billing StoreKit', platform.billingBackend() === 'storekit');
ok('iOS : auth native', platform.authBackend() === 'native');
ok('iOS : App Check App Attest', platform.appCheckBackend() === 'appattest');
ok('iOS : Game Center routing', (await import('../js/gamecenter.js')).gameCenterRouting() === 'gamecenter');

globalThis.getDigitalGoodsService = async () => ({});
setCapacitor(null);
ok('TWA Play : billing play', platform.billingBackend() === 'play');
delete globalThis.getDigitalGoodsService;

const moderation = await import('../js/moderation.js');
ok('pseudo valide', moderation.validatePseudo('Speedy_91').ok === true);
ok('leet + accents bloqués', moderation.validatePseudo('c0nn4rd').ok === false);
ok('charset refuse espace', moderation.validatePseudo('bad name').ok === false);
ok('affichage insulte -> Joueur', moderation.displayPseudo('connard') === 'Joueur');
moderation.hidePlayer({ uid: 'u1', pseudo: 'Tricheur' });
ok('joueur masqué', moderation.isBlocked({ uid: 'u1', pseudo: 'Tricheur' }) === true);
ok('filtre retire le joueur', moderation.filterBlocked([{ uid: 'u1', pseudo: 'Tricheur' }, { uid: 'u2', pseudo: 'Ok' }]).length === 1);

const store = await import('../js/store.js');
store.load();
ok('setPseudo refuse insulte', store.setPseudo('fuck') === false);
ok('setPseudo accepte Speedy', store.setPseudo('Speedy') === true && store.get().pseudo === 'Speedy');

setCapacitor('ios');
const owned = new Set();
globalThis.__ROADTAP_STOREKIT__ = {
  register() {},
  when() { return { approved() { return this; }, receiptUpdated() { return this; } }; },
  async initialize() {},
  async update() {},
  get(id) {
    return {
      owned: owned.has(id),
      canPurchase: !owned.has(id),
      title: id,
      pricing: { currency: 'EUR', priceMicros: 2990000 },
      getOffer() {
        return {
          async order() {
            owned.add(id);
            return {};
          },
        };
      },
    };
  },
  async restorePurchases() {
    owned.add('supporter_pack');
    owned.add('pack_trails_neon');
    owned.add('pack_collector_cars');
  },
  owned(id) { return owned.has(id); },
};

mem.roadtap_save_v1 = JSON.stringify({ skins: ['default'], trail: 'none', iapSkus: [] });
store.load();
const billing = await import('../js/billing.js');
ok('backend StoreKit', billing.getBillingBackend() === 'storekit');
const st = await billing.initBilling();
ok('StoreKit dispo', st.available === true);
const buy = await billing.purchaseSku('pack_collector_cars');
ok('achat StoreKit', buy.ok === true && store.ownsIap('pack_collector_cars'));
owned.clear();
store.load();
const rest = await billing.restorePurchases();
ok('restore StoreKit ré-accorde les 3 SKU', rest.ok && rest.restored.length === 3);
ok('supporter restauré', store.ownsIap('supporter_pack') && store.ownsIap('pack_trails_neon'));

const auth = await import('../js/auth.js');
ok('auth routing iOS', auth.getAuthBackend() === 'native');
setCapacitor(null);
ok('auth routing web', auth.getAuthBackend() === 'popup');

const account = await import('../js/account.js');
mem.roadtap_save_v1 = JSON.stringify({ pseudo: 'Speedy', uid: '' });
mem.roadtap_blocked_v1 = JSON.stringify(['u:x']);
store.load();
const denied = await account.deleteAccount({ confirmText: 'NON' });
ok('suppression sans confirmation refusée', denied.ok === false && denied.reason === 'confirm');
const wiped = await account.deleteAccount({ confirmText: 'SUPPRIMER' });
ok('suppression locale OK sans compte', wiped.ok === true);
ok('localStorage roadtap vidé', !mem.roadtap_save_v1);

console.log(`OK - ios/platform/moderation/account (${passed} asserts)`);
