// v1.3.112 : UI Passe de Route (accueil + écran 15 paliers).
import { app } from './state.js';
import { $, escapeHtml, toast } from './dom.js';
import * as store from './store.js';
import { sfx } from './audio.js';
import { pushCloud } from './cloud-sync.js';
import { refreshCoins, show } from './ui-progress.js';
import { renderShop, showShopPage, renderGarage } from './ui-shop.js';
import {
  seasonForDate,
  xpProgressInTier,
  rewardsForSeason,
  listClaimableRewards,
  findSeasonCosmetic,
  SEASON_TIERS,
} from './season.js';

function rewardLabel(reward) {
  if (!reward || reward.kind === 'none') return '—';
  return reward.label || 'Récompense';
}

export function updateSeasonBanner() {
  const card = $('#season-pass-card');
  if (!card) return;
  const season = seasonForDate();
  const st = store.getSeason();
  const prog = xpProgressInTier(st.xp);
  const nameEl = $('#season-pass-name');
  const metaEl = $('#season-pass-meta');
  const fillEl = $('#season-pass-fill');
  const tierEl = $('#season-pass-tier');
  const daysEl = $('#season-pass-days');
  const dot = $('#season-pass-dot');
  if (nameEl) nameEl.textContent = season.name;
  if (metaEl) metaEl.textContent = 'Passe de Route';
  if (tierEl) tierEl.textContent = `Palier ${prog.tier}/${SEASON_TIERS}`;
  if (daysEl) daysEl.textContent = season.daysRemaining <= 1 ? 'Dernier jour' : `${season.daysRemaining} j restants`;
  if (fillEl) fillEl.style.width = `${Math.round((prog.tier >= SEASON_TIERS ? 1 : prog.ratio) * 100)}%`;
  card.style.setProperty('--season-accent', season.accent);
  const ready = listClaimableRewards(st, store.getSeasonUnlocks(), { supporter: store.isSupporter() });
  if (dot) dot.classList.toggle('hidden', ready.length === 0);
  const rewardChip = $('#menu-season-reward');
  if (rewardChip) {
    rewardChip.classList.toggle('hidden', ready.length === 0);
    rewardChip.textContent = ready.length ? `🎁 ${ready.length}` : '🎁 Palier';
  }
  const hubBadge = $('#menu-hub-season-badge');
  if (hubBadge) hubBadge.classList.toggle('hidden', ready.length === 0);
  const titleEl = $('#menu-season-title');
  if (titleEl) {
    const titleId = app.save.seasonTitle;
    const badgeId = app.save.seasonBadge;
    const title = titleId ? (findSeasonCosmetic(titleId) || { name: titleId.replace(/^title_/, '').replace(/_/g, ' ') }) : null;
    const badge = badgeId ? (findSeasonCosmetic(badgeId) || { name: '★' }) : null;
    if (title || badge) {
      titleEl.textContent = [badge ? '★' : '', title ? title.name : ''].filter(Boolean).join(' ');
      titleEl.classList.remove('hidden');
    } else {
      titleEl.textContent = '';
      titleEl.classList.add('hidden');
    }
  }
}

function trackCell(reward, claimed, reached, locked, track, tier) {
  const empty = !reward || reward.kind === 'none';
  const state = claimed ? 'claimed' : locked ? 'locked' : reached && !empty ? 'ready' : 'wait';
  const btn = state === 'ready'
    ? `<button class="btn small season-claim" data-tier="${tier}" data-track="${track}">Réclamer</button>`
    : claimed
      ? '<span class="season-claimed">✓</span>'
      : locked
        ? '<span class="season-locked">★</span>'
        : '<span class="season-wait">·</span>';
  return `<div class="season-cell ${state}"><div class="season-reward">${escapeHtml(rewardLabel(reward))}</div>${btn}</div>`;
}

