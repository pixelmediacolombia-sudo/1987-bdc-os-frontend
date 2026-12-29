import { test, expect } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import {
  adminSession,
  closeContext,
  contextFor,
  database,
  isolatedDealer,
  navigate,
  qaDealer,
  removeAdminSession,
  signIn,
} from './apx-q01.helpers'
import { fingerprint, openBackup } from './apx-g01.helpers'
import { frontendUrl } from './local-target'

const base = `${frontendUrl}/backend/auth/dealer/ghl-backups`
const demo = () =>
  JSON.parse(
    execFileSync(process.execPath, ['scripts/seed-apx-g02-qa.cjs'], { encoding: 'utf8' }),
  ) as { backupId: string; checksum: string }

function temporary(bundle: any) {
  const copy = structuredClone(bundle),
    prefix = `g02-temp-${randomUUID()}-`
  copy.locationName = 'APX-G02 QA · temporal'
  copy.capturedAt = new Date().toISOString()
  for (const collection of Object.values(copy.collections) as any[])
    for (const record of collection.records) {
      record.id = record.id.replace('g02-', prefix)
      for (const [key, value] of Object.entries(record.data))
        if ((key === 'id' || key.endsWith('Id')) && typeof value === 'string')
          record.data[key] = value.replace('g02-', prefix)
    }
  copy.collections.appointments.records[0].data.title = `APX-G02 QA · fallo temporal ${prefix.slice(9, 17)}`
  return copy
}

