import { test, expect } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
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

const demo = () =>
  JSON.parse(
    execFileSync(process.execPath, ['scripts/seed-apx-g01-qa.cjs'], { encoding: 'utf8' }),
  ) as { backupId: string; checksum: string; records: number }
const base = `${frontendUrl}/backend/auth/dealer/ghl-backups`

test('APX-G01 administrator authority, manager read-only alerts, advisor denial and isolated restoration', async ({
  browser,
}) => {
  test.setTimeout(180_000)
  const archive = demo(),
    before = fingerprint(),
    admin = adminSession(),
    created: string[] = []
  const anonymous = await browser.newContext()
  try {
    expect((await anonymous.request.get(`${base}?dealerId=${qaDealer}`)).status()).toBe(401)
  } finally {
    await anonymous.close()
  }
  const context = await contextFor(browser, 'ADMIN', 'es', 1440, admin)
  try {
    const page = await signIn(context, 'ADMIN'),
      response = await page.request.get(`${base}/${archive.backupId}/download?dealerId=${qaDealer}`)
    expect(response.status()).toBe(200)
    expect(response.headers()['cache-control']).toBe('no-store')
    const bundle = await response.json()
    expect(bundle.collections.messages.records.map((record: any) => record.data.body)).toEqual([
      'Nuevo · mensaje original del cliente',
      'Guardar · borrador original del asesor',
    ])
    const repeat = await page.request.post(`${base}?dealerId=${qaDealer}`, { data: bundle })
    expect(repeat.status()).toBe(200)
    expect((await repeat.json()).backup.id).toBe(archive.backupId)
    for (const mutate of [
      (v: any) => {
        v.dealerId = isolatedDealer
      },
      (v: any) => {
        v.collections.messages.records[0].locationId = 'foreign'
      },
      (v: any) => {
        v.collections.contacts.sourceTotal = 9
      },
      (v: any) => {
        v.collections.messages.records[1].id = v.collections.messages.records[0].id
      },
      (v: any) => {
        v.collections.workflows.records[0].data.access_token = 'QA-secret-never-store'
      },
    ]) {
      const value = structuredClone(bundle)
      mutate(value)
      expect(
        (await page.request.post(`${base}?dealerId=${qaDealer}`, { data: value })).status(),
      ).toBe(400)
    }
    expect(
      (
        await page.request.get(`${base}/${archive.backupId}/download?dealerId=${isolatedDealer}`)
      ).status(),
    ).toBe(404)
    expect(
      (
        await page.request.post(`${base}/${archive.backupId}/restore-check?dealerId=${qaDealer}`, {
          data: { confirm: false },
        })
      ).status(),
    ).toBe(400)
    const restored = await page.request.post(
      `${base}/${archive.backupId}/restore-check?dealerId=${qaDealer}`,
      { data: { confirm: true } },
    )
    expect(restored.status()).toBe(200)
    const proof = await restored.json()
    expect(proof).toMatchObject({
      checksum: archive.checksum,
      totalRecords: 13,
      operationalRecordWrites: 0,
      managerNotificationRecorded: true,
      destination: 'isolated_archive',
    })
    expect(proof.idMap.messages).toEqual(['g01-in', 'g01-out'])
    expect(
      (
        await (
          await page.request.post(
            `${base}/${archive.backupId}/restore-check?dealerId=${qaDealer}`,
            { data: { confirm: true } },
          )
        ).json()
      ).id,
    ).toBe(proof.id)
    const partial = structuredClone(bundle)
    partial.capturedAt = '2026-12-28T16:01:00.000Z'
    partial.collections.pages = {
      ...partial.collections.pages,
      status: 'unavailable',
      sourceTotal: null,
      records: [],
    }
    const saved = await page.request.post(`${base}?dealerId=${qaDealer}`, { data: partial })
    expect(saved.status()).toBe(201)
    const item = (await saved.json()).backup
    created.push(item.id)
    expect(item.inventory.complete).toBe(false)
    database(
      `;(async () => {
  const p =
    require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool()
  try {
    await p.query(
      "UPDATE public.ghl_backups SET bundle=jsonb_set(bundle,'{locationName}',$3::jsonb) WHERE id=$1 AND tenant_id=$2",
      [
        '${item.id}',
        '${qaDealer}',
        JSON.stringify('changed temporary archive'),
      ],
    )
  } finally {
    await p.end()
  }
})().catch((e) => {
  console.error(e.message)
  process.exit(1)
})
`,
    )
    expect(
      (
        await page.request.post(`${base}/${item.id}/restore-check?dealerId=${qaDealer}`, {
          data: { confirm: true },
        })
      ).status(),
    ).toBe(409)
    expect(
      (await page.request.get(`${base}/${item.id}/download?dealerId=${qaDealer}`)).status(),
    ).toBe(409)
    writeFileSync(
      'output/evidence/apx-g01-restauracion-aislada-local-2026-12-28.json',
      JSON.stringify(proof, null, 2),
    )
  } finally {
    await closeContext(context)
    removeAdminSession(admin)
    if (created.length)
      database(
        `;(async () => {
  const p =
    require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool()
  try {
    for (const id of ${JSON.stringify(created)}) {
      await p.query(
        'DELETE FROM public.crm_notifications WHERE tenant_id=$1 AND automation_reference_id LIKE $2',
        ['${qaDealer}', 'apx-g01-qa:' + id + ':%'],
      )
      await p.query('DELETE FROM public.ghl_backups WHERE id=$1 AND tenant_id=$2', [
        id,
        '${qaDealer}',
      ])
    }
  } finally {
    await p.end()
  }
})().catch((e) => {
  console.error(e.message)
  process.exit(1)
})
`,
      )
  }
  for (const role of ['MANAGER', 'ADVISOR'] as const) {
    const qa = await contextFor(browser, role, 'es', 390)
    try {
      const page = await signIn(qa, role),
        list = await page.request.get(`${base}?dealerId=${qaDealer}`)
      expect(list.status()).toBe(role === 'MANAGER' ? 200 : 403)
      if (role === 'MANAGER') {
        const body = await list.json()
        expect(body.canManage).toBe(false)
        expect(JSON.stringify(body)).not.toContain('mensaje original del cliente')
      }
      expect((await page.request.get(`${base}?dealerId=${isolatedDealer}`)).status()).toBe(403)
      expect(
        (
          await page.request.get(`${base}/${archive.backupId}/download?dealerId=${qaDealer}`)
        ).status(),
      ).toBe(403)
      expect((await page.request.post(`${base}?dealerId=${qaDealer}`, { data: {} })).status()).toBe(
        403,
      )
      expect(
        (
          await page.request.post(
            `${base}/${archive.backupId}/restore-check?dealerId=${qaDealer}`,
            { data: { confirm: true } },
          )
        ).status(),
      ).toBe(403)
      const notifications = (
        await (await page.request.get(`${frontendUrl}/backend/auth/notifications`)).json()
      ).notifications.filter((item: any) => item.title.startsWith('APX-G01 QA'))
      if (role === 'MANAGER')
        expect(notifications.map((item: any) => item.title)).toEqual(
          expect.arrayContaining([
            'APX-G01 QA · respaldo preparado',
            'APX-G01 QA · ensayo aislado verificado',
          ]),
        )
      else expect(notifications).toHaveLength(0)
    } finally {
      await closeContext(qa)
    }
  }
  expect(fingerprint()).toBe(before)
})

