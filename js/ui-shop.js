import { app } from './state.js';
import { $, $$, on, escapeHtml, toast } from './dom.js';
import { LEVELS, THEMES, SKINS, ALL_SKINS, EFFECTS, DIFFICULTIES, CURRENCIES, WINDOWS, ACHIEVEMENTS, THEME_SHOP, ENDLESS_LEVEL, WEEKEND_LEVEL, WEEKLY_LEVEL, PACKS, SOUND_PACKS, IAP_SKUS, TRAILS, findSkin, findTrail } from './data.js';
import { isBillingAvailable, formatSkuPrice, purchaseSku, restorePurchases, getBillingState, getBillingBackend } from './billing.js';
import { Game, CAR_STYLE_LABEL, renderCarPreview, renderEffectPreview, renderThemePreview, renderPackPreview, renderSoundPreview, renderGarageRoadPreview, previewReducedMotion, liveTrailBadgeLabel, trailChipActive } from './game.js';
import * as store from './store.js';
import { sfx, setEnabled, setMusicEnabled, unlockAudio, pauseAudio, resumeAudio, applySoundPack, setMusicCombo, musicComboForJudge, musicSting, musicVictory, scheduleLineBeat, clearLineBeats, musicKick, musicLineAnchor } from './audio.js';
import { coinsForResult, accuracy, avgReaction, biasReaction, levelSeed, weekKey, tierOf, maxMissesFor, firstClearBonus, isPerfectClear, perfectClearBonus, dailyChallenge, weeklyQuests, fmtTime, zoneFromPoint, keyToAction, isNewerVersion, starsFor, endlessMilestones, isWeekend, weekendCoinMultiplier, filterFriendsByPseudo, canSubmitToLeaderboard, keyLabel, reactionBonus, scoreIsPlausible, ghostByLine } from './core.js';
import { Tutorial } from './tutorial.js';
import * as leaderboard from './leaderboard.js';
import * as cloudsave from './cloudsave.js';
import { restoreGoogleSession, setAuthToken, getAuthToken, signOutGoogle, isGoogleAuthConfigured, signInWithPopupGoogle } from './auth.js';
import { initAppCheck, installAppCheckFetch, appCheckDebug, warmAppCheck } from './appcheck.js';
import { logEvent } from './analytics.js';
import { VERSION } from './config.js';
import { capDpr } from './perf.js';
import { refreshCoins, cur, MODEL_LABEL } from './ui-progress.js';
import { renderSeasonCosmeticPickers } from './ui-season.js';
import { pushCloud } from './cloud-sync.js';

export const SHOP_CATS = ['skins', 'effects', 'themes', 'packs', 'sounds', 'support'];

let previewSkinId = null;
let previewTrailId = null;
let previewThemeId = null;
let previewEffectId = null;
let previewNote = '';
let liveCtaBound = false;

export function getPreviewSkinId() {
  return previewSkinId || app.save.skin || 'default';
}
export function getPreviewTrailId() {
  return previewTrailId || app.save.trail || 'none';
}
export function getPreviewThemeId() {
  if (previewThemeId) return previewThemeId;
  if (app.save.highContrast) return 'highcontrast';
  return app.save.themeOverride || 'autoroute';
}
export function getPreviewEffectId() {
  if (previewEffectId !== null) return previewEffectId;
  return (app.save.selectedEffects && app.save.selectedEffects[0]) || '';
}
export function getPreviewNote() {
  return previewNote;
}
export function setPreviewSkin(id) {
  previewSkinId = id || app.save.skin || 'default';
  previewNote = '';
}
export function setPreviewTrail(id) {
  previewTrailId = id || app.save.trail || 'none';
  previewNote = '';
}
export function setPreviewTheme(id) {
  previewThemeId = id || 'autoroute';
  previewNote = '';
}
export function setPreviewEffect(id) {
  previewEffectId = id || '';
  previewNote = '';
}
export function setPreviewNote(text) {
  previewNote = text || '';
}

function currentPreviewSkin() {
  return findSkin(getPreviewSkinId()) || findSkin(app.save.skin) || ALL_SKINS[0];
}
function currentPreviewTrail() {
  return findTrail(getPreviewTrailId()) || findTrail('none');
}

function skinUnlockLabel(skin) {
  if (!skin) return '';
  if (app.save.skins.includes(skin.id)) return app.save.skin === skin.id ? 'Équipée' : 'Possédée';
  if (skin.iapSku) return 'Pack cosmétique';
  if ((skin.cost || 0) <= 0 && skin.id !== 'default') return 'Survie ∞ 50 lignes';
  return `${skin.cost} ${cur(skin.currency || 'auto').icon}`;
}

