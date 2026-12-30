import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test'
import { createRequire } from 'node:module'
import { randomUUID } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { closeContext, contextFor, navigate, qaDealer, signIn } from './apx-q01.helpers'

const qa = createRequire(import.meta.url)('../scripts/apx-p01-qa-fixture.cjs')
const toastQa = createRequire(import.meta.url)('../scripts/apx-p01-toast-fixture.cjs')
const base = '/backend/auth/dealer/pilot-rehearsals'
type Role = 'admin' | 'manager' | 'advisor'

async function sessionContext(browser: Browser, fixture: any, role: Role, language = 'es') {
  const session = fixture.sessions[role]
  return contextFor(browser, 'ADMIN', language as 'es' | 'en', language === 'es' ? 1440 : 390, {
    id: session.userId,
    token: session.token,
    hash: session.hash,
  })
}

async function openPanel(page: Page, role: 'admin' | 'manager', en: boolean) {
  if (role === 'admin') {
    await navigate(page, 'Dealers')
    await page
      .getByRole('textbox', { name: /^(Buscar dealer o ID|Search dealers or ID)$/ })
      .fill('HGS Apex · DEMO QA permanente')
    await page
      .getByRole('button', { name: /^(Ver|View) dealer HGS Apex · DEMO QA permanente$/ })
      .click()
    await page
      .getByRole('tab', { name: en ? 'Integrated pilot' : 'Piloto integral', exact: true })
      .click()
  } else {
    await navigate(page, en ? 'Settings' : 'Configuración')
    await navigate(page, en ? 'GHL backups' : 'Respaldo GHL')
  }
  const panel = page.locator('.pilot-rehearsal')
  await expect(panel).toBeVisible()
  while (await page.locator('.notification-toast-dismiss').count())
    await page.locator('.notification-toast-dismiss').first().click()
  return panel
}

async function api(context: BrowserContext, fixture: any, path = '', body?: unknown) {
  const response = await context.request.fetch(`${base}${path}?dealerId=${qaDealer}`, {
    method: body ? 'POST' : 'GET',
    headers: { cookie: `bdc_os_session=${fixture.sessions.admin.token}` },
    ...(body ? { data: body } : {}),
  })
  expect(response.status()).toBe(200)
  return response.json()
}

async function prepared(context: BrowserContext, fixture: any, returned = false) {
  const result = await api(context, fixture, '/prepare', {
    caseKey: fixture.caseKey,
    title: fixture.title,
    confirm: true,
  })
  if (returned) {
    for (const action of ['verify', 'return']) {
      const details = await api(context, fixture, `/${result.id}`)
      await api(context, fixture, `/${result.id}/${action}`, {
        expectedVersion: details.version,
        expectedFingerprint: details.fingerprint,
        note: 'Chrome QA: comprobación del expediente local sin corte ni entrega real.',
        confirm: true,
      })
    }
  }
  return result.id as string
}

