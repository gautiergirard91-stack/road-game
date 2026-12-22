import { seasonTrailCatalog } from './season.js';

export const WINDOWS = { perfect: 45, good: 100, passable: 160 };

export const MAX_MISSES = 3;
export const CONTINUE_BASE_COST = 100;

export const DIFFICULTIES = [
  { id: 'auto', name: 'Auto école', desc: "Niveaux 1 à 5. Tap n'importe où quand les roues touchent la ligne." },
  { id: 'permisA', name: 'Permis A', desc: 'Niveaux 6 à 10. Chaque ligne deux fois : gauche = roues avant, droite = roues arrière.' },
  { id: 'pilote', name: 'Pilote', desc: 'Niveaux 11 à 15. Permis A + voies manuelles : ◀ doubler, ▶ revenir. Rester à gauche = voiture de face.' },
];

// Une monnaie par difficulté : on gagne celle du mode joué, et chaque niveau
// se débloque (dans l'ordre) avec la monnaie de son palier -> on progresse
// niveau par niveau et on ne peut pas acheter le dernier niveau directement.
export const CURRENCIES = {
  auto: { icon: '🪙', name: 'Pièces' },
  permisA: { icon: '🎓', name: 'Badges permis' },
  pilote: { icon: '🏁', name: 'Trophées' },
};

export const THEMES = {
  autoroute: {
    id: 'autoroute', name: 'Autoroute', scenery: 'trees', night: false,
    skyTop: '#6fb9f2', skyBottom: '#d8efff', shoulder: '#3f9e4d',
    road: '#3d4250', edge: '#e8e8e8', line: '#ffffff', lineEdge: '#23262e', centerLine: '#f7d154',
  },
  ville: {
    id: 'ville', name: 'Ville', scenery: 'buildings', night: false,
    skyTop: '#ffb46b', skyBottom: '#ffe3b8', shoulder: '#8d939e',
    road: '#484d59', edge: '#f2f2f2', line: '#ffffff', lineEdge: '#23262e', centerLine: '#f7d154',
  },
  desert: {
    id: 'desert', name: 'Désert', scenery: 'cacti', night: false,
    skyTop: '#ff9e5e', skyBottom: '#ffd9a1', shoulder: '#e3c188',
    road: '#6e6353', edge: '#fff6e0', line: '#ffffff', lineEdge: '#4a4034', centerLine: '#fff6e0',
  },
  neige: {
    id: 'neige', name: 'Neige', scenery: 'pines', night: false,
    skyTop: '#9fc6e8', skyBottom: '#eef7ff', shoulder: '#f6fbff',
    road: '#8fa3bd', edge: '#ffffff', line: '#ffffff', lineEdge: '#5c7186', centerLine: '#dfe9f5',
  },
  halloween: { // v1.3.81 #20 : cosmétique saisonnier
    id: 'halloween', name: '🎃 Halloween', scenery: 'citynight', night: true,
    skyTop: '#1a0b2e', skyBottom: '#3b1f5e', shoulder: '#0d0618',
    road: '#160f24', edge: '#ff7518', line: '#ffd9a0', lineEdge: '#3b1f00', centerLine: '#ff7518',
  },
  noel: {
    id: 'noel', name: '🎄 Noël', scenery: 'pines', night: true,
    skyTop: '#0b2e4f', skyBottom: '#123a5e', shoulder: '#e8f4ff',
    road: '#2a3550', edge: '#c00', line: '#ffffff', lineEdge: '#500', centerLine: '#0a0',
  },
  ete: {
    id: 'ete', name: '🏖️ Été', scenery: 'palms', night: false,
    skyTop: '#4fc3f7', skyBottom: '#fff9c4', shoulder: '#f4d47c',
    road: '#5a6270', edge: '#fff59d', line: '#ffffff', lineEdge: '#8a7b00', centerLine: '#ff9800',
  },
  highcontrast: { // v1.3.80 : #16 — fond noir pur, lignes blanches épaisses (basse vision)
    id: 'highcontrast', name: 'Contraste élevé', scenery: 'none', night: false,
    skyTop: '#000000', skyBottom: '#000000', shoulder: '#000000',
    road: '#000000', edge: '#ffffff', line: '#ffffff', lineEdge: '#000000', centerLine: '#ffff00',
  },
  nuit: {
    id: 'nuit', name: 'Nuit', scenery: 'citynight', night: true,
    skyTop: '#070b1d', skyBottom: '#1c2b52', shoulder: '#10142a',
    road: '#151824', edge: '#3a4160', line: '#54f0ff', lineEdge: '#0a2a33', centerLine: '#2c3350',
  },
  neon: {
    id: 'neon', name: 'Néon', scenery: 'citynight', night: true,
    skyTop: '#160b2e', skyBottom: '#3b1160', shoulder: '#1a0f33',
    road: '#1c1030', edge: '#ff4fd8', line: '#ff4fd8', lineEdge: '#3a0a2e', centerLine: '#54f0ff',
  },
  sunset: {
    id: 'sunset', name: 'Coucher de soleil', scenery: 'trees', night: false,
    skyTop: '#ff7e5f', skyBottom: '#feb47b', shoulder: '#a05a78',
    road: '#4a3244', edge: '#ffd9a0', line: '#fff1d6', lineEdge: '#4a2438', centerLine: '#ffd9a0',
  },
};