function trailUnlockLabel(trail) {
  if (!trail || trail.id === 'none') return 'Aucune traînée';
  const unlocked = store.unlockedTrails().some((t) => t.id === trail.id);
  if (unlocked) return (app.save.trail || 'none') === trail.id ? 'Traînée équipée' : 'Traînée possédée';
  if (trail.sku === 'supporter_pack') return 'Pack Supporter';
  if (trail.sku) return 'Pack cosmétique';
  return 'Saison';
}

function paintLiveMeta(prefix) {
  const skin = currentPreviewSkin();
  const trail = currentPreviewTrail();
  const nameEl = $(`#${prefix}-live-name`);
  const statusEl = $(`#${prefix}-live-status`);
  const badgesEl = $(`#${prefix}-live-badges`);
  const cta = $(`#btn-${prefix}-live-cta`);
  if (nameEl) nameEl.textContent = skin ? skin.name : 'Voiture';
  const owned = skin && app.save.skins.includes(skin.id);
  const equipped = skin && app.save.skin === skin.id;
  const theme = THEMES[getPreviewThemeId()] || THEMES.autoroute;
  const fx = EFFECTS.find((e) => e.id === getPreviewEffectId());
  if (statusEl) {
    const bits = [skinUnlockLabel(skin), trailUnlockLabel(trail)];
    if (previewNote) bits.push(previewNote);
    statusEl.textContent = bits.filter(Boolean).join(' · ');
  }
  if (badgesEl) {
    const bits = [];
    if (skin && skin.iapSku === 'supporter_pack') bits.push('<span class="iap-badge">Pack Supporter</span>');
    else if (skin && skin.iapSku) bits.push('<span class="iap-badge">Pack cosmétique</span>');
    const trailBadge = liveTrailBadgeLabel(trail);
    if (trailBadge) bits.push(`<span class="iap-badge">${escapeHtml(trailBadge)}</span>`);
    if (theme) bits.push(`<span class="level-badge">${escapeHtml(theme.name)}</span>`);
    if (fx) bits.push(`<span class="level-badge">${escapeHtml(fx.name)}</span>`);
    if (!owned) bits.push('<span class="level-badge lock">Aperçu verrouillé</span>');
    badgesEl.innerHTML = bits.join('');
  }
  if (cta) {
    if (equipped) cta.textContent = '✓ Équipée';
    else if (owned) cta.textContent = 'Équiper';
    else if (skin && skin.iapSku) cta.textContent = 'Voir le pack';
    else if (skin && (skin.cost || 0) <= 0) cta.textContent = '🏆 Survie ∞';
    else if (skin) cta.textContent = `Acheter · ${skin.cost} ${cur(skin.currency || 'auto').icon}`;
  }
}

function drawLivePreview(canvas, t) {
  if (!canvas) return;
  renderGarageRoadPreview(canvas, {
    skin: currentPreviewSkin(),
    trail: currentPreviewTrail(),
    theme: getPreviewThemeId(),
    effect: getPreviewEffectId(),
    t,
    reducedMotion: previewReducedMotion(app.save),
    w: canvas.clientWidth || 320,
    h: canvas.clientHeight || 168,
  });
}

function registerLivePreview(canvasId) {
  const cv = $(canvasId);
  if (!cv) return;
  registerPreview(cv, (tt) => drawLivePreview(cv, tt));
}

function applyLiveCta() {
  const skin = currentPreviewSkin();
  if (!skin) return;
  const owned = app.save.skins.includes(skin.id);
  const equipped = app.save.skin === skin.id;
  if (equipped) return;
  if (owned) {
    if (store.selectSkin(skin.id)) {
      sfx.click();
      toast(`🚗 ${skin.name} équipée !`);
      pushCloud();
    }
  } else if (skin.iapSku) {
    showShopPage('support');
    toast('Débloque ce cosmétique dans Soutenir & Cosmétiques');
    return;
  } else if ((skin.cost || 0) <= 0 && skin.id !== 'default') {
    toast('🏆 Atteins 50 lignes en Survie ∞ pour débloquer cette voiture');
    return;
  } else if (store.buySkin(skin.id, skin.cost, skin.currency || 'auto')) {
    store.selectSkin(skin.id);
    sfx.coin();
    logEvent('purchase', { item: `skin:${skin.id}`, cost: skin.cost });
    toast(`${skin.name} achetée et équipée !`);
    pushCloud();
  } else {
    toast(`Il te manque ${skin.cost - store.getWallet(skin.currency || 'auto')} ${cur(skin.currency || 'auto').icon}`);
    return;
  }
  refreshCoins();
  if (app.currentScreen === 'screen-shop') renderShop();
  if (app.currentScreen === 'screen-garage') renderGarage();
}