export function renderSeasonPass() {
  const season = seasonForDate();
  const st = store.getSeason();
  const prog = xpProgressInTier(st.xp);
  const pack = rewardsForSeason(season.key);
  const supporter = store.isSupporter();
  const title = $('#season-screen-title');
  const sub = $('#season-screen-sub');
  const fill = $('#season-screen-fill');
  const xpEl = $('#season-screen-xp');
  const list = $('#season-tier-list');
  const claimAll = $('#btn-season-claim-all');
  const teaser = $('#season-supporter-teaser');
  if (title) title.textContent = season.name;
  if (sub) {
    const days = season.daysRemaining <= 1 ? 'dernier jour UTC' : `${season.daysRemaining} jours restants (UTC)`;
    sub.textContent = `${days} · Palier ${prog.tier}/${SEASON_TIERS}`;
  }
  if (fill) fill.style.width = `${Math.round((prog.tier >= SEASON_TIERS ? 1 : ((prog.tier - 1) + prog.ratio) / SEASON_TIERS) * 100)}%`;
  if (xpEl) {
    xpEl.textContent = prog.tier >= SEASON_TIERS
      ? `${st.xp} XP · Passe terminé`
      : `${prog.into} / ${prog.need} XP vers le palier ${prog.tier + 1}`;
  }
  const ready = listClaimableRewards(st, store.getSeasonUnlocks(), { supporter });
  if (claimAll) {
    claimAll.classList.toggle('hidden', ready.length < 2);
    claimAll.disabled = ready.length === 0;
  }
  if (teaser) teaser.classList.toggle('hidden', supporter);
  if (!list) return;
  list.innerHTML = '';
  const head = document.createElement('div');
  head.className = 'season-tier-row season-tier-head';
  head.innerHTML = '<div>Palier</div><div>Voie Gratuite</div><div>Voie Supporter</div>';
  list.appendChild(head);
  for (let tier = 1; tier <= SEASON_TIERS; tier++) {
    const reached = prog.tier >= tier;
    const row = document.createElement('div');
    row.className = 'season-tier-row' + (reached ? ' reached' : '');
    const freeClaimed = st.claimedFree.includes(tier);
    const premClaimed = st.claimedPremium.includes(tier);
    row.innerHTML = `
      <div class="season-tier-n">${tier}</div>
      ${trackCell(pack.free[tier - 1], freeClaimed, reached, false, 'free', tier)}
      ${trackCell(pack.premium[tier - 1], premClaimed, reached, !supporter, 'premium', tier)}`;
    list.appendChild(row);
  }
  list.querySelectorAll('.season-claim').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tier = Number(btn.dataset.tier);
      const track = btn.dataset.track;
      claimOne(tier, track);
    });
  });
}

function claimOne(tier, track) {
  const res = store.claimSeasonTier(tier, track);
  if (!res.ok) {
    if (res.reason === 'locked') toast('Voie Supporter : débloque-la avec le Pack Supporter (cosmétique).');
    else if (res.reason === 'xp') toast('Palier pas encore atteint.');
    else toast('Récompense indisponible.');
    return;
  }
  if (res.already) {
    toast('Déjà réclamé.');
    renderSeasonPass();
    updateSeasonBanner();
    return;
  }
  sfx.coin();
  const label = res.granted && res.granted.label ? res.granted.label : 'Récompense';
  toast(`🎫 ${label} réclamé !`);
  refreshCoins();
  pushCloud();
  renderSeasonPass();
  updateSeasonBanner();
  renderGarage();
}

export function claimAllSeasonFromUi() {
  const res = store.claimAllSeasonTiers();
  if (!res.claimed.length) {
    toast('Aucune récompense à réclamer.');
    return;
  }
  sfx.coin();
  toast(`🎫 ${res.claimed.length} récompense${res.claimed.length > 1 ? 's' : ''} réclamée${res.claimed.length > 1 ? 's' : ''}${res.coins ? ` · +${res.coins} 🪙` : ''}`);
  refreshCoins();
  pushCloud();
  renderSeasonPass();
  updateSeasonBanner();
  renderGarage();
}

export function openSeasonPass() {
  renderSeasonPass();
  show('screen-season');
}

export function openSupporterShopFromSeason() {
  show('screen-shop');
  renderShop();
  showShopPage('support');
}

export function renderSeasonCosmeticPickers() {
  renderUnlockPicker($('#garage-season-badges'), 'badge', store.selectSeasonBadge, app.save.seasonBadge);
  renderUnlockPicker($('#garage-season-titles'), 'title', store.selectSeasonTitle, app.save.seasonTitle);
  renderUnlockPicker($('#shop-season-badges'), 'badge', store.selectSeasonBadge, app.save.seasonBadge);
  renderUnlockPicker($('#shop-season-titles'), 'title', store.selectSeasonTitle, app.save.seasonTitle);
}

function renderUnlockPicker(el, prefix, selectFn, equipped) {
  if (!el) return;
  el.innerHTML = '';
  const ids = store.getSeasonUnlocks().filter((id) => id.startsWith(prefix + '_'));
  const wrap = el.closest('.season-picker-wrap') || el.parentElement;
  if (wrap && wrap.classList.contains('season-picker-wrap')) wrap.classList.toggle('hidden', ids.length === 0);
  if (!ids.length) return;
  const none = document.createElement('button');
  none.className = 'btn small trail-chip' + (!equipped ? ' active' : '');
  none.textContent = !equipped ? '✓ Aucun' : 'Aucun';
  none.addEventListener('click', () => {
    if (selectFn('')) {
      sfx.click();
      toast(prefix === 'badge' ? 'Badge retiré' : 'Titre retiré');
      pushCloud();
      renderSeasonCosmeticPickers();
      updateSeasonBanner();
    }
  });
  el.appendChild(none);
  for (const id of ids) {
    const meta = findSeasonCosmetic(id);
    const name = meta ? meta.name : id.replace(/_/g, ' ');
    const active = equipped === id;
    const b = document.createElement('button');
    b.className = 'btn small trail-chip' + (active ? ' active' : '');
    b.textContent = active ? `✓ ${name}` : name;
    b.addEventListener('click', () => {
      if (selectFn(id)) {
        sfx.click();
        toast(`${prefix === 'badge' ? 'Badge' : 'Titre'} ${name} équipé`);
        pushCloud();
        renderSeasonCosmeticPickers();
        updateSeasonBanner();
      }
    });
    el.appendChild(b);
  }
}