export const LEVELS = [
  { id: 1, name: 'Premiers tours', theme: 'autoroute', diff: 'auto', speed: 270, lines: 10, gapMin: 460, gapMax: 700, w: { dash: 1 }, pDouble: 0, cost: 0 },
  { id: 2, name: 'Accélération', theme: 'autoroute', diff: 'auto', speed: 300, lines: 18, gapMin: 420, gapMax: 620, w: { dash: 1 }, pDouble: 0.15, cost: 80 },
  { id: 3, name: 'Double file', theme: 'autoroute', diff: 'auto', speed: 340, lines: 20, gapMin: 400, gapMax: 560, w: { dash: 0.7, band: 0.3 }, pDouble: 0.3, cost: 160 },
  { id: 4, name: 'En ville', theme: 'ville', diff: 'auto', speed: 360, lines: 34, gapMin: 390, gapMax: 560, w: { dash: 0.6, chevron: 0.4 }, pDouble: 0.2, cost: 260, crosswalk: true },
  { id: 5, name: 'Heures de pointe', theme: 'ville', diff: 'auto', speed: 380, lines: 36, gapMin: 360, gapMax: 520, w: { dash: 0.5, band: 0.25, chevron: 0.25 }, pDouble: 0.3, cost: 400, crosswalk: true, boss: true }, // v1.3.81 #12
  { id: 6, name: 'Désert', theme: 'desert', diff: 'permisA', speed: 400, lines: 38, gapMin: 350, gapMax: 500, w: { dash: 0.5, band: 0.3, chevron: 0.2 }, pDouble: 0.25, cost: 0 },
  { id: 7, name: 'Coucher de soleil', theme: 'desert', diff: 'permisA', speed: 420, lines: 40, gapMin: 330, gapMax: 480, w: { dash: 0.4, band: 0.3, chevron: 0.3 }, pDouble: 0.35, cost: 500 },
  { id: 8, name: 'Nuit', theme: 'nuit', diff: 'permisA', speed: 440, lines: 40, gapMin: 330, gapMax: 470, w: { dash: 0.4, band: 0.3, chevron: 0.3 }, pDouble: 0.3, cost: 600 },
  { id: 9, name: 'Néon', theme: 'nuit', diff: 'permisA', speed: 470, lines: 44, gapMin: 310, gapMax: 440, w: { dash: 0.35, band: 0.3, chevron: 0.35 }, pDouble: 0.35, cost: 700 },
  { id: 10, name: 'Neige', theme: 'neige', diff: 'permisA', speed: 490, lines: 44, gapMin: 320, gapMax: 450, w: { dash: 0.4, band: 0.3, chevron: 0.3 }, pDouble: 0.35, cost: 800, boss: true }, // v1.3.81 #12
  // v1.3.105 : palier Pilote adouci — 11 reste un cran au-dessus de 10, puis rampe jusqu'à 15
  { id: 11, name: 'Tempête', theme: 'neige', diff: 'pilote', speed: 500, lines: 48, gapMin: 330, gapMax: 460, w: { dash: 0.35, band: 0.3, chevron: 0.35 }, pDouble: 0.35, cost: 0 },
  { id: 12, name: 'Hyperdrive', theme: 'nuit', diff: 'pilote', speed: 535, lines: 55, gapMin: 315, gapMax: 440, w: { dash: 0.3, band: 0.35, chevron: 0.35 }, pDouble: 0.35, cost: 700 },
  { id: 13, name: 'Néon', theme: 'neon', diff: 'pilote', speed: 570, lines: 50, gapMin: 300, gapMax: 420, w: { dash: 0.3, band: 0.35, chevron: 0.35 }, pDouble: 0.35, cost: 800 },
  { id: 14, name: 'Golden hour', theme: 'sunset', diff: 'pilote', speed: 615, lines: 50, gapMin: 275, gapMax: 370, w: { dash: 0.3, band: 0.3, chevron: 0.4 }, pDouble: 0.35, cost: 900 },
  { id: 15, name: 'Enfer', theme: 'nuit', diff: 'pilote', speed: 655, lines: 55, gapMin: 260, gapMax: 350, w: { dash: 0.25, band: 0.35, chevron: 0.4 }, pDouble: 0.35, cost: 1000, boss: true }, // v1.3.81 #12
];

