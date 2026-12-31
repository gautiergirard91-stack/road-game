// Filtre de pseudo (FR+EN), normalisation leetspeak/accents, signalement, masquage local.
// Guideline 1.2 : contenu généré par l'utilisateur.

export const PSEUDO_MIN = 2;
export const PSEUDO_MAX = 16;
export const PSEUDO_CHARSET = /^[A-Za-z0-9_\-]+$/;
export const CONTACT_MODERATION = 'contact@roadtap.uk';
export const BLOCK_KEY = 'roadtap_blocked_v1';

const LEET = {
  '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '8': 'b',
  '@': 'a', '$': 's', '!': 'i', '|': 'i', '+': 't',
};

// Liste volontairement courte et opérationnelle (insultes / slur FR+EN). Pas de sous-chaînes trop courtes.
const BLOCKED = [
  'connard', 'connasse', 'salope', 'salaud', 'encule', 'enculer', 'nique', 'ntm', 'fdp',
  'pute', 'putain', 'batard', 'bastard', 'merde', 'foutre', 'couille', 'chatte',
  'nigger', 'nigga', 'faggot', 'rape', 'rapist', 'hitler', 'nazi',
  'fuck', 'fucker', 'fucking', 'shit', 'bitch', 'asshole', 'dickhead', 'cunt',
  'whore', 'slut', 'porn', 'pedo', 'pedophile',
  'suicide', 'killmyself',
];

export function stripAccents(s) {
  return String(s || '').normalize('NFD').replace(/\p{M}/gu, '');
}

export function normalizePseudo(raw) {
  let s = stripAccents(String(raw || '')).toLowerCase();
  s = s.replace(/[^a-z0-9]/g, (ch) => LEET[ch] || '');
  let out = '';
  for (const ch of s) out += LEET[ch] || ch;
  return out.replace(/(.)\1{2,}/g, '$1$1');
}

export function isCharsetOk(pseudo) {
  const p = String(pseudo || '').trim();
  return p.length >= PSEUDO_MIN && p.length <= PSEUDO_MAX && PSEUDO_CHARSET.test(p);
}

export function containsBlockedTerm(pseudo) {
  const n = normalizePseudo(pseudo);
  if (!n) return false;
  return BLOCKED.some((w) => n.includes(w));
}

export function validatePseudo(raw) {
  const pseudo = String(raw || '').trim().slice(0, PSEUDO_MAX);
  if (!pseudo) return { ok: false, reason: 'empty', pseudo: '' };
  if (pseudo.length < PSEUDO_MIN) return { ok: false, reason: 'short', pseudo };
  if (pseudo.length > PSEUDO_MAX) return { ok: false, reason: 'long', pseudo };
  if (!PSEUDO_CHARSET.test(pseudo)) return { ok: false, reason: 'charset', pseudo };
  if (containsBlockedTerm(pseudo)) return { ok: false, reason: 'blocked', pseudo };
  return { ok: true, reason: '', pseudo };
}

export function displayPseudo(raw) {
  const v = validatePseudo(raw);
  if (v.ok) return v.pseudo;
  const trimmed = String(raw || '').trim().slice(0, PSEUDO_MAX);
  if (!trimmed) return 'Pilote';
  if (containsBlockedTerm(trimmed) || !PSEUDO_CHARSET.test(trimmed.replace(/\s/g, ''))) return 'Joueur';
  return trimmed;
}

export function pseudoErrorMessage(reason) {
  if (reason === 'empty') return 'Choisis un pseudo 🙂';
  if (reason === 'short') return 'Pseudo trop court (2 caractères min.)';
  if (reason === 'charset') return 'Pseudo : lettres, chiffres, tiret et _ uniquement (16 max.)';
  if (reason === 'blocked') return 'Ce pseudo n’est pas autorisé. Choisis-en un autre.';
  return 'Pseudo invalide';
}

function readBlocked() {
  try {
    const raw = localStorage.getItem(BLOCK_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr.map((x) => String(x)) : [];
  } catch {
    return [];
  }
}

function writeBlocked(arr) {
  try {
    localStorage.setItem(BLOCK_KEY, JSON.stringify([...new Set(arr.map(String))]));
  } catch {
    /* ignore */
  }
}

export function blockedIds() {
  return readBlocked();
}

export function blockKey(entry) {
  if (!entry) return '';
  if (entry.uid) return 'u:' + String(entry.uid);
  if (entry.pseudo) return 'p:' + String(entry.pseudo).trim().toLowerCase();
  return '';
}

export function isBlocked(entry) {
  const keys = new Set(readBlocked());
  if (!entry) return false;
  if (entry.uid && keys.has('u:' + String(entry.uid))) return true;
  if (entry.pseudo && keys.has('p:' + String(entry.pseudo).trim().toLowerCase())) return true;
  return false;
}

export function hidePlayer(entry) {
  const k = blockKey(entry);
  if (!k) return false;
  const arr = readBlocked();
  if (!arr.includes(k)) arr.push(k);
  if (entry && entry.pseudo) {
    const pk = 'p:' + String(entry.pseudo).trim().toLowerCase();
    if (!arr.includes(pk)) arr.push(pk);
  }
  writeBlocked(arr);
  return true;
}

export function unhidePlayer(entry) {
  const drop = new Set([blockKey(entry)]);
  if (entry && entry.pseudo) drop.add('p:' + String(entry.pseudo).trim().toLowerCase());
  writeBlocked(readBlocked().filter((k) => !drop.has(k)));
}

export function filterBlocked(entries) {
  return (Array.isArray(entries) ? entries : []).filter((e) => !isBlocked(e));
}

export function clearBlocked() {
  try { localStorage.removeItem(BLOCK_KEY); } catch { /* ignore */ }
}
