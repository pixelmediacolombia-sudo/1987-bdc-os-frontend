import { execFileSync, spawnSync } from 'node:child_process'
import { createHash, randomBytes, randomUUID } from 'node:crypto'

const base = 'http://127.0.0.1:4300'
const id = randomUUID()
const email = `security-role-${id}@example.test`
const session = randomBytes(32).toString('base64url')
const hash = createHash('sha256').update(session).digest('hex')
const psql = (sql) =>
  execFileSync(
    'docker',
    [
      'compose',
      '-f',
      'perf/compose.yaml',
      'exec',
      '-T',
      'postgres',
      'psql',
      '-U',
      'bdc_local',
      '-d',
      'bdc_os_perf',
      '-v',
      'ON_ERROR_STOP=1',
      '-Atc',
      sql,
    ],
    { cwd: process.cwd(), encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  ).trim()

const dealerId = psql(
  "SELECT m.tenant_id FROM public.user_tenant_memberships m JOIN public.app_users u ON u.id=m.user_id WHERE u.email='perf-user-1@example.test' LIMIT 1",
)
if (!/^[0-9a-f-]{36}$/i.test(dealerId)) throw new Error('Synthetic performance dealer missing')
let created = false
try {
  psql(`BEGIN;
    INSERT INTO public.app_users (id,email,display_name,account_type,status) VALUES ('${id}','${email}','Security advisor','user','active');
    INSERT INTO public.user_tenant_memberships (user_id,tenant_id,role) VALUES ('${id}','${dealerId}','advisor');
    INSERT INTO public.app_sessions (user_id,token_hash,expires_at) VALUES ('${id}','${hash}',now()+interval '15 minutes');
    COMMIT;`)
  created = true
  const run = spawnSync(process.execPath, ['security/audit-local-route-guards.mjs'], {
    cwd: process.cwd(),
    stdio: 'inherit',
    env: { ...process.env, SECURITY_BASE: base, SECURITY_ADVISOR_SESSION: session },
  })
  if (run.error) throw run.error
  if (run.status !== 0) throw new Error(`Route guard matrix exited ${run.status}`)
} finally {
  if (created)
    psql(
      `BEGIN; DELETE FROM public.app_sessions WHERE user_id='${id}'; DELETE FROM public.user_tenant_memberships WHERE user_id='${id}'; DELETE FROM public.app_users WHERE id='${id}'; COMMIT;`,
    )
}