function bindLiveCtas() {
  if (liveCtaBound) return;
  liveCtaBound = true;
  const g = $('#btn-garage-live-cta');
  const s = $('#btn-shop-live-cta');
  if (g) g.addEventListener('click', () => applyLiveCta());
  if (s) s.addEventListener('click', () => applyLiveCta());
}

function renderTrailPreviewRow(el) {
  if (!el) return;
  el.innerHTML = '';
  const unlocked = new Set(store.unlockedTrails().map((t) => t.id));
  for (const t of TRAILS) {
    const b = document.createElement('button');
    const previewing = trailChipActive(t.id, getPreviewTrailId());
    const owned = unlocked.has(t.id) || t.id === 'none';
    const equipped = (app.save.trail || 'none') === t.id;
    b.type = 'button';
    b.className = 'btn small trail-chip' + (previewing ? ' active previewing' : '') + (equipped ? ' equipped' : '') + (owned ? '' : ' locked');
    b.setAttribute('aria-pressed', previewing ? 'true' : 'false');
    b.textContent = `${owned ? '' : '🔒 '}${t.name}`;
    b.addEventListener('click', () => {
      setPreviewTrail(t.id);
      sfx.click();
      if (owned && store.selectTrail(t.id)) {
        toast(t.id === 'none' ? 'Traînée retirée' : `Traînée ${t.name} équipée`);
        pushCloud();
      } else if (!owned) {
        toast(t.sku ? 'Aperçu — débloque cette traînée dans Soutenir' : 'Aperçu — traînée de saison');
      }
      if (app.currentScreen === 'screen-shop') renderShop();
      else renderGarage();
    });
    el.appendChild(b);
  }
}

function repaintLiveNow() {
  const kind = app.currentScreen === 'screen-garage' ? 'garage' : 'shop';
  paintLiveMeta(kind);
  const cv = $(kind === 'shop' ? '#shop-road-preview' : '#garage-road-preview');
  if (!cv) return;
  const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() / 1000 : 0;
  drawLivePreview(cv, previewReducedMotion(app.save) ? 0 : now);
}

function refreshLiveStage(kind) {
  bindLiveCtas();
  if (!previewSkinId) previewSkinId = app.save.skin || 'default';
  if (!previewTrailId) previewTrailId = app.save.trail || 'none';
  paintLiveMeta(kind);
  registerLivePreview(kind === 'shop' ? '#shop-road-preview' : '#garage-road-preview');
  renderTrailPreviewRow($(kind === 'shop' ? '#shop-trail-preview' : '#garage-trail-preview'));
}

// v1.3.36 : aperçus ANIMÉS — registre des canvas à redessiner à chaque frame.
// La boucle rAF ne les anime que sur les écrans boutique/garage (et onglet visible) ;
// partout ailleurs on garde un rendu statique (t=0) pour ne pas brûler de CPU.
export function clearPreviews() {
  app.previewAnims = [];
}
export function registerPreview(canvas, fn) {
  if (!canvas) return;
  app.previewAnims.push({ canvas, fn });
  try {
    fn(0); // rendu statique immédiat (si l'écran est caché, l'animation ne démarre pas)
  } catch {
    /* canvas indisponible */
  }
}

export function showShopPage(cat) {
  if (!SHOP_CATS.includes(cat)) cat = 'skins';
  app.shopCat = cat;
  document.querySelectorAll('#shop-tabs .shop-tab').forEach((b) => b.classList.toggle('active', b.dataset.cat === cat));
  document.querySelectorAll('#screen-shop .shop-page').forEach((p) => p.classList.toggle('active', p.dataset.cat === cat));
  const sc = $('#screen-shop');
  if (sc) sc.scrollTop = 0;
}