export const SKINS = [
  { id: 'default', name: 'Berline grise', color: '#9aa3b2', cost: 0, currency: 'auto', model: 'berline', style: 'photo' },
  // v1.3.105 : starters encore rapides ; milieu / rare / épique / légendaire plus chers
  { id: 'rouge', name: 'Berline rouge', color: '#e0393e', cost: 500, currency: 'auto', model: 'berline' },
  { id: 'bleue', name: 'Citadine bleue', color: '#2f7de1', cost: 500, currency: 'auto', model: 'citadine' },
  { id: 'verte', name: 'Berline verte', color: '#2fae5f', cost: 1400, currency: 'auto', model: 'berline' },
  { id: 'jaune', name: 'Citadine lime', color: '#a8c93a', cost: 2200, currency: 'auto', model: 'citadine' },
  { id: 'sport', name: 'Sport orange', color: '#ffb020', cost: 4000, currency: 'permisA', model: 'sport' },
  { id: 'taxi', name: 'Taxi', color: '#f7d117', cost: 5200, currency: 'permisA', model: 'citadine' },
  { id: 'suv', name: '4x4 vert', color: '#3f7d4e', cost: 14000, currency: 'permisA', model: 'suv' },
  { id: 'suvnoir', name: '4x4 noir mat', color: '#23262e', cost: 16000, currency: 'permisA', model: 'suv', shine: true },
  { id: 'or', name: 'Berline or', color: '#f5c542', cost: 9000, currency: 'pilote', model: 'berline', shine: true },
  { id: 'arc', name: 'Sport arc-en-ciel', color: '#ff5c8a', cost: 16000, currency: 'pilote', model: 'sport', rainbow: true },
  { id: 'police', name: 'Police', color: '#eef2f7', cost: 20000, currency: 'pilote', model: 'berline' },
  // v1.3.35 : récompense Survie ∞ (50 lignes) — coût 0 = jamais achetable (voir store.buySkin)
  { id: 'endless_or', name: '🏆 Survie d’or', color: '#ffd700', cost: 0, currency: 'auto', model: 'limo', style: 'holo', shine: true },
  { id: 'f1rouge', name: 'F1 rouge', color: '#d21f2b', cost: 24000, currency: 'pilote', model: 'f1' },
  { id: 'f1noire', name: 'F1 noire', color: '#15171c', cost: 30000, currency: 'pilote', model: 'f1', shine: true },
  // v1.3.12 : styles de rendu variés (du photoréaliste aux blocs)
  { id: 'blocs', name: 'Classique (blocs)', color: '#8a93a6', cost: 0, currency: 'auto', model: 'citadine', style: 'flat' },
  { id: 'pixel', name: 'Pixel 8-bit', color: '#54f0ff', cost: 8000, currency: 'auto', model: 'citadine', style: 'pixel' },
  { id: 'retro', name: 'Rétro 80s', color: '#e05c9a', cost: 12000, currency: 'auto', model: 'berline', style: 'retro' },
  { id: 'toy', name: 'Jouet plastique', color: '#ff8a3d', cost: 14000, currency: 'permisA', model: 'citadine', style: 'toy' },
  { id: 'neoncar', name: 'Néon', color: '#54f0ff', cost: 18000, currency: 'permisA', model: 'sport', style: 'neon' },
  { id: 'holo', name: 'Hologramme', color: '#9ef0ff', cost: 24000, currency: 'pilote', model: 'sport', style: 'holo' },
  // v1.3.15 : nouveaux modèles top-down
  { id: 'kart', name: 'Kart', color: '#ff6b35', cost: 9000, currency: 'auto', model: 'kart' },
  { id: 'deuxcv', name: '2CV vintage', color: '#7fb3d5', cost: 13000, currency: 'auto', model: '2cv', style: 'retro' },
  { id: 'van', name: 'Fourgon', color: '#e8e8e8', cost: 17000, currency: 'permisA', model: 'van' },
  { id: 'decab', name: 'Décapotable', color: '#d21f2b', cost: 18000, currency: 'permisA', model: 'decapotable' },
  { id: 'camion', name: 'Camion benne', color: '#f39c12', cost: 22000, currency: 'pilote', model: 'camion' },
  { id: 'monster', name: 'Monster truck', color: '#8e44ad', cost: 26000, currency: 'pilote', model: 'monster' },
  { id: 'limo', name: 'Limousine', color: '#1a1a22', cost: 30000, currency: 'pilote', model: 'limo', shine: true },
  { id: 'supercar', name: 'Supercar', color: '#00c2ff', cost: 36000, currency: 'pilote', model: 'supercar' },
];

