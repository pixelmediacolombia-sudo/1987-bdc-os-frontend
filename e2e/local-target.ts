const target = process.env.BDC_E2E_TARGET ?? 'ordinary'
if (!['ordinary', 'perf'].includes(target)) throw new Error(`Invalid BDC_E2E_TARGET: ${target}`)
const candidate = target === 'perf'

export const frontendUrl =
  process.env.BDC_FRONTEND_URL ?? `http://127.0.0.1:${candidate ? 4473 : 4173}`
export const backendUrl =
  process.env.BDC_BACKEND_URL ?? `http://127.0.0.1:${candidate ? 4300 : 3000}`
export const mailpitUrl =
  process.env.BDC_MAILPIT_URL ?? `http://127.0.0.1:${candidate ? 48025 : 8025}`
export const inviteOrigin =
  process.env.BDC_INVITE_ORIGIN ?? `http://localhost:${candidate ? 4473 : 4173}`
export const postgresDb = candidate ? 'bdc_os_perf' : 'bdc_os_local'
export const composeArgs = candidate ? ['compose', '-f', 'perf/compose.yaml'] : ['compose']
export const agentsEnabled =
  process.env.BDC_E2E_AGENTS_ENABLED === '1' ||
  (!candidate && process.env.BDC_E2E_AGENTS_ENABLED !== '0')

for (const value of [frontendUrl, backendUrl, mailpitUrl, inviteOrigin]) {
  if (!['localhost', '127.0.0.1', '[::1]'].includes(new URL(value).hostname)) {
    throw new Error(`E2E target must use loopback: ${value}`)
  }
}
