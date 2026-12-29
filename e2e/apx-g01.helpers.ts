import { database, navigate, qaDealer } from './apx-q01.helpers'
import type { Page } from '@playwright/test'

export const fingerprint = () =>
  database(
    `;(async () => {
  const p =
    require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool()
  try {
    const r = await p.query(
      "SELECT jsonb_build_object('users',(SELECT jsonb_agg(jsonb_build_object('id',u.id,'email',u.email,'password_hash',u.password_hash,'status',u.status) ORDER BY u.id) FROM public.app_users u WHERE email=ANY($1::text[])),'memberships',(SELECT jsonb_agg(to_jsonb(m) ORDER BY m.user_id) FROM public.user_tenant_memberships m JOIN public.app_users u ON u.id=m.user_id WHERE u.email=ANY($1::text[])),'contacts',(SELECT jsonb_agg(to_jsonb(c) ORDER BY c.id) FROM public.contacts c WHERE c.tenant_id=$2),'conversations',(SELECT jsonb_agg(to_jsonb(c) ORDER BY c.id) FROM public.conversations c WHERE c.tenant_id=$2),'messages',(SELECT jsonb_agg(to_jsonb(m) ORDER BY m.id) FROM public.messages m WHERE m.tenant_id=$2),'opportunities',(SELECT jsonb_agg(to_jsonb(o) ORDER BY o.id) FROM public.opportunities o WHERE o.tenant_id=$2),'tasks',(SELECT jsonb_agg(to_jsonb(t) ORDER BY t.id) FROM public.crm_tasks t WHERE t.tenant_id=$2),'appointments',(SELECT jsonb_agg(to_jsonb(a) ORDER BY a.id) FROM public.appointments a WHERE a.tenant_id=$2),'workflows',(SELECT jsonb_agg(to_jsonb(w) ORDER BY w.id) FROM public.automation_workflows w WHERE w.tenant_id=$2)) AS state",
      [
        ['qa.meta.gestor@hgs.test', 'qa.meta.asesor@hgs.test'],
        '${qaDealer}',
      ],
    )
    console.log(
      require('crypto').createHash('sha256').update(JSON.stringify(r.rows[0].state)).digest('hex'),
    )
  } finally {
    await p.end()
  }
})().catch((e) => {
  console.error(e.message)
  process.exit(1)
})
`,
  ).trim()

export async function openBackup(page: Page, language: 'es' | 'en') {
  await navigate(page, 'Dealers')
  await page
    .getByRole('textbox', {
      name: language === 'en' ? 'Search dealers or ID' : 'Buscar dealer o ID',
      exact: true,
    })
    .fill('HGS Apex · DEMO QA permanente')
  await page
    .getByRole('button', { name: /^(Ver|View) dealer HGS Apex · DEMO QA permanente$/ })
    .click()
  await page
    .getByRole('tab', { name: language === 'en' ? 'GHL backups' : 'Respaldo GHL', exact: true })
    .click()
}