function cleanup(backupIds: string[], extraMessages: string[] = []) {
  database(`;(async () => {
  const p =
    require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool()
  try {
    await p.query('DELETE FROM public.messages WHERE id=ANY($1::uuid[]) AND external_id LIKE $2', [
      ${JSON.stringify(extraMessages)},
      'g02-temp-dependency:%',
    ])
    for (const id of ${JSON.stringify(backupIds)}) {
      const b = (
        await p.query('SELECT bundle FROM public.ghl_backups WHERE tenant_id=$1 AND id=$2', [
          '${qaDealer}',
          id,
        ])
      ).rows[0]
      if (
        !b ||
        b.bundle.locationName !== 'APX-G02 QA · temporal' ||
        !b.bundle.collections.contacts.records.every((r) => r.id.startsWith('g02-temp-'))
      )
        throw new Error('Temporary archive guard')
      const batches = (
        await p.query(
          'SELECT id::text FROM public.ghl_import_batches WHERE tenant_id=$1 AND backup_id=$2',
          ['${qaDealer}', id],
        )
      ).rows
      for (const b of batches) {
        const items = (
          await p.query(
            'SELECT kind,destination_id::text FROM public.ghl_import_records WHERE tenant_id=$1 AND batch_id=$2',
            ['${qaDealer}', b.id],
          )
        ).rows
        for (const [kind, table] of [
          ['messages', 'messages'],
          ['appointments', 'appointments'],
          ['conversations', 'conversations'],
          ['contacts', 'contacts'],
        ])
          await p.query(
            'DELETE FROM public.' + table + ' WHERE tenant_id=$1 AND id=ANY($2::uuid[])',
            [
              '${qaDealer}',
              items.filter((i) => i.kind === kind).map((i) => i.destination_id),
            ],
          )
        await p.query(
          'DELETE FROM public.crm_notifications WHERE tenant_id=$1 AND automation_reference_id LIKE $2',
          ['${qaDealer}', 'apx-g02-qa:' + b.id + ':%'],
        )
        await p.query('DELETE FROM public.ghl_import_records WHERE tenant_id=$1 AND batch_id=$2', [
          '${qaDealer}',
          b.id,
        ])
      }
      await p.query(
        'DELETE FROM public.crm_notifications WHERE tenant_id=$1 AND (automation_reference_id LIKE $2 OR automation_reference_id LIKE $3)',
        [
          '${qaDealer}',
          'apx-g02-qa:' + id + ':%',
          'apx-g01-qa:' + id + ':%',
        ],
      )
      await p.query('DELETE FROM public.ghl_import_batches WHERE tenant_id=$1 AND backup_id=$2', [
        '${qaDealer}',
        id,
      ])
      await p.query('DELETE FROM public.ghl_backups WHERE tenant_id=$1 AND id=$2', [
        '${qaDealer}',
        id,
      ])
    }
  } finally {
    await p.end()
  }
})().catch((e) => {
  console.error(e.message)
  process.exit(1)
})
`)
}
test('APX-G02 historical import suppresses events and waits only inside its transaction; normal CRM behavior survives', () => {
  const result = JSON.parse(
    database(`;(async () => {
  const p =
      require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool(),
    c = await p.connect(),
    result = []
  try {
    for (const mode of [true, false]) {
      const crypto = require('crypto'),
        contact = crypto.randomUUID(),
        conversation = crypto.randomUUID(),
        message = crypto.randomUUID()
      await c.query('BEGIN')
      try {
        await c.query("SELECT set_config('app.tenant_id',$1,true)", [
          '${qaDealer}',
        ])
        if (mode) await c.query("SELECT set_config('app.history_import','true',true)")
        await c.query(
          "INSERT INTO public.contacts(id,tenant_id,provider_contact_id,display_name) VALUES($1,$2,$3,'APX-G02 transaction test')",
          [contact, '${qaDealer}', 'g02-temp:' + contact],
        )
        await c.query(
          "INSERT INTO public.conversations(id,tenant_id,contact_id,channel,owner) VALUES($1,$2,$3,'WhatsApp','human')",
          [conversation, '${qaDealer}', contact],
        )
        await c.query(
          "INSERT INTO public.messages(id,tenant_id,conversation_id,direction,sender_type,content,status) VALUES($1,$2,$3,'inbound','client','APX-G02 transaction test','received')",
          [message, '${qaDealer}', conversation],
        )
        result.push(
          (
            await c.query(
              'SELECT (SELECT count(*) FROM public.automation_event_outbox WHERE entity_id=ANY($1::uuid[])) AS events,(SELECT count(*) FROM public.conversation_response_cycles WHERE conversation_id=$2) AS cycles',
              [[contact, message], conversation],
            )
          ).rows[0],
        )
      } finally {
        await c.query('ROLLBACK')
      }
    }
    console.log(JSON.stringify(result))
  } finally {
    c.release()
    await p.end()
  }
})().catch((e) => {
  console.error(e.message)
  process.exit(1)
})
`),
  )
  expect(result).toEqual([
    { events: '0', cycles: '0' },
    { events: '2', cycles: '1' },
  ])
})
test('APX-G02 real HTTP/PostgreSQL: preview, atomic failure, concurrent repeat, source conflicts, reconciliation and protected rollback', async ({
  browser,
}) => {
  test.setTimeout(240_000)
  const archive = demo(),
    before = fingerprint(),
    admin = adminSession(),
    created: string[] = [],
    extras: string[] = []
  const context = await contextFor(browser, 'ADMIN', 'es', 1440, admin),
    api = context.request
  try {
    const bundle = await (
      await api.get(`${base}/${archive.backupId}/download?dealerId=${qaDealer}`)
    ).json()
    const plan = await api.post(`${base}/${archive.backupId}/import-preview?dealerId=${qaDealer}`, {
      data: {},
    })
    expect(plan.status()).toBe(200)
    expect((await plan.json()).canImport).toBe(true)
    expect(fingerprint()).toBe(before)
    const value = temporary(bundle),
      saved = await api.post(`${base}?dealerId=${qaDealer}`, { data: value })
    expect(saved.status()).toBe(201)
    const backup = (await saved.json()).backup
    created.push(backup.id)
    const path = `${base}/${backup.id}/import?dealerId=${qaDealer}`,
      preview = await (
        await api.post(`${base}/${backup.id}/import-preview?dealerId=${qaDealer}`, { data: {} })
      ).json()
    expect(preview.canImport).toBe(true)
    expect(
      (await api.post(path, { data: { confirm: false, checksum: preview.checksum } })).status(),
    ).toBe(400)
    expect(
      (await api.post(path, { data: { confirm: true, checksum: '0'.repeat(64) } })).status(),
    ).toBe(409)
    expect(fingerprint()).toBe(before)
    const trigger = 'g02_test_' + randomUUID().replaceAll('-', '')
    database(
      `;(async () => {
  const p =
    require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool()
  try {
    await p.query(
      "CREATE FUNCTION public.${trigger}() RETURNS trigger LANGUAGE plpgsql AS 'BEGIN RAISE EXCEPTION ''APX-G02 injected failure''; END'; CREATE TRIGGER ${trigger} BEFORE INSERT ON public.appointments FOR EACH ROW WHEN (NEW.title='${value.collections.appointments.records[0].data.title}') EXECUTE FUNCTION public.${trigger}()",
    )
  } finally {
    await p.end()
  }
})()
`,
    )
    try {
      expect(
        (await api.post(path, { data: { confirm: true, checksum: preview.checksum } })).status(),
      ).toBe(500)
      expect(fingerprint()).toBe(before)
    } finally {
      database(
        `;(async () => {
  const p =
    require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool()
  try {
    await p.query(
      'DROP TRIGGER ${trigger} ON public.appointments; DROP FUNCTION public.${trigger}()',
    )
  } finally {
    await p.end()
  }
})()
`,
      )
    }
    const imported = await api.post(path, { data: { confirm: true, checksum: preview.checksum } })
    expect(imported.status()).toBe(200)
    const result = await imported.json()
    expect(result.report).toMatchObject({
      operationalRecords: 5,
      metadataRecords: 2,
      externalActions: 0,
    })
    expect(result.reconciliation.differences).toEqual([])
    const repeats = await Promise.all([
      api.post(path, { data: { confirm: true, checksum: preview.checksum } }),
      api.post(path, { data: { confirm: true, checksum: preview.checksum } }),
    ])
    for (const response of repeats) {
      expect(response.status()).toBe(200)
      expect(await response.json()).toMatchObject({ id: result.id, reused: true })
    }
    const detailsPath = `${base}/imports/${result.id}?dealerId=${qaDealer}`,
      rollbackPath = `${base}/imports/${result.id}/rollback?dealerId=${qaDealer}`
    const id = (kind: string) =>
      result.reconciliation.idMap.find((i: any) => i.kind === kind).destinationId
    const inert = JSON.parse(
      database(
        `;(async () => {
  const p =
    require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool()
  try {
    console.log(
      JSON.stringify(
        (
          await p.query(
            'SELECT (SELECT count(*) FROM public.automation_event_outbox WHERE entity_id=ANY($1::uuid[])) AS events,(SELECT count(*) FROM public.conversation_response_cycles WHERE conversation_id=$2) AS cycles,(SELECT reminder_at FROM public.appointments WHERE id=$3) AS reminder',
            [
              ${JSON.stringify(result.reconciliation.idMap.filter((i: any) => i.action === 'import').map((i: any) => i.destinationId))},
              '${id('conversations')}',
              '${id('appointments')}',
            ],
          )
        ).rows[0],
      ),
    )
  } finally {
    await p.end()
  }
})()
`,
      ),
    )
    expect(inert).toEqual({ events: '0', cycles: '0', reminder: null })
    const records = JSON.parse(
      database(
        `;(async () => {
  const p =
    require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool()
  try {
    console.log(
      JSON.stringify(
        (
          await p.query(
            'SELECT content,status,created_at FROM public.messages WHERE tenant_id=$1 AND conversation_id=$2 ORDER BY direction',
            ['${qaDealer}', '${id('conversations')}'],
          )
        ).rows,
      ),
    )
  } finally {
    await p.end()
  }
})()
`,
      ),
    )
    expect(records.map((r: any) => r.content)).toEqual(
      value.collections.messages.records.map((r: any) => r.data.body),
    )
    expect(records[1].status).toBe('not_sent')
    expect(records[0].created_at).toBe('2026-12-29T11:00:00.000Z')
    const conflict = structuredClone(value)
    conflict.capturedAt = '2026-12-29T12:01:00.000Z'
    const conflicting = await (
      await api.post(`${base}?dealerId=${qaDealer}`, { data: conflict })
    ).json()
    created.push(conflicting.backup.id)
    const rejected = await (
      await api.post(`${base}/${conflicting.backup.id}/import-preview?dealerId=${qaDealer}`, {
        data: {},
      })
    ).json()
    expect(rejected.canImport).toBe(false)
    expect(rejected.errors.some((e: any) => e.code === 'source_claimed')).toBe(true)
    expect(
      (
        await api.post(`${base}/${conflicting.backup.id}/import?dealerId=${qaDealer}`, {
          data: { confirm: true, checksum: conflicting.backup.checksum },
        })
      ).status(),
    ).toBe(409)
    database(
      `;(async () => {
  const p =
    require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool()
  try {
    await p.query("SELECT set_config('app.history_import','true',false)")
    await p.query(
      "UPDATE public.contacts SET display_name=display_name||' edited' WHERE tenant_id=$1 AND id=$2",
      ['${qaDealer}', '${id('contacts')}'],
    )
  } finally {
    await p.end()
  }
})()
`,
    )
    expect((await (await api.get(detailsPath)).json()).reconciliation.differences).toHaveLength(1)
    expect((await api.post(rollbackPath, { data: { confirm: true } })).status()).toBe(409)
    database(
      `;(async () => {
  const p =
    require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool()
  try {
    await p.query("SELECT set_config('app.history_import','true',false)")
    await p.query('UPDATE public.contacts SET display_name=$3 WHERE tenant_id=$1 AND id=$2', [
      '${qaDealer}',
      '${id('contacts')}',
      ${JSON.stringify(value.collections.contacts.records[0].data.name)},
    ])
  } finally {
    await p.end()
  }
})()
`,
    )
    // Deliberately exercise a foreign-tenant reference hidden from the normal runtime RLS.
    const dependency = randomUUID()
    extras.push(dependency)
    database(
      `;(async () => {
  const p =
    require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool()
  try {
    await p.query("SELECT set_config('app.history_import','true',false)")
    await p.query(
      "INSERT INTO public.messages(id,tenant_id,conversation_id,external_id,direction,sender_type,content,status) VALUES($1,$2,$3,$4,'inbound','client','APX-G02 QA dependency','received')",
      [
        '${dependency}',
        '${isolatedDealer}',
        '${id('conversations')}',
        'g02-temp-dependency:${dependency}',
      ],
    )
  } finally {
    await p.end()
  }
})()
`,
    )
    expect((await api.post(rollbackPath, { data: { confirm: true } })).status()).toBe(409)
    database(
      `;(async () => {
  const p =
    require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool()
  try {
    await p.query('DELETE FROM public.messages WHERE id=$1 AND external_id=$2', [
      '${dependency}',
      'g02-temp-dependency:${dependency}',
    ])
  } finally {
    await p.end()
  }
})()
`,
    )
    const rolled = await api.post(rollbackPath, { data: { confirm: true } })
    expect(rolled.status()).toBe(200)
    expect((await rolled.json()).status).toBe('rolled_back')
    expect((await (await api.post(rollbackPath, { data: { confirm: true } })).json()).reused).toBe(
      true,
    )
    expect(
      (await api.post(path, { data: { confirm: true, checksum: preview.checksum } })).status(),
    ).toBe(409)
    expect(
      (await api.get(`${base}/imports/${result.id}?dealerId=${isolatedDealer}`)).status(),
    ).toBe(404)
    expect(fingerprint()).toBe(before)
    mkdirSync('output/evidence', { recursive: true })
    writeFileSync(
      'output/evidence/apx-g02-api-local-2026-12-29.json',
      JSON.stringify(
        {
          preview,
          report: result.report,
          reconciliation: result.reconciliation,
          rollback: 'verified',
          foreignTenantDependency: 'blocked',
          duplicates: 0,
        },
        null,
        2,
      ),
    )
  } finally {
    cleanup(created, extras)
    await closeContext(context)
    removeAdminSession(admin)
  }
  expect(fingerprint()).toBe(before)
})

