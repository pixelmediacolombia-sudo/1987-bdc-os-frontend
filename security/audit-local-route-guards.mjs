import assert from 'node:assert/strict'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative, resolve, sep } from 'node:path'

const root = resolve('../1987-bdc-os-backend/src')
const base = process.env.SECURITY_BASE ?? 'http://127.0.0.1:4473'
assert.equal(new URL(base).hostname, '127.0.0.1', 'Only the local synthetic stack is allowed')
const fixtureId = '00000000-0000-4000-8000-000000000001'
const advisorSession = process.env.SECURITY_ADVISOR_SESSION
const managerRouteFiles = [
  '/automation-workflows.routes.ts',
  '/conversation-agents.routes.ts',
  '/dealer-profile.routes.ts',
  '/api-access-tokens.routes.ts',
]

function* files(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) yield* files(path)
    else if (entry.name.endsWith('.routes.ts')) yield path
  }
}

const routes = []
for (const file of files(root)) {
  const source = readFileSync(file, 'utf8')
  const sourcePath = relative(root, file).split(sep).join('/')
  const scopedApiStart = sourcePath.endsWith('/api-access-tokens.routes.ts')
    ? source.indexOf('export function createScopedReadApiRouter')
    : -1
  const declaration = /router\.(get|post|put|patch|delete)\s*\(\s*["'`]([^"'`]+)["'`]/g
  for (const match of source.matchAll(declaration)) {
    const method = match[1].toUpperCase()
    const path = match[2]
    let mount = '/auth'
    if (scopedApiStart >= 0 && match.index >= scopedApiStart) mount = '/api/v1'
    if (sourcePath.endsWith('/meta-webhook.routes.ts')) mount = '/webhooks/meta'
    else if (
      sourcePath.endsWith('/crm-inbound-webhook.routes.ts') &&
      !path.startsWith('/automation/')
    )
      mount = '/webhooks/inbound'
    else if (
      sourcePath.startsWith('presentation/http/') ||
      sourcePath.endsWith('/policy-diagnostic.routes.ts')
    )
      mount = '/internal/admin/diagnostics'
    const publicRoute =
      mount === '/auth' &&
      (path === '/login' || path === '/invitations/accept' || path === '/logout')
    routes.push({
      method,
      path: `${mount}${path === '/' ? '' : path}`,
      source: sourcePath,
      publicRoute,
    })
  }
}

assert.ok(routes.length >= 100, `Inventory unexpectedly found only ${routes.length} routes`)
const checks = []
for (const route of routes) {
  if (route.publicRoute) {
    checks.push({ ...route, status: 'public', result: 'excluded' })
    continue
  }
  const path = route.path.replace(/:[a-zA-Z]+/g, fixtureId)
  const url = new URL(path, base)
  if (route.path.startsWith('/auth/')) url.searchParams.set('dealerId', fixtureId)
  const body = route.path.endsWith('/admin/dealers')
    ? { dealerName: 'Security probe', ownerName: 'QA', ownerEmail: 'security-probe@example.test' }
    : route.path.endsWith('/name')
      ? { name: 'Security probe' }
      : route.path.endsWith('/invitations')
        ? { email: 'security-probe@example.test', displayName: 'Security probe' }
        : { dealerId: fixtureId }
  const response = await fetch(url, {
    method: route.method,
    headers: { 'Content-Type': 'application/json' },
    body: ['GET', 'DELETE'].includes(route.method) ? undefined : JSON.stringify(body),
    redirect: 'manual',
  })
  const result =
    route.path.startsWith('/internal/admin/diagnostics/') && response.status === 404
      ? 'disabled'
      : [401, 403].includes(response.status)
        ? 'denied'
        : [400, 404, 405, 409, 413, 429, 503].includes(response.status)
          ? 'inconclusive'
          : 'unexpected'
  checks.push({ ...route, status: response.status, result })
}

const summary = {
  declared: routes.length,
  public: checks.filter((check) => check.result === 'excluded').length,
  disabled: checks.filter((check) => check.result === 'disabled').length,
  denied: checks.filter((check) => check.result === 'denied').length,
  inconclusive: checks.filter((check) => check.result === 'inconclusive').length,
  unexpected: checks.filter((check) => check.result === 'unexpected').length,
}
const advisorChecks = []
if (advisorSession) {
  for (const route of routes.filter(
    (item) =>
      item.path.startsWith('/auth/') &&
      managerRouteFiles.some((file) => item.source.endsWith(file)),
  )) {
    const url = new URL(route.path.replace(/:[a-zA-Z]+/g, fixtureId), base)
    url.searchParams.set('dealerId', fixtureId)
    const response = await fetch(url, {
      method: route.method,
      headers: { Cookie: `bdc_os_session=${advisorSession}`, 'Content-Type': 'application/json' },
      body: ['GET', 'DELETE'].includes(route.method)
        ? undefined
        : JSON.stringify({ dealerId: fixtureId }),
      redirect: 'manual',
    })
    advisorChecks.push({ method: route.method, path: route.path, status: response.status })
  }
  summary.advisorDenied = advisorChecks.filter((check) => check.status === 403).length
  summary.advisorTotal = advisorChecks.length
}
writeFileSync(
  'perf/results/route-guards-dec18.json',
  JSON.stringify({ summary, checks, advisorChecks }, null, 2),
)
console.log(JSON.stringify(summary))
for (const check of checks.filter(
  (item) => item.result === 'inconclusive' || item.result === 'unexpected',
)) {
  console.log(`${check.result} ${check.method} ${check.path}: ${check.status}`)
}
assert.equal(
  summary.unexpected,
  0,
  'A route returned a successful or unexpected status without credentials',
)
if (advisorSession)
  assert.equal(summary.advisorDenied, summary.advisorTotal, 'Advisor reached a manager-only route')
