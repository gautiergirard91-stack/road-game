/**
 * Vérification Google Play Billing + acknowledge automatique.
 * purchases.products.get puis :acknowledge si acknowledgementState === 0.
 */

import { getGoogleAccessToken, parseServiceAccount } from './google-auth.js';

export const PLAY_PACKAGE_NAME = 'uk.roadtap.game';
export const ALLOWED_SKUS = Object.freeze([
  'supporter_pack',
  'pack_trails_neon',
  'pack_collector_cars',
]);
export const PLAY_SCOPE = 'https://www.googleapis.com/auth/androidpublisher';
export const PLAY_API_BASE = 'https://androidpublisher.googleapis.com/androidpublisher/v3';

const TOKEN_RE = /^[\w.~+/-]{8,4096}$/;

function fail(reason, status = 400, extra = {}) {
  return { ok: false, status, reason, ...extra };
}

export function playBillingConfigured(env) {
  return Boolean(parseServiceAccount(env && env.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON));
}

export function validateBillingPayload(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return fail('INVALID_PAYLOAD');
  }
  const packageName = payload.packageName == null ? '' : String(payload.packageName).trim();
  if (packageName !== PLAY_PACKAGE_NAME) return fail('INVALID_PACKAGE');

  const sku = payload.sku == null ? '' : String(payload.sku).trim();
  if (!ALLOWED_SKUS.includes(sku)) return fail('INVALID_SKU');

  const purchaseToken = payload.purchaseToken == null ? '' : String(payload.purchaseToken).trim();
  if (!purchaseToken || !TOKEN_RE.test(purchaseToken)) return fail('INVALID_TOKEN');

  return { ok: true, value: { packageName, sku, purchaseToken } };
}

function productUrl(packageName, sku, token) {
  return `${PLAY_API_BASE}/applications/${encodeURIComponent(packageName)}/purchases/products/${encodeURIComponent(sku)}/tokens/${encodeURIComponent(token)}`;
}

/**
 * @param {object} env
 * @param {object} payload
 * @param {{ fetchImpl?: typeof fetch, nowMs?: number }} [opts]
 */
export async function verifyPlayPurchase(env, payload, opts = {}) {
  const checked = validateBillingPayload(payload);
  if (!checked.ok) return checked;
  if (!playBillingConfigured(env)) {
    return fail('BILLING_UNCONFIGURED', 503);
  }

  const fetchImpl = opts.fetchImpl || fetch;
  const sa = parseServiceAccount(env.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON);
  let accessToken;
  try {
    accessToken = await getGoogleAccessToken(sa, PLAY_SCOPE, {
      fetchImpl,
      nowMs: opts.nowMs,
    });
  } catch {
    return fail('GOOGLE_OAUTH_FAILED', 502);
  }

  const { packageName, sku, purchaseToken } = checked.value;
  const getUrl = productUrl(packageName, sku, purchaseToken);
  const getRes = await fetchImpl(getUrl, {
    method: 'GET',
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  const purchase = await getRes.json().catch(() => ({}));
  if (getRes.status === 404 || getRes.status === 410) {
    return {
      ok: true,
      status: 200,
      value: {
        valid: false,
        sku,
        orderId: null,
        acknowledged: false,
        purchaseTimeMillis: null,
        reason: 'PURCHASE_NOT_FOUND',
      },
    };
  }
  if (!getRes.ok) {
    return fail('GOOGLE_API_ERROR', 502, { googleStatus: getRes.status });
  }

  const purchaseState = Number(purchase.purchaseState);
  const acknowledgementState = Number(purchase.acknowledgementState);
  const orderId = purchase.orderId ? String(purchase.orderId) : null;
  const purchaseTimeMillis = purchase.purchaseTimeMillis != null
    ? String(purchase.purchaseTimeMillis)
    : null;

  if (purchaseState !== 0) {
    return {
      ok: true,
      status: 200,
      value: {
        valid: false,
        sku,
        orderId,
        acknowledged: acknowledgementState === 1,
        purchaseTimeMillis,
        reason: 'PURCHASE_NOT_PURCHASED',
      },
    };
  }

  let acknowledged = acknowledgementState === 1;
  if (acknowledgementState === 0) {
    const ackRes = await fetchImpl(`${getUrl}:acknowledge`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({}),
    });
    if (!ackRes.ok && ackRes.status !== 400) {
      // 400 peut signifier déjà acknowledged côté Google.
      return fail('ACKNOWLEDGE_FAILED', 502, { googleStatus: ackRes.status });
    }
    acknowledged = ackRes.ok || ackRes.status === 400;
  }

  return {
    ok: true,
    status: 200,
    value: {
      valid: true,
      sku,
      orderId,
      acknowledged,
      purchaseTimeMillis,
    },
  };
}