// v1.3.107 : voitures IAP — hors SKINS pour garder les 29 voitures gagnables en pièces.
// Même modèles / hitboxes / physique que les voitures gratuites (paintCar + MODELS).
export const IAP_SKINS = [
  { id: 'supporter_gt', name: 'Supporter GT', color: '#f5c542', cost: 0, currency: 'auto', model: 'supercar', shine: true, iapSku: 'supporter_pack' },
  { id: 'proto_or', name: 'Prototype Or', color: '#e8c547', cost: 0, currency: 'auto', model: 'sport', shine: true, iapSku: 'pack_collector_cars' },
  { id: 'cyber_neon', name: 'Cyber Neon', color: '#54f0ff', cost: 0, currency: 'auto', model: 'sport', style: 'neon', iapSku: 'pack_collector_cars' },
  { id: 'rallye_91', name: 'Rallye 91', color: '#e0393e', cost: 0, currency: 'auto', model: 'citadine', style: 'retro', iapSku: 'pack_collector_cars' },
];

export const ALL_SKINS = SKINS.concat(IAP_SKINS);

export function findSkin(id) {
  return ALL_SKINS.find((s) => s.id === id) || null;
}

// Traînées cosmétiques IAP + saisons — « Aucune » par défaut, aucun effet de gameplay.
export const TRAILS = [
  { id: 'none', name: 'Aucune', sku: null, color: '' },
  { id: 'gold', name: 'Or Supporter', sku: 'supporter_pack', color: '#f5c542' },
  { id: 'neon_cyan', name: 'Néon Cyan', sku: 'pack_trails_neon', color: '#54f0ff' },
  { id: 'flame', name: 'Flamme', sku: 'pack_trails_neon', color: '#ff7b2f' },
  { id: 'plasma', name: 'Plasma Violet', sku: 'pack_trails_neon', color: '#c792ff' },
  { id: 'rainbow', name: 'Arc-en-ciel', sku: 'pack_trails_neon', color: '#ff5c8a', rainbow: true },
  ...seasonTrailCatalog(),
];

