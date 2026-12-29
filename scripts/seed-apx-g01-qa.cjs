// Permanent local QA archive. Never resets identities, sessions or existing records.
const { execFileSync } = require('node:child_process')
const script = `;(async () => {
  const {
    localMetaPool,
  } = require('./dist/features/reports/presentation/http/meta-signals.local.fixture')
  const { GhlBackupRepository } = require('./dist/features/ghl-backups/backup.repository')
  const { qaBundle } = require('./dist/features/ghl-backups/qa-bundle')
  const p = localMetaPool()
  try {
    const dealer = '240cfecd-e850-47e6-b426-c15910375bb9'
    const users = (
      await p.query(
        "SELECT u.id::text,u.email,m.tenant_id::text,m.role FROM public.app_users u JOIN public.user_tenant_memberships m ON m.user_id=u.id WHERE u.email=ANY($1::text[]) AND u.status='active'",
        [['qa.meta.gestor@hgs.test', 'qa.meta.asesor@hgs.test']],
      )
    ).rows
    if (
      users.length !== 2 ||
      users.some((u) => u.tenant_id !== dealer) ||
      !users.some((u) => u.email === 'qa.meta.gestor@hgs.test' && u.role === 'manager') ||
      !users.some((u) => u.email === 'qa.meta.asesor@hgs.test' && u.role === 'advisor')
    )
      throw new Error('Reuse the original permanent QA accounts and their single dealer.')
    const user = (
      await p.query(
        "SELECT id::text FROM public.app_users WHERE account_type='admin' AND status='active' ORDER BY created_at LIMIT 1",
      )
    ).rows[0]
    if (!user) throw new Error('Reuse the existing global administrator.')
    const result = await new GhlBackupRepository(p).save(dealer, user.id, qaBundle(dealer))
    console.log(
      JSON.stringify({
        dealerId: dealer,
        backupId: result.backup.id,
        reused: result.reused,
        records: result.backup.inventory.totalRecords,
        checksum: result.backup.checksum,
        source: 'synthetic_local_qa',
        externalRequests: 0,
      }),
    )
  } finally {
    await p.end()
  }
})().catch((e) => {
  console.error(e.message)
  process.exit(1)
})
`
process.stdout.write(
  execFileSync(
    'docker',
    [
      'compose',
      'exec',
      '-T',
      '-e',
      'DATABASE_URL=postgresql://bdc_local:bdc_local_only_not_for_production@postgres:5432/bdc_os_local',
      'backend',
      'node',
      '-r',
      'module-alias/register',
      '-e',
      script,
    ],
    { encoding: 'utf8' },
  ),
)