test('APX-G01 Chrome administrator desktop/mobile ES/EN: download, idempotent upload, explicit restore and persistence', async ({
  browser,
}) => {
  test.setTimeout(240_000)
  const archive = demo(),
    before = fingerprint(),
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
          await expect(page.locator('.ghl-backup-table tbody tr')).toHaveCount(12)
          expect(
            await page.evaluate(
              () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
            ),
          ).toBeLessThanOrEqual(1)
          await page.screenshot({
            path: `output/evidence/apx-g01-admin-${language}-${width}-resumen-local-2026-12-28.png`,
            fullPage: true,
          })
          await page.locator('.ghl-backup-table').scrollIntoViewIfNeeded()
          await page.screenshot({
            path: `output/evidence/apx-g01-admin-${language}-${width}-inventario-local-2026-12-28.png`,
            fullPage: true,
          })
          const downloadEvent = page.waitForEvent('download')
          await page
            .getByRole('button', {
              name: language === 'en' ? 'Download archive' : 'Descargar respaldo',
              exact: true,
            })
            .click()
          const download = await downloadEvent
          const file = `tmp/apxg01/download-${language}-${width}.json`
          await download.saveAs(file)
          const original = JSON.parse(readFileSync(file, 'utf8'))
          expect(original.collections.messages.records[1].data.body).toBe(
            'Guardar · borrador original del asesor',
          )
          await page
            .getByLabel(language === 'en' ? 'QA backup file' : 'Archivo de respaldo QA', {
              exact: true,
            })
            .setInputFiles(file)
          await page
            .getByRole('button', {
              name: language === 'en' ? 'Save QA archive' : 'Guardar respaldo QA',
              exact: true,
            })
            .click()
          await expect(
            page
              .getByRole('status')
              .filter({ hasText: language === 'en' ? 'already exists' : 'ya existe' }),
          ).toBeVisible()
          await page
            .getByRole('button', {
              name:
                language === 'en' ? 'Rehearse isolated restore' : 'Ensayar restauración aislada',
              exact: true,
            })
            .click()
          const dialog = page.getByRole('alertdialog')
          await expect(dialog).toBeVisible()
          await page.keyboard.press('Escape')
          await expect(dialog).toHaveCount(0)
          await page
            .getByRole('button', {
              name:
                language === 'en' ? 'Rehearse isolated restore' : 'Ensayar restauración aislada',
              exact: true,
            })
            .click()
          await page.screenshot({
            path: `output/evidence/apx-g01-admin-${language}-${width}-confirmacion-local-2026-12-28.png`,
            fullPage: true,
          })
          await dialog
            .getByRole('button', {
              name: language === 'en' ? 'Confirm isolated rehearsal' : 'Confirmar ensayo aislado',
              exact: true,
            })
            .click()
          await expect(
            page.getByRole('status').filter({
              hasText:
                language === 'en' ? 'Isolated restore verified' : 'Restauración aislada verificada',
            }),
          ).toBeVisible()
          await expect(page.locator('.ghl-backup-ids')).toContainText('g01-in')
          await page.locator('.ghl-backup-notice').last().scrollIntoViewIfNeeded()
          await page.screenshot({
            path: `output/evidence/apx-g01-admin-${language}-${width}-restauracion-local-2026-12-28.png`,
            fullPage: true,
          })
          await page.reload()
          await page.locator('.app-shell').waitFor()
          await openBackup(page, language)
          await page
            .getByLabel(language === 'en' ? 'Saved archive' : 'Archivo guardado', { exact: true })
            .selectOption(archive.backupId)
          await expect(page.locator('.ghl-backup-facts')).not.toContainText(
            language === 'en' ? 'Pending' : 'Pendiente',
          )
        } finally {
          await closeContext(context)
        }
      }
  } finally {
    removeAdminSession(admin)
  }
  expect(fingerprint()).toBe(before)
})