for (const role of ['admin', 'manager'] as const) {
  for (const language of ['es', 'en'] as const) {
    test(`APX-P01 ${role} ${language}: native journey, four gates and local dossier closure`, async ({
      browser,
    }) => {
      test.setTimeout(150000)
      const fixture = qa.create()
      const context = await sessionContext(browser, fixture, role, language)
      const en = language === 'en'
      const t = (es: string, english: string) => (en ? english : es)
      let id = ''
      await context.route('**/backend/auth/dealer/pilot-rehearsals**', (route) => {
        const request = route.request()
        if (request.method() === 'GET') return route.continue()
        if (role !== 'admin') return route.abort()
        if (new URL(request.url()).pathname.endsWith('/prepare'))
          return request.postDataJSON().caseKey === fixture.caseKey
            ? route.continue()
            : route.abort()
        return id && request.url().includes(`/${id}/`) ? route.continue() : route.abort()
      })
      try {
        if (role === 'manager') id = await prepared(context, fixture, true)
        const page = await signIn(context, 'ADMIN')
        const panel = await openPanel(page, role, en)
        if (role === 'admin') {
          await panel.getByLabel(t('Clave del caso QA', 'QA case key')).fill(fixture.caseKey)
          await panel.getByLabel(t('Nombre del caso QA', 'QA case name')).fill(fixture.title)
          const trigger = panel.getByRole('button', {
            name: t('Revisar preparación QA', 'Review QA preparation'),
          })
          await trigger.click()
          await page.keyboard.press('Escape')
          await expect(trigger).toBeFocused()
          await trigger.click()
          const dialog = page.locator('.pilot-dialog')
          await expect(
            dialog.getByRole('button', {
              name: t('Confirmar operación QA', 'Confirm QA operation'),
            }),
          ).toBeDisabled()
          const bounds = await dialog.locator('.pilot-check').evaluate((label) => {
            const box = label.querySelector('input')!.getBoundingClientRect()
            const text = label.querySelector('span')!.getBoundingClientRect()
            return { width: box.width, offset: Math.abs(box.top - text.top) }
          })
          expect(bounds.width).toBe(16)
          expect(bounds.offset).toBeLessThanOrEqual(3)
          await dialog.getByRole('checkbox').check()
          const result = page.waitForResponse(
            (response) =>
              response.url().includes('/pilot-rehearsals/prepare?') &&
              response.request().method() === 'POST',
          )
          await dialog
            .getByRole('button', { name: t('Confirmar operación QA', 'Confirm QA operation') })
            .click()
          id = (await (await result).json()).id
          await expect(dialog).not.toBeVisible()
          await expect(panel.locator('.pilot-records > details')).toHaveCount(20)
          await expect(
            panel.getByRole('button', { name: t('Registrar retorno QA', 'Record QA return') }),
          ).toBeDisabled()
          for (const action of ['verify', 'return']) {
            await panel
              .getByRole('button', {
                name:
                  action === 'verify'
                    ? t('Registrar conciliación QA', 'Record QA reconciliation')
                    : t('Registrar retorno QA', 'Record QA return'),
              })
              .click()
            await dialog
              .getByRole('textbox')
              .fill('Revisión Chrome QA: evidencia local sin operación con proveedores.')
            await dialog.getByRole('checkbox').check()
            await dialog
              .getByRole('button', { name: t('Confirmar operación QA', 'Confirm QA operation') })
              .click()
            await expect(dialog).not.toBeVisible()
          }
        } else {
          await panel
            .locator('.pilot-runs article')
            .filter({ hasText: fixture.caseKey })
            .getByRole('button', { name: t('Ver expediente', 'View dossier') })
            .click()
          await expect(panel.locator('.pilot-prepare')).toHaveCount(0)
          await expect(
            panel.getByRole('button', {
              name: t('Registrar conciliación QA', 'Record QA reconciliation'),
            }),
          ).toHaveCount(0)
        }
        await expect(panel.locator('.pilot-gates > article')).toHaveCount(4)
        await expect(panel.locator('.pilot-real-pending')).toHaveCount(4)
        await expect(panel.locator('.pilot-records > details')).toHaveCount(20)
        await expect(panel.locator('.pilot-history > li')).toHaveCount(3)
        await expect(panel.locator('.pilot-detail')).toContainText(
          t('Retorno QA registrado', 'QA return recorded'),
        )
        const details = await api(context, fixture, `/${id}`)
        expect(details.matched).toBe(true)
        expect(details.routesMatch).toBe(true)
        expect(details.productionReady).toBe(false)
        expect(details.realReturnProven).toBe(false)
        expect(details.realBlockers).toHaveLength(4)
        expect(details.checks.every((check: { passed: boolean }) => check.passed)).toBe(true)
        expect(details.safety).toMatchObject({
          outboundMessages: 0,
          providerReceipts: 0,
          automationEvents: 0,
          activeReminders: 0,
          signals: 1,
          unexpectedLinks: 0,
        })
        await panel.locator('.pilot-records > details').first().locator('summary').click()
        await panel.locator('.pilot-records').scrollIntoViewIfNeeded()
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
        ).toBeLessThanOrEqual(1)
        mkdirSync('output/evidence/apx-p01-local', { recursive: true })
        await page.screenshot({
          path: `output/evidence/apx-p01-local/${role}-${language}-records.png`,
        })
        await panel.locator('.pilot-gates').scrollIntoViewIfNeeded()
        await page.screenshot({
          path: `output/evidence/apx-p01-local/${role}-${language}-gates.png`,
        })
      } finally {
        await closeContext(context)
        qa.cleanup(fixture)
      }
    })
  }
}

test('APX-P01 advisor: no pilot tools, own native contact and reviewed qualification remain accessible', async ({
  browser,
}) => {
  const fixture = qa.create()
  const context = await sessionContext(browser, fixture, 'advisor')
  try {
    const id = await prepared(context, fixture)
    const details = await api(context, fixture, `/${id}`)
    expect((await context.request.get(`${base}?dealerId=${qaDealer}`)).status()).toBe(403)
    expect(
      (
        await context.request.get(
          `/backend/auth/contacts/${details.refs.contact}?dealerId=${qaDealer}`,
        )
      ).status(),
    ).toBe(200)
    const page = await signIn(context, 'ADMIN')
    await expect(
      page.locator('.sidebar nav').getByRole('button', { name: 'Configuración', exact: true }),
    ).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Respaldo GHL', exact: true })).toHaveCount(0)
    await expect(page.locator('.pilot-rehearsal')).toHaveCount(0)
  } finally {
    await closeContext(context)
    qa.cleanup(fixture)
  }
})

