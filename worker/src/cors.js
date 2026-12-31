/** CORS strict : origines de production + localhost uniquement si ENV=dev. */

export const PROD_ORIGINS = Object.freeze([
  'https://roadtap.uk',
  'https://www.roadtap.uk',
  'https://localhost',
  'capacitor://localhost',
  'ionic://localhost',
]);

const LOCAL_ORIGIN_RE = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

export function isDevEnv(env) {
  return String((env && env.ENV) || '').toLowerCase() === 'dev';
}

export function isAllowedOrigin(origin, env) {
  if (!origin || typeof origin !== 'string') return false;
  if (PROD_ORIGINS.includes(origin)) return true;
  if (isDevEnv(env) && LOCAL_ORIGIN_RE.test(origin)) return true;
  return false;
}

export function corsHeaders(request, env) {
  const origin = request.headers.get('Origin') || '';
  const headers = {
    Vary: 'Origin',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
  };
  if (isAllowedOrigin(origin, env)) {
    headers['Access-Control-Allow-Origin'] = origin;
  }
  return headers;
}

export function applyCors(response, request, env) {
  const headers = new Headers(response.headers);
  const extra = corsHeaders(request, env);
  for (const [k, v] of Object.entries(extra)) headers.set(k, v);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