export function renderShop() {
  clearPreviews(); // v1.3.36 : on repart d'un registre propre (les anciens canvas sont remplacés)
  refreshLiveStage('shop');
  const skinsEl = $('#shop-skins');
  skinsEl.innerHTML = '';
  for (const s of SKINS) {
    const owned = app.save.skins.includes(s.id);
    const selected = app.save.skin === s.id;
    const card = document.createElement('div');
    card.className = 'card shop-card' + (getPreviewSkinId() === s.id ? ' previewing' : '');
    // v1.3.50 : le libellé 'photo' est vidé (CAR_STYLE_LABEL.photo = '')
    card.innerHTML = `
      <canvas class="swatch car-preview" aria-label="Aperçu ${s.name}"></canvas>
      <div class="card-body">
        <div class="card-title">${s.name}</div>
        <div class="card-sub">${[MODEL_LABEL[s.model] || 'Berline', CAR_STYLE_LABEL[s.style || 'photo']].filter(Boolean).join(' · ')}</div>
      </div>
      <button class="btn small">${selected ? '✓ Équipée' : owned ? 'Équiper' : (s.cost > 0 ? `${s.cost} ${cur(s.currency || 'auto').icon}` : '🏆 Survie ∞ 50 lignes')}</button>`;
    card.querySelector('button').addEventListener('click', () => {
      setPreviewSkin(s.id);
      if (selected) {
        renderShop();
        return;
      }
      if (owned) {
        store.selectSkin(s.id);
        sfx.click();
      } else if ((s.cost || 0) <= 0 && s.id !== 'default') {
        toast('🏆 Atteins 50 lignes en Survie ∞ pour débloquer cette voiture');
        renderShop();
        return;
      } else if (store.buySkin(s.id, s.cost, s.currency || 'auto')) {
        store.selectSkin(s.id);
        sfx.coin();
        logEvent('purchase', { item: `skin:${s.id}`, cost: s.cost });
        toast(`${s.name} achetée et équipée !`);
        pushCloud();
      } else {
        toast(`Il te manque ${s.cost - store.getWallet(s.currency || 'auto')} ${cur(s.currency || 'auto').icon}`);
        renderShop();
        return;
      }
      refreshCoins();
      renderShop();
    });
    const cv = card.querySelector('canvas.car-preview'); // v1.3.36 : aperçu animé
    registerPreview(cv, (tt) => renderCarPreview(cv, s, tt));
    card.addEventListener('click', (ev) => {
      if (ev.target.closest('button')) return;
      setPreviewSkin(s.id);
      sfx.click();
      renderShop();
    });
    skinsEl.appendChild(card);
  }
  const thEl = $('#shop-themes');
  if (thEl) {
    thEl.innerHTML = '';
    for (const t of THEME_SHOP) {
      const owned = app.save.themes.includes(t.id);
      const active = app.save.themeOverride === t.id;
      const card = document.createElement('div');
      card.className = 'card shop-card' + (getPreviewThemeId() === t.id ? ' previewing' : '');
      card.innerHTML = `
        <canvas class="swatch th-preview" aria-label="Aperçu ${t.name}"></canvas>
        <div class="card-body">
          <div class="card-title">${t.name}</div>
          <div class="card-sub">${t.desc}</div>
        </div>
        <button class="btn small">${active ? '✓ Activé' : owned ? 'Activer' : `${t.cost} ${cur(t.currency || 'auto').icon}`}</button>`;
      card.querySelector('button').addEventListener('click', () => {
        setPreviewTheme(t.id);
        if (!owned) {
          if (store.buyTheme(t.id, t.cost, t.currency || 'auto')) {
            sfx.coin();
            logEvent('purchase', { item: `theme:${t.id}`, cost: t.cost });
            toast(`${t.name} acheté !`);
            pushCloud();
          } else {
            toast(`Aperçu ${t.name} — il te manque ${t.cost - store.getWallet(t.currency || 'auto')} ${cur(t.currency || 'auto').icon}`);
            renderShop();
            return;
          }
        } else {
          store.setThemeOverride(t.id);
          sfx.click();
        }
        refreshCoins();
        renderShop();
      });
      card.addEventListener('click', (ev) => {
        if (ev.target.closest('button')) return;
        setPreviewTheme(t.id);
        sfx.click();
        renderShop();
      });
      const cv = card.querySelector('canvas.th-preview'); // v1.3.36 : aperçu animé
      registerPreview(cv, (tt) => renderThemePreview(cv, t.id, undefined, undefined, tt));
      thEl.appendChild(card);
    }
  }
  const fxEl = $('#shop-effects');
  fxEl.innerHTML = '';
  for (const e of EFFECTS) {
    const owned = app.save.effects.includes(e.id);
    const active = app.save.selectedEffects.includes(e.id);
    const card = document.createElement('div');
    card.className = 'card shop-card' + (getPreviewEffectId() === e.id ? ' previewing' : '');
    card.innerHTML = `
      <canvas class="swatch fx-preview" aria-label="Aperçu ${e.name}"></canvas>
      <div class="card-body">
        <div class="card-title">${e.name}</div>
        <div class="card-sub">${e.desc}</div>
      </div>
      <button class="btn small">${active ? '✓ Activé' : owned ? 'Activer' : `${e.cost} ${cur(e.currency || 'auto').icon}`}</button>`;
    card.querySelector('button').addEventListener('click', () => {
      setPreviewEffect(e.id);
      if (active) {
        store.toggleEffect(e.id);
        sfx.click();
      } else if (owned) {
        store.toggleEffect(e.id);
        sfx.click();
      } else if (store.buyEffect(e.id, e.cost, e.currency || 'auto')) {
        sfx.coin();
        logEvent('purchase', { item: `effect:${e.id}`, cost: e.cost });
        toast(`${e.name} acheté ! Tape « Activer » pour l'utiliser`); // v1.3.28 : jamais activé automatiquement
        pushCloud();
      } else {
        toast(`Aperçu ${e.name} — il te manque ${e.cost - store.getWallet(e.currency || 'auto')} ${cur(e.currency || 'auto').icon}`);
        renderShop();
        return;
      }
      refreshCoins();
      renderShop();
    });
    card.addEventListener('click', (ev) => {
      if (ev.target.closest('button')) return;
      setPreviewEffect(e.id);
      sfx.click();
      renderShop();
    });
    const cv = card.querySelector('canvas.fx-preview'); // v1.3.36 : aperçu animé
    registerPreview(cv, (tt) => renderEffectPreview(cv, e, tt));
    fxEl.appendChild(card);
  }
  renderPacks();
  renderSoundPacks();
  renderSupportShop();
}