export const IAP_SKUS = [
  {
    id: 'supporter_pack',
    name: 'Pack Supporter',
    priceLabel: '2,99 €',
    priceValue: '2.99',
    currency: 'EUR',
    desc: 'Badge doré ★ Supporter, traînée Or Supporter, voiture exclusive Supporter GT et Voie Supporter du Passe de Route. 100 % cosmétique.',
    skins: ['supporter_gt'],
    trails: ['gold'],
    badge: true,
  },
  {
    id: 'pack_trails_neon',
    name: 'Pack Traînées',
    priceLabel: '1,99 €',
    priceValue: '1.99',
    currency: 'EUR',
    desc: '4 traînées derrière la voiture : Néon Cyan, Flamme, Plasma Violet, Arc-en-ciel.',
    skins: [],
    trails: ['neon_cyan', 'flame', 'plasma', 'rainbow'],
    badge: false,
  },
  {
    id: 'pack_collector_cars',
    name: 'Pack Collector',
    priceLabel: '3,99 €',
    priceValue: '3.99',
    currency: 'EUR',
    desc: '3 carrosseries exclusives : Prototype Or, Cyber Neon, Rallye 91. Mêmes hitboxes et physique.',
    skins: ['proto_or', 'cyber_neon', 'rallye_91'],
    trails: [],
    badge: false,
  },
];

export const IAP_SKU_IDS = IAP_SKUS.map((s) => s.id);

export function findIapSku(id) {
  return IAP_SKUS.find((s) => s.id === id) || null;
}

export function findTrail(id) {
  return TRAILS.find((t) => t.id === id) || TRAILS[0];
}

export const EFFECTS = [
  { id: 'trail', name: 'Traînée de particules', desc: 'La voiture laisse une traînée derrière elle.', cost: 1200, currency: 'auto' },
  { id: 'glow', name: 'Lignes lumineuses', desc: 'Les lignes brillent quand tu les réussis.', cost: 1200, currency: 'auto' },
  { id: 'shake', name: 'Secousse', desc: "L'écran vibre à chaque PARFAIT.", cost: 1800, currency: 'auto' },
  { id: 'confetti', name: 'Confettis', desc: 'Des confettis explosent à chaque PARFAIT.', cost: 3000, currency: 'auto' },
  { id: 'rain', name: '🌧 Pluie', desc: "Il pleut sur la route (effet météo).", cost: 2400, currency: 'permisA' },
  { id: 'snowfall', name: '❄ Neige qui tombe', desc: 'Des flocons tombent (effet météo).', cost: 2400, currency: 'permisA' },
  { id: 'rainbow', name: '🌈 Lignes arc-en-ciel', desc: 'Les lignes changent de couleur en continu.', cost: 4500, currency: 'permisA' },
  { id: 'vignette', name: '🎥 Vignette cinéma', desc: "Assombrit les bords de l'écran.", cost: 2700, currency: 'permisA' },
  { id: 'fire', name: '🔥 Traînée de feu', desc: 'La voiture crache des flammes quand ton combo atteint 10.', cost: 4500, currency: 'pilote' },
  { id: 'ghost', name: '👻 Voiture fantôme', desc: 'Une silhouette fantôme marque les changements de voie.', cost: 6000, currency: 'pilote' },
];

export const THEME_SHOP = [
  { id: 'neon', name: '🌃 Thème Néon', desc: 'Remplace le décor de tous les niveaux par la ville néon.', cost: 7500, currency: 'permisA' },
  { id: 'sunset', name: '🌇 Thème Coucher de soleil', desc: 'Remplace le décor de tous les niveaux.', cost: 7500, currency: 'permisA' },
  { id: 'halloween', name: '🎃 Thème Halloween', desc: 'Décor sombre et citrouilles — 100 % cosmétique.', cost: 5000, currency: 'permisA' }, // v1.3.81 #20
  { id: 'noel', name: '🎄 Thème Noël', desc: 'Neige et lumières — 100 % cosmétique.', cost: 5000, currency: 'pilote' }, // v1.3.81 #20
  { id: 'ete', name: '🏖️ Thème Été', desc: 'Soleil et plage — 100 % cosmétique.', cost: 5000, currency: 'pilote' }, // v1.3.81 #20
];

