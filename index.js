/**
 * dsh-deepseek-balance — host half.
 *
 * DeepSeek's Platform panel (`platform.deepseek.com/auth-api/...`) is blocked by the
 * edge WAF for this host, and the shipped account section was disabled because of it.
 * The balance itself is served by the inference origin instead:
 *
 *   GET https://api.deepseek.com/user/balance
 *   header: x-dsh-auth-token: <the stored deepseek-account-platform grant token>
 *
 * That call works for the exact grant the harness already holds, so the browser only
 * needs one owner-only JSON endpoint; the token never leaves this process.
 *
 * The browser half is the "Баланс DeepSeek" settings section (`client.js`).
 */
export const name = 'dsh-deepseek-balance'

/** Browser route prefix owned by this bundle. */
export const BASE = '/dsh-deepseek-balance'

/** Stored grant of the shipped DeepSeek account provider. */
const GRANT_KEY = 'deepseek-account-platform/default'

/** Upper bound of one upstream balance read. */
const BALANCE_TIMEOUT_MS = 10_000

/** How long a successful read answers from memory before hitting DeepSeek again. */
const DEFAULT_CACHE_TTL_MS = 20_000

export const inject = []

/**
 * @param {object} ctx Cordis context of the bundle
 * @param {object} [config] row config from the composed patch layers
 */
export function apply(ctx, config = {}) {
  const resolved = resolveOptions(config)
  ctx.inject(['webServer', 'connection', 'credentials'], (scope) => {
    const cache = new Map()
    scope.effect(() => scope.webServer.register({
      kind: 'prefix',
      path: BASE,
      handler: (req, res) => {
        handle(req, res, scope, resolved, cache).catch((error) => {
          process.stderr.write(`\n[dsh-deepseek-balance] ${error?.message ?? String(error)}\n`)
          if (!res.headersSent) sendJson(res, 500, { ok: false, status: 'error', error: 'internal' })
          else res.end()
        })
      },
    }), 'deepseek-balance: http api')
  })
}

/**
 * @param {object} config raw row config
 * @returns {{apiOrigin: string, platformOrigin: string, cacheTtlMs: number}}
 */
function resolveOptions(config) {
  const apiOrigin = originOf(config?.apiOrigin, 'https://api.deepseek.com')
  const platformOrigin = originOf(config?.platformOrigin, 'https://platform.deepseek.com')
  const ttl = Number(config?.cacheTtlMs)
  return {
    apiOrigin,
    platformOrigin,
    cacheTtlMs: Number.isFinite(ttl) && ttl >= 0 ? ttl : DEFAULT_CACHE_TTL_MS,
  }
}

/**
 * @param {unknown} value configured origin
 * @param {string} fallback default origin
 * @returns {string} normalized origin without a trailing slash
 */
function originOf(value, fallback) {
  if (typeof value !== 'string' || value === '') return fallback
  try {
    const url = new URL(value)
    if (!['http:', 'https:'].includes(url.protocol)) return fallback
    return url.origin
  } catch {
    return fallback
  }
}

/**
 * @param {import('node:http').IncomingMessage} req request
 * @param {import('node:http').ServerResponse} res response
 * @param {object} scope context carrying webServer, connection and credentials
 * @param {{apiOrigin: string, platformOrigin: string, cacheTtlMs: number}} options resolved options
 * @param {Map<string, {at: number, value: object}>} cache successful reads by origin
 */
async function handle(req, res, scope, options, cache) {
  const url = new URL(req.url ?? '/', 'http://balance.invalid')
  const pathname = url.pathname
  if (pathname !== BASE && !pathname.startsWith(`${BASE}/`)) {
    sendJson(res, 404, { ok: false, status: 'error', error: 'not-found' })
    return
  }

  const rejection = rejectionOf(scope, req)
  if (rejection !== undefined) {
    sendJson(res, rejection, { ok: false, status: 'forbidden', error: 'forbidden' })
    return
  }

  const sub = pathname.slice(BASE.length) || '/'
  if (sub === '/balance') {
    if (req.method !== 'GET') {
      res.writeHead(405, { allow: 'GET', 'content-type': 'application/json; charset=utf-8' })
      res.end(JSON.stringify({ ok: false, status: 'error', error: 'method-not-allowed' }))
      return
    }
    const force = url.searchParams.get('refresh') === '1'
    const value = await readBalance(scope, options, cache, force)
    sendJson(res, 200, value)
    return
  }

  sendJson(res, 404, {
    ok: false,
    status: 'error',
    error: 'not-found',
    hint: `API: ${BASE}/balance`,
  })
}

/**
 * Owner-only gate: an authenticated browser session may read the balance, nothing else.
 * @param {object} scope route context
 * @param {import('node:http').IncomingMessage} req request
 * @returns {401 | 403 | undefined} rejection status, or undefined when the request may pass
 */
