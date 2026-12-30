const { database, dealer } = require('./apx-p01-qa-fixture.cjs')

function validate(prefix) {
  if (!/^qa-p01-toast-[a-f0-9-]{36}$/.test(prefix))
    throw new Error('Owned temporary notification prefix required')
}

function add(recipient, prefix, suffix) {
  validate(prefix)
  if (!['pending', 'arrival'].includes(suffix)) throw new Error('Known QA notice required')
  return database(`(async () => {
    if (process.env.NODE_ENV !== 'development') throw new Error('Local QA only')
    const pool = require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool()
    try {
      await pool.query(
        'INSERT INTO public.crm_notifications(tenant_id,recipient_user_id,title,body,automation_reference_id) VALUES($1,$2,$3,$4,$5)',
        [
          ${JSON.stringify(dealer)},
          ${JSON.stringify(recipient)},
          ${JSON.stringify(prefix + ':' + suffix)},
          'Aviso local para este destinatario.',
          ${JSON.stringify(prefix + ':' + suffix)},
        ],
      )
    } finally {
      await pool.end()
    }
  })().catch(error => {
    console.error(error.message)
    process.exit(1)
  })`)
}

function cleanup(prefix) {
  validate(prefix)
  database(`(async () => {
    if (process.env.NODE_ENV !== 'development') throw new Error('Local QA only')
    const pool = require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool()
    try {
      await pool.query(
        'DELETE FROM public.crm_notifications WHERE tenant_id=$1 AND automation_reference_id=ANY($2::text[])',
        [${JSON.stringify(dealer)}, ${JSON.stringify(['pending', 'arrival'].map((suffix) => prefix + ':' + suffix))}],
      )
    } finally {
      await pool.end()
    }
  })().catch(error => {
    console.error(error.message)
    process.exit(1)
  })`)
}

module.exports = { add, cleanup }