test('APX-G01 manager read-only status and durable notices; recoverable empty/error/loading states', async ({
  browser,
}) => {
  test.setTimeout(180_000)
  demo()
  const before = fingerprint()
  for (const language of ['es', 'en'] as const) {
    const context = await contextFor(browser, 'MANAGER', language, 390)
    try {
      const page = await signIn(context, 'MANAGER')
      await navigate(page, language === 'en' ? 'Settings' : 'Configuración')
      await page.locator('.mobile-menu').click()
      await page
        .getByRole('button', {
          name: language === 'en' ? 'GHL backups' : 'Respaldo GHL',
          exact: true,
        })
        .click()
      await expect(page.locator('.ghl-backup-table tbody tr')).toHaveCount(12)
      await expect(page.locator('.ghl-backup-upload')).toHaveCount(0)
      await expect(page.locator('.ghl-backup-actions')).toHaveCount(0)
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        ),
      ).toBeLessThanOrEqual(1)
      await page.screenshot({
        path: `output/evidence/apx-g01-gestor-consulta-${language}-movil-local-2026-12-28.png`,
        fullPage: true,
      })
      await page.getByRole('button', { name: /^Notificaciones/ }).click()
      await expect(page.locator('.notification-popover')).toContainText(
        'APX-G01 QA · respaldo preparado',
      )
      await page.screenshot({
        path: `output/evidence/apx-g01-gestor-avisos-${language}-movil-local-2026-12-28.png`,
        fullPage: true,
      })
    } finally {
      await closeContext(context)
    }
  }
  for (const state of ['empty', 'error', 'loading'] as const) {
    const context = await contextFor(browser, 'MANAGER', 'es', 390)
    let release = () => {}
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    const handler: Parameters<typeof context.route>[1] = async (route) => {
      if (route.request().method() !== 'GET') return route.fallback()
      if (state === 'loading') await gate
      await route.fulfill({
        status: state === 'error' ? 503 : 200,
        contentType: 'application/json',
        body: JSON.stringify(
          state === 'error' ? { error: 'Consulta QA interrumpida.' } : { backups: [] },
        ),
      })
    }
    try {
      await context.route('**/backend/auth/dealer/ghl-backups?**', handler)
      const page = await signIn(context, 'MANAGER')
      await navigate(page, 'Configuración')
      await page.locator('.mobile-menu').click()
      await page.getByRole('button', { name: 'Respaldo GHL', exact: true }).click()
      if (state === 'empty')
        await expect(
          page.getByText('Aún no hay respaldos guardados', { exact: true }),
        ).toBeVisible()
      if (state === 'error')
        await expect(
          page.getByRole('button', { name: 'Reintentar respaldos', exact: true }),
        ).toBeVisible()
      if (state === 'loading')
        await expect(page.getByText('Cargando respaldos…', { exact: true })).toBeVisible()
      await page.screenshot({
        path: `output/evidence/apx-g01-${state}-movil-local-2026-12-28.png`,
        fullPage: true,
      })
      if (state === 'error') {
        await context.unroute('**/backend/auth/dealer/ghl-backups?**', handler)
        await page.getByRole('button', { name: 'Reintentar respaldos', exact: true }).click()
        await expect(page.locator('.ghl-backup-table tbody tr')).toHaveCount(12)
      }
    } finally {
      release()
      await closeContext(context)
    }
  }
  expect(fingerprint()).toBe(before)
})