for (const role of ['admin', 'manager'] as const) {
  test(`APX-P01 ${role}: permanent dossier stays visible and unchanged`, async ({ browser }) => {
    const fixture = qa.create()
    const context = await sessionContext(browser, fixture, role)
    try {
      const list = await api(context, fixture)
      const item = list.items.find((row: { caseKey: string }) => row.caseKey === 'qa-p01-permanent')
      expect(item).toBeTruthy()
      const before = await api(context, fixture, `/${item.id}`)
      const page = await signIn(context, 'ADMIN')
      const panel = await openPanel(page, role, false)
      await panel
        .locator('.pilot-runs article')
        .filter({ hasText: 'qa-p01-permanent' })
        .getByRole('button', { name: 'Ver expediente' })
        .click()
      await expect(panel.locator('.pilot-history > li')).toHaveCount(3)
      await expect(panel.locator('.pilot-detail')).toContainText('Retorno QA registrado')
      await panel.locator('.pilot-detail').scrollIntoViewIfNeeded()
      mkdirSync('output/evidence/apx-p01-local', { recursive: true })
      await page.screenshot({ path: `output/evidence/apx-p01-local/${role}-permanent.png` })
      expect(await api(context, fixture, `/${item.id}`)).toEqual(before)
    } finally {
      await closeContext(context)
      qa.cleanup(fixture)
    }
  })
}

for (const role of ['admin', 'manager', 'advisor'] as const) {
  test(`notification toast ${role}: pending on entry, automatic arrival and reload deduplication without list filtering`, async ({
    browser,
  }) => {
    test.setTimeout(90000)
    const fixture = qa.create()
    const context = await sessionContext(browser, fixture, role, role === 'advisor' ? 'en' : 'es')
    const prefix = `qa-p01-toast-${randomUUID()}`
    try {
      toastQa.add(fixture.sessions[role].userId, prefix, 'pending')
      const page = await signIn(context, 'ADMIN')
      const pending = page.locator('.notification-toast').filter({ hasText: prefix + ':pending' })
      await expect(pending).toBeVisible()
      await pending
        .getByRole('button', { name: /^(Descartar aviso|Dismiss notification)$/ })
        .click()
      const bell = page.locator('.notification-trigger')
      await expect(bell).toHaveAttribute('aria-expanded', 'false')
      toastQa.add(fixture.sessions[role].userId, prefix, 'arrival')
      const arrival = page.locator('.notification-toast').filter({ hasText: prefix + ':arrival' })
      await expect(arrival).toBeVisible({ timeout: 12000 })
      await expect(bell).toHaveAttribute('aria-expanded', 'false')
      mkdirSync('output/evidence/apx-p01-local', { recursive: true })
      await page.screenshot({ path: `output/evidence/apx-p01-local/${role}-automatic-toast.png` })
      await arrival
        .getByRole('button', { name: /^(Descartar aviso|Dismiss notification)$/ })
        .click()
      const list = (await (await context.request.get('/backend/auth/notifications')).json())
        .notifications
      const own = list.filter((row: { title: string }) => row.title.startsWith(prefix))
      expect(own).toHaveLength(2)
      expect(own.every((row: { readAt: null }) => row.readAt === null)).toBe(true)
      await page.reload()
      await expect(page.locator('.app-shell')).toBeVisible()
      await expect(bell).toBeVisible()
      await expect(page.locator('.notification-toast').filter({ hasText: prefix })).toHaveCount(0)
    } finally {
      await closeContext(context)
      toastQa.cleanup(prefix)
      qa.cleanup(fixture)
    }
  })
}

test('APX-P01 manager receives an automatic toast from a real preparation request', async ({
  browser,
}) => {
  test.setTimeout(60000)
  const fixture = qa.create()
  const context = await sessionContext(browser, fixture, 'manager')
  try {
    const page = await signIn(context, 'ADMIN')
    await expect(page.locator('.notification-trigger')).toBeVisible()
    const before = (await (await context.request.get('/backend/auth/notifications')).json())
      .notifications
    await expect(page.locator('.notification-toast')).toHaveCount(
      Math.min(3, before.filter((row: { readAt: string | null }) => !row.readAt).length),
    )
    // Discard only browser toasts; this does not read or mutate the existing QA notices.
    while (await page.locator('.notification-toast-dismiss').count())
      await page.locator('.notification-toast-dismiss').first().click()
    await prepared(context, fixture)
    const toast = page
      .locator('.notification-toast')
      .filter({ hasText: 'APX-P01 QA · piloto integral' })
    await expect(toast).toBeVisible({ timeout: 12000 })
    await expect(page.locator('.notification-trigger')).toHaveAttribute('aria-expanded', 'false')
    const after = (await (await context.request.get('/backend/auth/notifications')).json())
      .notifications
    const added = after.filter(
      (row: { id: string }) => !before.some((old: { id: string }) => old.id === row.id),
    )
    expect(added).toHaveLength(1)
    expect(added[0].readAt).toBeNull()
  } finally {
    await closeContext(context)
    qa.cleanup(fixture)
  }
})