// Packs : plusieurs cosmétiques à prix réduit, payés dans une seule monnaie
export const PACKS = [
  {
    id: 'pack_debutant', name: '🎁 Pack Débutant', currency: 'auto', cost: 1500,
    desc: 'Berline rouge + lignes lumineuses + secousse (économie de 2000 🪙).',
    items: [
      { type: 'skin', id: 'rouge' },
      { type: 'effect', id: 'glow' },
      { type: 'effect', id: 'shake' },
    ],
  },
  {
    id: 'pack_sport', name: '🏎️ Pack Sport', currency: 'pilote', cost: 22000,
    desc: 'Sport orange + F1 rouge + confettis + traînée de feu, moins cher qu’à l’unité.',
    items: [
      { type: 'skin', id: 'sport' },
      { type: 'skin', id: 'f1rouge' },
      { type: 'effect', id: 'confetti' },
      { type: 'effect', id: 'fire' },
    ],
  },
];

// Packs de sons : remplacent les bruitages du jeu (100 % cosmétiques)
export const SOUND_PACKS = [
  { id: 'default', name: '🔊 Sons standard', desc: 'Les sons de base du jeu.', cost: 0, currency: 'auto' },
  { id: 'arcade', name: '🕹️ Pack Arcade 8-bit', desc: 'Bruitages rétro pour PARFAIT, ratés, pièces…', cost: 3600, currency: 'permisA' },
  { id: 'synthwave', name: '🌆 Pack Synthwave', desc: 'Sons futuristes avec montées en fréquence.', cost: 7500, currency: 'pilote' },
];

export const ENDLESS_LEVEL = {
  id: 99, name: 'Survie ∞', theme: 'autoroute', diff: 'auto', speed: 300, lines: 60,
  gapMin: 400, gapMax: 600, w: { dash: 0.7, band: 0.15, chevron: 0.15 }, pDouble: 0.2, cost: 0, endless: true,
};

// v1.3.36 : niveau SPÉCIAL de l'événement week-end — visible/jouable UNIQUEMENT samedi/dimanche
// (voir core.isWeekend). Hors LEVELS : il ne change ni le déblocage de la Survie ∞ ni les succès.
// cost 0 = gratuit, jamais "achetable" (comme la Survie).
export const WEEKEND_LEVEL = {
  id: 100, name: 'Week-end doré', theme: 'sunset', diff: 'pilote', speed: 560, lines: 40,
  gapMin: 300, gapMax: 430, w: { dash: 0.4, band: 0.3, chevron: 0.3 }, pDouble: 0.4, cost: 0, weekend: true,
};
// v1.3.81 : #13 — niveau thématique hebdomadaire (samedi/dimanche, en plus du Week-end doré)
export const WEEKLY_LEVEL = {
  id: 900, name: 'Orage hebdo', theme: 'nuit', diff: 'permisA', speed: 470, lines: 32,
  gapMin: 310, gapMax: 440, w: { dash: 0.5, band: 0.3, chevron: 0.2 }, pDouble: 0.35, cost: 0, weekly: true,
};