export function renderSupportShop() {
  const el = $('#shop-support');
  if (!el) return;
  el.innerHTML = '';
  const billingOn = isBillingAvailable();
  const note = $('#iap-web-note');
  if (note) {
    const backend = getBillingBackend();
    note.textContent = billingOn
      ? (backend === 'storekit'
        ? 'Paiement App Store — 100 % cosmétique, sans pub, sans avantage en jeu.'
        : 'Paiement Google Play — 100 % cosmétique, sans pub, sans avantage en jeu.')
      : 'Achats disponibles via l\'app Google Play ou l\'app iOS — toujours 100 % sans pub';
    note.classList.toggle('iap-web', !billingOn);
  }
  for (const sku of IAP_SKUS) {
    const owned = store.ownsIap(sku.id);
    const card = document.createElement('div');
    card.className = 'card shop-card iap-card' + (getPreviewNote() === sku.name ? ' previewing' : '');
    const previewSkin = sku.skins[0] ? findSkin(sku.skins[0]) : null;
    card.innerHTML = `
      <canvas class="swatch ${previewSkin ? 'car-preview' : 'fx-preview'}" aria-label="Aperçu ${escapeHtml(sku.name)}"></canvas>
      <div class="card-body">
        <div class="card-title">${escapeHtml(sku.name)}</div>
        <div class="iap-badge">100 % cosmétique • Sans pub</div>
        <div class="card-sub">${escapeHtml(sku.desc)}</div>
        <div class="iap-price">${escapeHtml(formatSkuPrice(sku.id))}${billingOn ? '' : ' <small>(indicatif)</small>'}</div>
      </div>
      <button class="btn small">${owned ? 'Débloqué ✓' : 'Acheter'}</button>`;
    const btn = card.querySelector('button');
    btn.disabled = owned;
    btn.addEventListener('click', async () => {
      if (owned) return;
      if (previewSkin) setPreviewSkin(previewSkin.id);
      const trailPick = TRAILS.find((t) => t.sku === sku.id && t.id !== 'none');
      if (trailPick) setPreviewTrail(trailPick.id);
      setPreviewNote(sku.name);
      if (!billingOn) {
        toast('Achats disponibles via l\'app Google Play ou l\'app iOS — toujours 100 % sans pub');
        renderShop();
        return;
      }
      repaintLiveNow();
      btn.disabled = true;
      const res = await purchaseSku(sku.id);
      if (res.ok) {
        sfx.coin();
        logEvent('purchase', { item: `iap:${sku.id}` });
        toast(`${sku.name} débloqué ! Merci 💛`);
        pushCloud();
        refreshCoins();
        renderShop();
        renderGarage();
      } else if (res.reason === 'cancelled') {
        toast('Achat annulé');
        btn.disabled = false;
      } else if (res.reason === 'unavailable') {
        toast('Achats disponibles via l\'app Google Play ou l\'app iOS — toujours 100 % sans pub');
        btn.disabled = false;
      } else {
        toast('Achat impossible pour le moment — réessaie plus tard');
        btn.disabled = false;
      }
    });
    const cv = card.querySelector('canvas');
    if (previewSkin) registerPreview(cv, (tt) => renderCarPreview(cv, previewSkin, tt));
    else {
      const trail = TRAILS.find((t) => t.sku === sku.id && t.id !== 'none') || TRAILS[2];
      registerPreview(cv, (tt) => renderTrailPreview(cv, trail, tt));
    }
    card.addEventListener('click', (ev) => {
      if (ev.target.closest('button')) return;
      if (previewSkin) setPreviewSkin(previewSkin.id);
      const trail = TRAILS.find((t) => t.sku === sku.id && t.id !== 'none');
      if (trail) setPreviewTrail(trail.id);
      setPreviewNote(sku.name);
      sfx.click();
      renderShop();
    });
    el.appendChild(card);
  }
  renderTrailPicker($('#shop-trails'));
  renderSeasonCosmeticPickers();
}