function rejectionOf(scope, req) {
  try {
    // 0.3.0: credential verifiers live in `connection.authentication`; calling
    // connection.admit() through a proxy that has not injected that sub-service
    // throws. Ask the registry directly; 0.2.x keeps the old path.
    const authentication = typeof scope.get === 'function' ? scope.get('connection.authentication', false) : undefined
    if (authentication !== undefined && typeof authentication.authenticate === 'function') {
      const admission = authentication.authenticate({ headers: req.headers })
      const peer = admission && 'peer' in admission ? admission.peer : undefined
      if (peer?.principal?.kind !== 'owner') return 403
      return undefined
    }
    const connection = scope.connection
    const request = { headers: req.headers }
    if (typeof connection?.requestRejection === 'function') {
      const rejection = connection.requestRejection(request)
      if (rejection !== undefined) return rejection
    }
    if (typeof connection?.admit === 'function') {
      const admission = connection.admit(request)
      const peer = admission && 'peer' in admission ? admission.peer : undefined
      const principal = peer?.principal
      if (principal?.kind !== 'owner') return 403
    }
  } catch {
    return 403
  }
  return undefined
}

/**
 * Read the wallet balance for the stored account grant, cached for a few seconds.
 * @param {object} scope route context
 * @param {{apiOrigin: string, platformOrigin: string, cacheTtlMs: number}} options resolved options
 * @param {Map<string, {at: number, value: object}>} cache successful reads
 * @param {boolean} force bypass the cache
 * @returns {Promise<object>} sanitized answer for the browser half
 */
async function readBalance(scope, options, cache, force) {
  const links = {
    topUp: `${options.platformOrigin}/top_up`,
    usage: `${options.platformOrigin}/usage`,
    platform: `${options.platformOrigin}/`,
  }
  const record = await scope.credentials.readRecord(GRANT_KEY)
  const token = tokenOf(record)
  if (token === null) {
    return { ok: true, status: 'signed-out', checkedAt: new Date().toISOString(), links }
  }

  const key = `${options.apiOrigin}|${token}`
  const cached = cache.get(key)
  if (!force && cached !== undefined && Date.now() - cached.at < options.cacheTtlMs) {
    return cached.value
  }

  let response
  try {
    response = await fetch(`${options.apiOrigin}/user/balance`, {
      method: 'GET',
      headers: {
        accept: 'application/json',
        'x-dsh-auth-token': token,
        'user-agent': 'dsh-deepseek-balance',
      },
      signal: AbortSignal.timeout(BALANCE_TIMEOUT_MS),
    })
  } catch (error) {
    return {
      ok: false,
      status: 'network',
      error: error?.name === 'TimeoutError' ? 'timeout' : 'network',
      checkedAt: new Date().toISOString(),
      links,
    }
  }

  if (response.status === 401 || response.status === 403) {
    return { ok: false, status: 'unauthorized', httpStatus: response.status, checkedAt: new Date().toISOString(), links }
  }
  if (!response.ok) {
    return { ok: false, status: 'upstream', httpStatus: response.status, checkedAt: new Date().toISOString(), links }
  }

  let payload
  try {
    payload = await response.json()
  } catch {
    return { ok: false, status: 'upstream', error: 'malformed', checkedAt: new Date().toISOString(), links }
  }

  const wallets = walletsOf(payload)
  if (wallets === null) {
    return { ok: false, status: 'upstream', error: 'protocol', checkedAt: new Date().toISOString(), links }
  }

  const value = {
    ok: true,
    status: 'ok',
    checkedAt: new Date().toISOString(),
    isAvailable: payload?.is_available === true,
    wallets,
    links,
  }
  cache.set(key, { at: Date.now(), value })
  return value
}

/**
 * @param {unknown} record stored credential record
 * @returns {string | null} the grant token, or null while none is stored
 */
function tokenOf(record) {
  if (record === undefined || record === null || record.kind !== 'grant') return null
  const token = record.payload?.token
  return typeof token === 'string' && token !== '' ? token : null
}

/**
 * Project DeepSeek's wallet rows without leaking unrelated fields.
 * @param {unknown} payload parsed upstream body
 * @returns {Array<object> | null} wallet rows, or null for a malformed body
 */
function walletsOf(payload) {
  if (payload === null || typeof payload !== 'object') return null
  const rows = payload.balance_infos
  if (!Array.isArray(rows)) return null
  const wallets = []
  for (const row of rows) {
    if (row === null || typeof row !== 'object') return null
    const currency = typeof row.currency === 'string' ? row.currency : null
    const total = moneyOf(row.total_balance)
    if (currency === null || total === null) return null
    wallets.push({
      currency,
      total,
      granted: moneyOf(row.granted_balance),
      toppedUp: moneyOf(row.topped_up_balance),
    })
  }
  return wallets
}

/**
 * @param {unknown} value amount as the API renders it
 * @returns {string | null} decimal string, or null when unusable
 */
function moneyOf(value) {
  if (typeof value === 'string' && /^-?\d+(?:\.\d+)?$/.test(value)) return value
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  return null
}

/**
 * @param {import('node:http').ServerResponse} res response
 * @param {number} status HTTP status
 * @param {object} body JSON body
 */
function sendJson(res, status, body) {
  const text = JSON.stringify(body)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(text),
  })
  res.end(text)
}