// v1.3.105 : niveaux de maîtrise SANS la ligne d'aide AV/AR. Hors LEVELS pour ne pas
// changer le déblocage de la Survie ∞, le succès Champion, ni les 15 niveaux campagne.
export const SPECIAL_LEVELS = [
  { id: 201, name: 'Instinct', theme: 'autoroute', diff: 'auto', speed: 320, lines: 16, gapMin: 420, gapMax: 600, w: { dash: 1 }, pDouble: 0.1, cost: 0, special: true, hideGuideLine: true, unlockAfter: 5, payoutAs: 5 },
  { id: 202, name: 'Double vue', theme: 'desert', diff: 'permisA', speed: 430, lines: 28, gapMin: 340, gapMax: 490, w: { dash: 0.5, band: 0.3, chevron: 0.2 }, pDouble: 0.25, cost: 0, special: true, hideGuideLine: true, unlockAfter: 8, prevSpecial: 201, payoutAs: 8 },
  { id: 203, name: 'Sans filet', theme: 'neige', diff: 'permisA', speed: 480, lines: 32, gapMin: 320, gapMax: 460, w: { dash: 0.4, band: 0.3, chevron: 0.3 }, pDouble: 0.3, cost: 0, special: true, hideGuideLine: true, unlockAfter: 10, prevSpecial: 202, payoutAs: 10 },
  { id: 204, name: 'À l’œil', theme: 'nuit', diff: 'pilote', speed: 530, lines: 36, gapMin: 320, gapMax: 450, w: { dash: 0.35, band: 0.3, chevron: 0.35 }, pDouble: 0.3, cost: 0, special: true, hideGuideLine: true, unlockAfter: 12, prevSpecial: 203, payoutAs: 12, tuneAs: 12 },
  { id: 205, name: 'Maîtrise', theme: 'neon', diff: 'pilote', speed: 600, lines: 40, gapMin: 290, gapMax: 400, w: { dash: 0.3, band: 0.35, chevron: 0.35 }, pDouble: 0.35, cost: 0, special: true, hideGuideLine: true, unlockAfter: 15, prevSpecial: 204, payoutAs: 15, tuneAs: 14 },
];

export const DAILY_LEVEL_ID = 800;

export function findLevelById(id) {
  const n = Number(id);
  if (n === DAILY_LEVEL_ID) {
    // Import différé évité : le niveau du jour est reconstruit par js/daily.js côté appelant.
    // Repli statique pour les modules qui n'ont que data.js (thème/mode seront écrasés au lancement).
    return {
      id: DAILY_LEVEL_ID, name: 'Course du Jour', theme: 'autoroute', diff: 'auto',
      speed: 400, lines: 32, gapMin: 340, gapMax: 500, w: { dash: 0.5, band: 0.25, chevron: 0.25 },
      pDouble: 0.25, cost: 0, daily: true, payoutAs: 8,
    };
  }
  return LEVELS.find((l) => l.id === n)
    || SPECIAL_LEVELS.find((l) => l.id === n)
    || (ENDLESS_LEVEL.id === n ? ENDLESS_LEVEL : null)
    || (WEEKEND_LEVEL.id === n ? WEEKEND_LEVEL : null)
    || (WEEKLY_LEVEL.id === n ? WEEKLY_LEVEL : null);
}

