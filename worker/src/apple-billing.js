/**
 * Stub de vérification App Store (JWS StoreKit 2 / App Store Server API).
 * Sans secrets APPLE_* : 503. Avec secrets : décode le JWS et contrôle bundle + SKU.
 * La chaîne de certificats Apple complète pourra être branchée plus tard.
 */

export const APPLE_BUNDLE_ID = 'uk.roadtap.game';
export const ALLOWED_SKUS = Object.freeze([
  'supporter_pack',
  'pack_trails_neon',
  'pack_collector_cars',
]);

function fail(reason, status = 400) {
  return { ok: false, status, reason };
}

export function appleBillingConfigured(env) {
  return Boolean(
    env
    && env.APPLE_ISSUER_ID
    && env.APPLE_KEY_ID
    && env.APPLE_PRIVATE_KEY
    && (env.APPLE_BUNDLE_ID || APPLE_BUNDLE_ID),
  );
}

function b64urlJson(part) {
  const raw = String(part || '').replace(/-/g, '+').replace(/_/g, '/');
  const pad = raw.length % 4 === 0 ? '' : '='.repeat(4 - (raw.length % 4));
  const json = atob(raw + pad);
  return JSON.parse(json);
}

export function decodeJwsPayload(jws) {
  const parts = String(jws || '').split('.');
  if (parts.length !== 3) return null;
  try {
    const header = b64urlJson(parts[0]);
    const payload = b64urlJson(parts[1]);
    return { header, payload };
  } catch {
    return null;
  }
}

export function validateApplePayload(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return fail('INVALID_PAYLOAD');
  }
  const sku = payload.sku == null ? '' : String(payload.sku).trim();
  if (!ALLOWED_SKUS.includes(sku)) return fail('INVALID_SKU');
  const jws = payload.signedTransaction == null ? '' : String(payload.signedTransaction).trim();
  if (!jws || jws.split('.').length !== 3) return fail('INVALID_JWS');
  const bundleId = payload.bundleId == null ? APPLE_BUNDLE_ID : String(payload.bundleId).trim();
  if (bundleId !== APPLE_BUNDLE_ID) return fail('INVALID_BUNDLE');
  return { ok: true, value: { sku, signedTransaction: jws, bundleId } };
}

export async function verifyApplePurchase(env, payload) {
  const checked = validateApplePayload(payload);
  if (!checked.ok) return checked;
  if (!appleBillingConfigured(env)) {
    return fail('APPLE_UNCONFIGURED', 503);
  }
  const decoded = decodeJwsPayload(checked.value.signedTransaction);
  if (!decoded || !decoded.payload) return fail('INVALID_JWS');
  const alg = decoded.header && decoded.header.alg;
  if (alg && alg !== 'ES256') return fail('INVALID_JWS_ALG');
  const productId = decoded.payload.productId || decoded.payload.product_id || '';
  const bundleId = decoded.payload.bundleId || decoded.payload.bid || '';
  if (productId && productId !== checked.value.sku) return fail('SKU_MISMATCH');
  if (bundleId && bundleId !== APPLE_BUNDLE_ID) return fail('INVALID_BUNDLE');
  return {
    ok: true,
    status: 200,
    value: {
      valid: true,
      sku: checked.value.sku,
      bundleId: APPLE_BUNDLE_ID,
      transactionId: decoded.payload.transactionId || decoded.payload.transaction_id || null,
      environment: decoded.payload.environment || null,
      stub: true,
    },
  };
}