export function renderTrailPicker(el) {
  if (!el) return;
  el.innerHTML = '';
  const unlocked = store.unlockedTrails();
  const wrap = el.closest('.trail-picker-wrap') || el.parentElement;
  const show = unlocked.some((t) => t.id !== 'none');
  if (wrap && wrap.classList.contains('trail-picker-wrap')) wrap.classList.toggle('hidden', !show);
  if (!show) return;
  for (const t of unlocked) {
    const active = (app.save.trail || 'none') === t.id;
    const b = document.createElement('button');
    b.className = 'btn small trail-chip' + (active ? ' active' : '');
    b.textContent = active ? `✓ ${t.name}` : t.name;
    b.addEventListener('click', () => {
      if (store.selectTrail(t.id)) {
        sfx.click();
        toast(t.id === 'none' ? 'Traînée retirée' : `Traînée ${t.name} équipée`);
        pushCloud();
        renderSupportShop();
        renderGarage();
      }
    });
    el.appendChild(b);
  }
}

function renderTrailPreview(canvas, trail, t = 0) {
  const dpr = capDpr((typeof window !== 'undefined' && window.devicePixelRatio) || 1);
  const cssW = 56;
  const cssH = 64;
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  canvas.style.width = cssW + 'px';
  canvas.style.height = cssH + 'px';
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssW, cssH);
  ctx.fillStyle = '#2a3148';
  ctx.fillRect(0, 0, cssW, cssH);
  for (let i = 0; i < 8; i++) {
    const y = 10 + ((i * 7 + t * 28) % 48);
    ctx.globalAlpha = 0.7 - i * 0.07;
    ctx.fillStyle = trail && trail.rainbow ? `hsl(${Math.round((t * 180 + i * 30) % 360)},90%,60%)` : ((trail && trail.color) || '#54f0ff');
    ctx.beginPath();
    ctx.arc(cssW / 2 + Math.sin(t * 3 + i) * 4, y, 3.2 - i * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export async function restorePurchasesFromUi() {
  const res = await restorePurchases();
  if (!res.ok) {
    toast('Restauration impossible pour le moment');
    return res;
  }
  const billing = getBillingState();
  const storeName = getBillingBackend() === 'storekit' ? 'App Store' : 'Google Play';
  if (!billing.available) {
    toast(store.get().iapSkus.length
      ? `Achats déjà présents sur cet appareil. Pour restaurer depuis ${storeName}, ouvre l'app native.`
      : 'Achats disponibles via l\'app Google Play ou l\'app iOS — toujours 100 % sans pub');
  } else if (res.restored.length) {
    toast(`Achats restaurés : ${res.restored.length} pack${res.restored.length > 1 ? 's' : ''} débloqué${res.restored.length > 1 ? 's' : ''}`);
    pushCloud();
  } else {
    toast(`Aucun achat ${storeName} à restaurer`);
  }
  renderShop();
  renderGarage();
  refreshSupporterBadges();
  return res;
}

export function refreshSupporterBadges() {
  const on = store.isSupporter();
  for (const id of ['menu-supporter', 'over-supporter', 'shop-supporter']) {
    const el = document.getElementById(id);
    if (el) el.classList.toggle('hidden', !on);
  }
}

export function renderPacks() {
  const el = $('#shop-packs');
  if (!el) return;
  el.innerHTML = '';
  for (const p of PACKS) {
    const owned = app.save.packs.includes(p.id);
    const c = cur(p.currency || 'auto');
    const card = document.createElement('div');
    card.className = 'card shop-card' + (getPreviewNote() === p.name ? ' previewing' : '');
    card.innerHTML = `
      <canvas class="swatch pk-preview" aria-label="Aperçu ${p.name}"></canvas>
      <div class="card-body">
        <div class="card-title">${p.name}</div>
        <div class="card-sub">${p.desc}</div>
      </div>
      <button class="btn small">${owned ? '✓ Acheté' : `${p.cost} ${c.icon}`}</button>`;
    const stagePack = () => {
      const skinItem = (p.items || []).find((i) => i.type === 'skin');
      const fxItem = (p.items || []).find((i) => i.type === 'effect');
      if (skinItem) setPreviewSkin(skinItem.id);
      if (fxItem) setPreviewEffect(fxItem.id);
      setPreviewNote(p.name);
    };
    card.querySelector('button').addEventListener('click', () => {
      stagePack();
      if (owned) {
        renderShop();
        return;
      }
      if (store.buyPack(p)) {
        sfx.coin();
        logEvent('purchase', { item: `pack:${p.id}`, cost: p.cost, currency: p.currency || 'auto' });
        toast(`${p.name} acheté ! Contenus débloqués 🎉`);
        pushCloud();
      } else {
        toast(`Aperçu ${p.name} — il te manque ${p.cost - store.getWallet(p.currency || 'auto')} ${c.icon}`);
        renderShop();
        return;
      }
      refreshCoins();
      renderShop();
    });
    card.addEventListener('click', (ev) => {
      if (ev.target.closest('button')) return;
      stagePack();
      sfx.click();
      renderShop();
    });
    const cv = card.querySelector('canvas.pk-preview'); // v1.3.36 : aperçu animé
    registerPreview(cv, (tt) => renderPackPreview(cv, p, tt));
    el.appendChild(card);
  }
}

export function renderSoundPacks() {
  const el = $('#shop-sounds');
  if (!el) return;
  el.innerHTML = '';
  for (const sp of SOUND_PACKS) {
    const owned = app.save.soundPacks.includes(sp.id);
    const active = app.save.soundPack === sp.id;
    const c = cur(sp.currency || 'auto');
    const card = document.createElement('div');
    card.className = 'card shop-card' + (getPreviewNote() === sp.name ? ' previewing' : '');
    card.innerHTML = `
      <canvas class="swatch snd-preview" aria-label="Aperçu ${sp.name}"></canvas>
      <div class="card-body">
        <div class="card-title">${sp.name}</div>
        <div class="card-sub">${sp.desc}</div>
      </div>
      <button class="btn small">${active ? '✓ Actif' : owned ? 'Activer' : `${sp.cost} ${c.icon}`}</button>`;
    card.querySelector('button').addEventListener('click', () => {
      setPreviewNote(sp.name);
      if (active) {
        renderShop();
        return;
      }
      if (owned) {
        store.selectSoundPack(sp.id);
        applySoundPack(sp.id);
        sfx.click();
      } else if (store.buySoundPack(sp)) {
        store.selectSoundPack(sp.id);
        applySoundPack(sp.id);
        sfx.coin();
        logEvent('purchase', { item: `soundpack:${sp.id}`, cost: sp.cost, currency: sp.currency || 'auto' });
        toast(`${sp.name} acheté et activé !`);
        pushCloud();
      } else {
        toast(`Aperçu ${sp.name} — il te manque ${sp.cost - store.getWallet(sp.currency || 'auto')} ${c.icon}`);
        renderShop();
        return;
      }
      refreshCoins();
      renderShop();
    });
    card.addEventListener('click', (ev) => {
      if (ev.target.closest('button')) return;
      setPreviewNote(sp.name);
      sfx.click();
      renderShop();
    });
    const cv = card.querySelector('canvas.snd-preview'); // v1.3.36 : aperçu animé
    registerPreview(cv, (tt) => renderSoundPreview(cv, sp, tt));
    el.appendChild(card);
  }
}

// --- v1.3.36 : Garage (purement visuel) — toutes les voitures possédées, tap = équiper ---
export function renderGarage() {
  clearPreviews(); // v1.3.36 : les aperçus du garage sont animés eux aussi
  const list = $('#garage-list');
  if (!list) return;
  list.innerHTML = '';
  refreshLiveStage('garage');
  const owned = ALL_SKINS.filter((s) => app.save.skins.includes(s.id));
  const locked = ALL_SKINS.filter((s) => !app.save.skins.includes(s.id));
  if (!owned.length) {
    list.innerHTML = '<div class="card-sub">Aucune voiture… la berline grise est pourtant déjà à toi 😉</div>';
  }
  for (const s of [...owned, ...locked]) {
    const isOwned = app.save.skins.includes(s.id);
    const selected = app.save.skin === s.id;
    const card = document.createElement('div');
    card.className = 'card shop-card garage-card' + (selected ? ' selected' : '') + (getPreviewSkinId() === s.id ? ' previewing' : '') + (isOwned ? '' : ' locked');
    // v1.3.50 : le libellé 'photo' est vidé (CAR_STYLE_LABEL.photo = '')
    card.innerHTML = `
      <canvas class="swatch garage-preview" aria-label="Aperçu ${s.name}"></canvas>
      <div class="card-body">
        <div class="card-title">${selected ? '✓ ' : isOwned ? '' : '🔒 '}${escapeHtml(s.name)}</div>
        <div class="card-sub">${[MODEL_LABEL[s.model] || 'Berline', CAR_STYLE_LABEL[s.style || 'photo'], s.iapSku ? 'Cosmétique Play' : '', isOwned ? '' : skinUnlockLabel(s)].filter(Boolean).join(' · ')}</div>
      </div>
      <button class="btn small">${selected ? '✓ Équipée' : isOwned ? 'Équiper' : 'Aperçu'}</button>`;
    card.querySelector('button').addEventListener('click', () => {
      setPreviewSkin(s.id);
      if (!isOwned) {
        sfx.click();
        toast(`Aperçu : ${s.name}`);
        renderGarage();
        return;
      }
      if (selected) return;
      if (store.selectSkin(s.id)) {
        sfx.click();
        toast(`🚗 ${s.name} équipée !`);
        pushCloud();
        renderGarage();
      }
    });
    card.addEventListener('click', (ev) => {
      if (ev.target.closest('button')) return;
      setPreviewSkin(s.id);
      sfx.click();
      renderGarage();
    });
    // v1.3.36 : aperçu animé, affiché en plus grand dans le garage (72×84)
    const cv = card.querySelector('canvas.garage-preview');
    registerPreview(cv, (tt) => renderCarPreview(cv, s, tt, 72, 84));
    list.appendChild(card);
  }
  // v1.3.49 : le garage montre AUSSI les effets et thèmes achetés
  const fxEl = $('#garage-effects');
  if (fxEl) {
    fxEl.innerHTML = '';
    const ownedFx = EFFECTS.filter((e) => app.save.effects.includes(e.id));
    if (!ownedFx.length) {
      fxEl.innerHTML = '<div class="card-sub">Aucun effet acheté pour l\'instant — voir la boutique 🛒</div>';
    }
    for (const e of ownedFx) {
      const active = app.save.selectedEffects.includes(e.id);
      const card = document.createElement('div');
      card.className = 'card shop-card garage-card' + (active ? ' selected' : '');
      card.innerHTML = `
        <canvas class="swatch fx-preview" aria-label="Aperçu ${escapeHtml(e.name)}"></canvas>
        <div class="card-body">
          <div class="card-title">${active ? '✓ ' : ''}${escapeHtml(e.name)}</div>
          <div class="card-sub">${escapeHtml(e.desc)}</div>
        </div>
        <button class="btn small">${active ? '✓ Activé' : 'Activer'}</button>`;
      card.querySelector('button').addEventListener('click', () => {
        setPreviewEffect(e.id);
        store.toggleEffect(e.id);
        sfx.click();
        toast(active ? `${e.name} désactivé` : `${e.name} activé !`);
        pushCloud();
        renderGarage();
      });
      card.addEventListener('click', (ev) => {
        if (ev.target.closest('button')) return;
        setPreviewEffect(e.id);
        sfx.click();
        renderGarage();
      });
      registerPreview(card.querySelector('canvas.fx-preview'), (tt) => renderEffectPreview(card.querySelector('canvas.fx-preview'), e, tt));
      fxEl.appendChild(card);
    }
  }
  const thEl = $('#garage-themes');
  if (thEl) {
    thEl.innerHTML = '';
    const ownedTh = THEME_SHOP.filter((t) => app.save.themes.includes(t.id));
    if (!ownedTh.length) {
      thEl.innerHTML = '<div class="card-sub">Aucun thème acheté pour l\'instant — voir la boutique 🛒</div>';
    }
    for (const t of ownedTh) {
      const active = app.save.themeOverride === t.id;
      const card = document.createElement('div');
      card.className = 'card shop-card garage-card' + (active ? ' selected' : '');
      card.innerHTML = `
        <canvas class="swatch th-preview" aria-label="Aperçu ${escapeHtml(t.name)}"></canvas>
        <div class="card-body">
          <div class="card-title">${active ? '✓ ' : ''}${escapeHtml(t.name)}</div>
          <div class="card-sub">${escapeHtml(t.desc)}</div>
        </div>
        <button class="btn small">${active ? '✓ Activé' : 'Activer'}</button>`;
      card.querySelector('button').addEventListener('click', () => {
        setPreviewTheme(t.id);
        store.setThemeOverride(t.id);
        sfx.click();
        toast(active ? `Thème ${t.name} retiré (thème du niveau)` : `Thème ${t.name} activé !`);
        pushCloud();
        renderGarage();
      });
      card.addEventListener('click', (ev) => {
        if (ev.target.closest('button')) return;
        setPreviewTheme(t.id);
        sfx.click();
        renderGarage();
      });
      const cv = card.querySelector('canvas.th-preview');
      registerPreview(cv, (tt) => renderThemePreview(cv, t.id, undefined, undefined, tt));
      thEl.appendChild(card);
    }
  }
  renderTrailPicker($('#garage-trails'));
  renderSeasonCosmeticPickers();
}