export const ACHIEVEMENTS = [
  { id: 'first_perfect', name: 'Premier PARFAIT', desc: 'Réussir un PARFAIT', reward: 25, test: (c) => c.stats.perfects >= 1 },
  { id: 'combo10', name: 'Combo x10', desc: 'Atteindre un combo de 10', reward: 50, test: (c) => c.stats.bestCombo >= 10 },
  { id: 'combo25', name: 'Combo x25', desc: 'Atteindre un combo de 25', reward: 120, test: (c) => c.stats.bestCombo >= 25 },
  { id: 'finish1', name: 'Premier niveau terminé', desc: 'Terminer le niveau 1', reward: 80, test: (c) => c.stats.completed && c.level.id === 1 },
  { id: 'finish12', name: 'Pilote confirmé', desc: 'Terminer le niveau 12', reward: 450, currency: 'pilote', test: (c) => c.stats.completed && c.level.id === 12 },
  { id: 'overtake5', name: 'Roi de la route', desc: '5 dépassements au total', reward: 90, currency: 'pilote', test: (c) => c.totals.overtakes >= 5 },
  { id: 'perfects100', name: 'Doigts de fée', desc: '100 PARFAIT au total', reward: 140, test: (c) => c.totals.perfects >= 100 },
  { id: 'survie500', name: 'Survivant', desc: '500 points en mode Survie ∞', reward: 90, test: (c) => c.level.endless && c.stats.score >= 500 },
  { id: 'permisA_win', name: 'Permis A obtenu', desc: 'Terminer un niveau en Permis A', reward: 140, currency: 'permisA', test: (c) => c.stats.completed && c.mode === 'permisA' },
  { id: 'pilote_win', name: 'Grand permis', desc: 'Terminer un niveau en Pilote', reward: 220, currency: 'pilote', test: (c) => c.stats.completed && c.mode === 'pilote' },
  { id: 'combo50', name: 'Machine', desc: 'Atteindre un combo de 50', reward: 220, test: (c) => c.stats.bestCombo >= 50 },
  { id: 'survie1000', name: 'Légende de la survie', desc: '1000 points en mode Survie ∞', reward: 220, test: (c) => c.level.endless && c.stats.score >= 1000 },
  { id: 'champion', name: 'Champion', desc: 'Terminer les 15 niveaux', reward: 900, currency: 'pilote', test: (c) => LEVELS.filter((l) => !l.endless).every((l) => (c.best[l.id] || 0) > 0) },
  { id: 'trophy_all', name: 'Collectionneur', desc: 'Médaille 🥇 (full parfait) sur tous les niveaux', reward: 1400, test: (c) => Object.keys(c.trophies || {}).length >= LEVELS.filter((l) => !l.endless).length },
  // v1.3.66 : +12 succès
  { id: 'overtake1', name: 'Premier dépassement', desc: 'Réussir un dépassement', reward: 25, currency: 'pilote', test: (c) => c.totals.overtakes >= 1 },
  { id: 'overtake25', name: 'As du volant', desc: '25 dépassements au total', reward: 180, currency: 'pilote', test: (c) => c.totals.overtakes >= 25 },
  { id: 'overtake100', name: 'Routard', desc: '100 dépassements au total', reward: 450, currency: 'pilote', test: (c) => c.totals.overtakes >= 100 },
  { id: 'perfects1000', name: 'Laser', desc: '1000 PARFAIT au total', reward: 360, test: (c) => c.totals.perfects >= 1000 },
  { id: 'combo100', name: 'Inarrêtable', desc: 'Atteindre un combo de 100', reward: 700, test: (c) => c.stats.bestCombo >= 100 },
  { id: 'star3', name: 'Étoile filante', desc: 'Une médaille 🥇 (3 étoiles) sur un niveau', reward: 140, test: (c) => Object.values(c.trophies || {}).some((v) => v >= 3) },
  { id: 'speedrun1', name: 'Speedrunner', desc: 'Avoir un temps enregistré en mode Speedrun', reward: 220, test: (c) => Object.keys(c.bestTime || {}).length >= 1 },
  { id: 'reflex40', name: "Réflexes d'acier", desc: 'Réaction moyenne ≤ 40 ms sur une partie (≥ 10 lignes)', reward: 320, test: (c) => { const r = (c.stats.reactions || []); return r.length >= 10 && r.reduce((s2, x) => s2 + x, 0) / r.length <= 40; } },
  { id: 'streak7', name: 'Semaine parfaite', desc: 'Streak de 7 jours', reward: 180, test: (c) => (c.streak || 0) >= 7 },
  { id: 'rich10k', name: 'Économe', desc: '10 000 pièces au total dans les portefeuilles', reward: 280, test: (c) => Object.values(c.wallets || {}).reduce((s2, v) => s2 + (v || 0), 0) >= 10000 },
  { id: 'friend1', name: 'Sociable', desc: 'Ajouter un ami au classement', reward: 50, test: (c) => (c.friends || []).length >= 1 },
  { id: 'weekend_win', name: 'Week-ender', desc: 'Terminer le niveau week-end 🎉', reward: 360, currency: 'pilote', test: (c) => c.stats.completed && c.level && c.level.weekend === true },
  { id: 'all_modes', name: 'Triple couronne', desc: 'Un record > 0 dans les 3 difficultés', reward: 540, test: (c) => ['auto', 'permisA', 'pilote'].every((m) => Object.keys(c.best || {}).some((k) => k.startsWith(m + ':') && c.best[k] > 0)) },
];
