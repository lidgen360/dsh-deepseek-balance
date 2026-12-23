/** Local smoke test of the host half: no harness, mocked services, real DeepSeek token. */
import { readFileSync } from 'node:fs'
import { parse } from 'node:path'
import { apply, BASE } from '../index.js'

const token = process.argv[2]
if (!token) {
  console.error('usage: node tests/host-smoke.mjs <token>')
  process.exit(2)
}

let route
const ctx = {
  inject: (_deps, factory) => {
    const scope = {
      webServer: { register: (value) => { route = value; return () => {} } },
      connection: {
        requestRejection: () => undefined,
        admit: () => ({ peer: { principal: { kind: 'owner' } } }),
      },
      credentials: { readRecord: async () => ({ kind: 'grant', payload: { token } }) },
      effect: (fn) => fn(),
    }
    factory(scope)
  },
}
apply(ctx, {})

function call(path, method = 'GET') {
  return new Promise((resolve) => {
    const chunks = []
    const res = {
      headersSent: false,
      writeHead(status, headers) { this.status = status; this.headers = headers; this.headersSent = true },
      end(body) { resolve({ status: this.status, headers: this.headers, body: JSON.parse(body) }) },
    }
    route.handler({ url: path, method, headers: {} }, res)
    void chunks
  })
}

const answer = await call(`${BASE}/balance`)
console.log(JSON.stringify(answer, null, 2).slice(0, 1200))
const forced = await call(`${BASE}/balance?refresh=1`)
console.log('refresh status:', forced.status, forced.body.status)
const missing = await call(`${BASE}/nope`)
console.log('missing route status:', missing.status)