test('APX-G02 Chrome admin ES/EN desktop/mobile: preview, confirmation, idempotent import and persisted reconciliation', async ({
  browser,
}) => {
  test.setTimeout(240_000)
  const archive = demo(),
    admin = adminSession()
  try {
    for (const language of ['es', 'en'] as const)
      for (const width of [1440, 390]) {
        const context = await contextFor(browser, 'ADMIN', language, width, admin)
        await context.route('**/backend/auth/dealer/ghl-backups**', (route) => route.continue())
        try {
          const page = await signIn(context, 'ADMIN')
          await openBackup(page, language)
          await page
            .getByLabel(language === 'en' ? 'Saved archive' : 'Archivo guardado', { exact: true })
            .selectOption(archive.backupId)
          const panel = page.locator('.ghl-import-panel')
          await panel
            .getByRole('button', {
              name: language === 'en' ? 'Validate QA import' : 'Validar importación QA',
              exact: true,
            })
            .click()
          await expect(panel.locator('.ghl-import-preview tbody tr')).toHaveCount(12)
          expect(await panel.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(1)
          const frame = await panel.boundingBox(),
            drawer = await page.locator('.admin-dealer-drawer').boundingBox()
          expect(frame!.x + frame!.width).toBeLessThanOrEqual(drawer!.x + drawer!.width - 12)
          await panel.scrollIntoViewIfNeeded()
          expect(
            await page.evaluate(
              () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
            ),
          ).toBeLessThanOrEqual(1)
          await page.screenshot({
            path: `output/evidence/apx-g02-admin-${language}-${width}-preview-local-2026-12-29.png`,
            fullPage: true,
          })
          await panel
            .getByRole('button', {
              name:
                language === 'en' ? 'Review and confirm import' : 'Revisar y confirmar importación',
              exact: true,
            })
            .click()
          await page.keyboard.press('Escape')
          await expect(page.getByRole('alertdialog')).toHaveCount(0)
          await panel
            .getByRole('button', {
              name:
                language === 'en' ? 'Review and confirm import' : 'Revisar y confirmar importación',
              exact: true,
            })
            .click()
          await page
            .getByRole('alertdialog')
            .getByRole('button', {
              name: language === 'en' ? 'Import QA batch' : 'Importar lote QA',
              exact: true,
            })
            .click()
          await expect(
            panel.getByRole('status').filter({
              hasText:
                language === 'en'
                  ? /QA import reconciled|no duplicates/
                  : /Importación QA conciliada|no se crearon duplicados/,
            }),
          ).toBeVisible()
          await expect(panel.locator('.ghl-backup-ids')).toContainText('g02-in')
          expect(await panel.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(1)
          await page.screenshot({
            path: `output/evidence/apx-g02-admin-${language}-${width}-importado-local-2026-12-29.png`,
            fullPage: true,
          })
          await page.reload()
          await page.locator('.app-shell').waitFor()
          await openBackup(page, language)
          await expect(
            page
              .locator('.ghl-import-batch')
              .filter({ hasText: language === 'en' ? 'Imported' : 'Importado' }),
          ).toHaveCount(1)
          if (language === 'es' && width === 390) {
            const failed: Parameters<typeof context.route>[1] = (route) =>
              route.fulfill({
                status: 503,
                contentType: 'application/json',
                body: JSON.stringify({ error: 'Consulta QA interrumpida.' }),
              })
            await context.route('**/backend/auth/dealer/ghl-backups/imports?**', failed)
            await page.getByRole('button', { name: 'Actualizar lotes', exact: true }).click()
            await expect(
              page.getByRole('button', { name: 'Reintentar lotes', exact: true }),
            ).toBeVisible()
            await page.locator('.ghl-import-panel .ghl-backup-error').scrollIntoViewIfNeeded()
            await page.screenshot({
              path: 'output/evidence/apx-g02-error-recuperable-local-2026-12-29.png',
              fullPage: true,
            })
            await context.unroute('**/backend/auth/dealer/ghl-backups/imports?**', failed)
            await page.getByRole('button', { name: 'Reintentar lotes', exact: true }).click()
            await expect(page.locator('.ghl-import-batch')).toHaveCount(1)
            const backups = await (await page.request.get(`${base}?dealerId=${qaDealer}`)).json(),
              original = backups.backups.find((b: any) => b.locationName.startsWith('APX-G01'))
            await page.getByLabel('Archivo guardado', { exact: true }).selectOption(original.id)
            await page.getByRole('button', { name: 'Validar importación QA', exact: true }).click()
            await expect(page.locator('.ghl-import-preview')).toContainText('Registros rechazados')
            await expect(
              page.getByRole('button', { name: 'Revisar y confirmar importación', exact: true }),
            ).toBeDisabled()
            await page.locator('.ghl-import-preview .ghl-backup-error').scrollIntoViewIfNeeded()
            await page.screenshot({
              path: 'output/evidence/apx-g02-rechazos-previos-local-2026-12-29.png',
              fullPage: true,
            })
          }
        } finally {
          await closeContext(context)
        }
      }
  } finally {
    removeAdminSession(admin)
  }
})

test('APX-G02 permanent manager/advisor accounts: read-only manager, internal notices, advisor denial and unchanged originals', async ({
  browser,
}) => {
  test.setTimeout(180_000)
  const archive = demo(),
    before = fingerprint()
  const anonymous = await browser.newContext()
  try {
    expect((await anonymous.request.get(`${base}/imports?dealerId=${qaDealer}`)).status()).toBe(401)
  } finally {
    await anonymous.close()
  }
  for (const role of ['MANAGER', 'ADVISOR'] as const) {
    const context = await contextFor(browser, role, 'es', 390)
    try {
      const page = await signIn(context, role),
        api = page.request
      expect((await api.get(`${base}/imports?dealerId=${qaDealer}`)).status()).toBe(
        role === 'MANAGER' ? 200 : 403,
      )
      expect((await api.get(`${base}/imports?dealerId=${isolatedDealer}`)).status()).toBe(403)
      for (const path of [
        `${archive.backupId}/import-preview`,
        `${archive.backupId}/import`,
        `imports/${randomUUID()}/rollback`,
      ])
        expect(
          (
            await api.post(`${base}/${path}?dealerId=${qaDealer}`, {
              data: { confirm: true, checksum: archive.checksum },
            })
          ).status(),
        ).toBe(403)
      if (role === 'MANAGER') {
        await navigate(page, 'Configuración')
        await page.locator('.mobile-menu').click()
        await page.getByRole('button', { name: 'Respaldo GHL', exact: true }).click()
        await expect(page.locator('.ghl-import-batch')).toContainText('Importado')
        await expect(page.getByRole('button', { name: 'Validar importación QA' })).toHaveCount(0)
        await expect(page.getByRole('button', { name: 'Revertir este lote' })).toHaveCount(0)
        await page.locator('.ghl-import-panel').scrollIntoViewIfNeeded()
        await page.screenshot({
          path: 'output/evidence/apx-g02-gestor-consulta-local-2026-12-29.png',
          fullPage: true,
        })
        const notifications = await (
          await api.get(`${frontendUrl}/backend/auth/notifications`)
        ).json()
        expect(
          notifications.notifications.some(
            (n: any) => n.title === 'APX-G02 QA · importación conciliada',
          ),
        ).toBe(true)
        await page.locator('.mobile-menu').click()
        await page.locator('.configuration-back').click()
      }
      await navigate(page, 'Contactos')
      await page
        .getByRole('textbox', { name: 'Buscar contactos', exact: true })
        .fill('APX-G02 QA · contacto importado')
      await expect(
        page.getByRole('button', {
          name: 'Abrir ficha de APX-G02 QA · contacto importado',
          exact: true,
        }),
      ).toBeVisible()
      await page.screenshot({
        path: `output/evidence/apx-g02-contacto-${role.toLowerCase()}-local-2026-12-29.png`,
        fullPage: true,
      })
    } finally {
      await closeContext(context)
    }
  }
  expect(fingerprint()).toBe(before)
})
