import { expect, test, type Page } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { closeContext, contextFor, navigate, signIn } from './apx-q01.helpers'

const filesName = 'APX-G03 QA · archivos conservados'
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lRkAAAAASUVORK5CYII=',
  'base64',
)

async function openFiles(page: Page) {
  await navigate(page, 'Bandeja')
  await page.locator('.topbar .search input').fill('APX-G03 QA')
  await page.getByRole('button', { name: new RegExp(filesName) }).click()
  await expect(page.locator('.inbox-media-storage')).toHaveCount(2)
}
test.beforeAll(() => mkdirSync('output/evidence/inbox-layout-local', { recursive: true }))

test('inbox gives history the viewport and keeps details accessible at desktop, laptop, mobile and zoom widths', async ({
  browser,
}) => {
  const context = await contextFor(browser, 'MANAGER', 'es', 1440)
  try {
    const page = await signIn(context, 'MANAGER')
    await openFiles(page)
    const results: object[] = []
    for (const [width, height] of [
      [1917, 912],
      [1440, 900],
      [1534, 728],
      [960, 540],
      [390, 844],
      [320, 728],
    ]) {
      await page.setViewportSize({ width, height })
      const history = page.getByRole('region', { name: 'Historial de mensajes' })
      await expect(history).toBeVisible()
      await expect
        .poll(() =>
          page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
          ),
        )
        .toBeLessThanOrEqual(1)
      const metrics = await page.evaluate(() => {
        const box = (selector: string) => {
          const element = document.querySelector(selector) as HTMLElement
          const rect = element.getBoundingClientRect()
          return {
            height: Math.round(rect.height),
            y: Math.round(rect.y),
            bottom: Math.round(rect.bottom),
            client: element.clientHeight,
            scroll: element.scrollHeight,
            overflow: getComputedStyle(element).overflowY,
          }
        }
        return {
          width: innerWidth,
          height: innerHeight,
          history: box('.inbox-thread-messages'),
          parent: box('.inbox-thread-content'),
          composer: box('.inbox-reply-area'),
          thread: box('.inbox-thread-panel'),
          documentHeight: document.documentElement.scrollHeight,
        }
      })
      results.push(metrics)
      if (width === 1440) expect(metrics.history.height).toBeGreaterThanOrEqual(450)
      expect(metrics.parent.overflow).toBe('hidden')
      expect(metrics.composer.bottom).toBeLessThanOrEqual(height)
      expect(metrics.documentHeight).toBeLessThanOrEqual(height + 1)
      if (width === 960) {
        expect(metrics.history.scroll).toBeGreaterThan(metrics.history.client)
        await history.focus()
        await page.keyboard.press('Home')
        await expect.poll(() => history.evaluate((element) => element.scrollTop)).toBe(0)
        await page.keyboard.press('End')
        await expect.poll(() => history.evaluate((element) => element.scrollTop)).toBeGreaterThan(0)
      }
      if (width >= 1100) await expect(page.locator('.inbox-list-panel')).toBeVisible()
      else await expect(page.locator('.inbox-list-panel')).toBeHidden()
      await page.screenshot({ path: `output/evidence/inbox-layout-local/after-${width}.png` })
      const trigger = page.getByRole('button', { name: 'Detalles del contacto', exact: true })
      await trigger.click()
      await expect(page.locator('#inbox-contact-details')).toBeVisible()
      await expect(page.getByRole('combobox', { name: 'Asignar conversación' })).toBeEnabled()
      await page.screenshot({ path: `output/evidence/inbox-layout-local/details-${width}.png` })
      if (width === 1440) {
        await page.getByRole('button', { name: 'Revisar caso', exact: true }).click()
        await expect(page.getByRole('dialog').last()).toBeVisible()
        await page.screenshot({ path: 'output/evidence/inbox-layout-local/qualification-1440.png' })
        await page.keyboard.press('Escape')
        await expect(page.getByRole('dialog', { name: 'Detalles del contacto' })).toBeVisible()
      }
      if (width < 1600) {
        await expect(page.getByRole('dialog', { name: 'Detalles del contacto' })).toBeVisible()
        await page.keyboard.press('Shift+Tab')
        expect(
          await page
            .locator('#inbox-contact-details')
            .evaluate((element) => element.contains(document.activeElement)),
        ).toBe(true)
        await page.keyboard.press('Escape')
        await expect(trigger).toBeFocused()
      } else
        await page
          .locator('#inbox-contact-details')
          .getByRole('button', { name: 'Cerrar detalles del contacto' })
          .click()
      await expect(page.locator('#inbox-contact-details')).toHaveCount(0)
    }
    writeFileSync(
      'output/evidence/inbox-layout-local/layout-metrics.json',
      JSON.stringify(results, null, 2),
    )
  } finally {
    await closeContext(context)
  }
})

for (const width of [1440, 390])
  test(`inbox retains separate text and file drafts across conversations at ${width}`, async ({
    browser,
  }) => {
    const context = await contextFor(browser, 'ADVISOR', 'es', width)
    try {
      const page = await signIn(context, 'ADVISOR')
      await openFiles(page)
      const draft = page.locator('#inbox-reply-draft')
      await draft.fill('  English / Español\nBorrador privado A  ')
      await page
        .locator('.inbox-attachment-composer input[type=file]')
        .setInputFiles({ name: 'pendiente-A.png', mimeType: 'image/png', buffer: png })
      await page.getByRole('button', { name: 'Regresar a la bandeja', exact: true }).click()
      await page.getByRole('button', { name: /APX-G03 QA · WhatsApp/ }).click()
      await expect(draft).toHaveValue('')
      await expect(page.locator('.inbox-attachment-selection')).toHaveCount(0)
      await draft.fill('Borrador B')
      await page.getByRole('button', { name: 'Regresar a la bandeja', exact: true }).click()
      await page.getByRole('button', { name: new RegExp(filesName) }).click()
      await expect(draft).toHaveValue('  English / Español\nBorrador privado A  ')
      await expect(page.locator('.inbox-attachment-selection')).toContainText('pendiente-A.png')
      await page.getByRole('button', { name: 'Actualizar mensajes y entrega', exact: true }).click()
      await expect(draft).toHaveValue('  English / Español\nBorrador privado A  ')
      await page.getByRole('button', { name: 'Detalles del contacto', exact: true }).click()
      await expect(page.getByRole('combobox', { name: 'Asignar conversación' })).toBeDisabled()
      await page.keyboard.press('Escape')
      await page.getByRole('button', { name: 'Ampliar respuesta', exact: true }).click()
      await expect(draft).toHaveValue('  English / Español\nBorrador privado A  ')
      await page.getByRole('button', { name: 'Contraer respuesta', exact: true }).click()
      await page.getByRole('button', { name: 'Quitar', exact: true }).click()
      if (width === 1440) {
        await page
          .getByRole('button', { name: 'Ocultar lista de conversaciones', exact: true })
          .click()
        await expect(page.locator('.inbox-list-panel')).toBeHidden()
      } else {
        await page.setViewportSize({ width, height: 560 })
        await draft.focus()
        await expect(page.locator('.inbox-send-reply')).toBeInViewport()
      }
      await page.getByRole('button', { name: 'Regresar a la bandeja', exact: true }).click()
      await expect(page.locator('.inbox-list-panel')).toBeVisible()
      await navigate(page, 'Inicio')
      await openFiles(page)
      await expect(draft).toHaveValue('')
      await expect(page.locator('.inbox-attachment-selection')).toHaveCount(0)
    } finally {
      await closeContext(context)
    }
  })

test('inbox automatically previews images, offers audio on demand and recovers a history read error', async ({
  browser,
}) => {
  const context = await contextFor(browser, 'MANAGER', 'es', 390)
  try {
    const page = await signIn(context, 'MANAGER')
    await openFiles(page)
    const image = page.locator('.inbox-message').filter({ hasText: 'imagen-QA.png' })
    await expect(image.locator('img')).toBeVisible()
    await expect
      .poll(() =>
        image.locator('img').evaluate((element: HTMLImageElement) => element.naturalWidth),
      )
      .toBeGreaterThan(0)
    const audio = page.locator('.inbox-message').filter({ hasText: 'silencio-QA.ogg' })
    await audio.getByRole('button', { name: 'Ver', exact: true }).click()
    await expect(audio.locator('audio')).toBeVisible()
    expect(
      await audio.locator('audio').evaluate((element: HTMLAudioElement) => ({
        controls: element.controls,
        paused: element.paused,
        autoplay: element.autoplay,
      })),
    ).toEqual({ controls: true, paused: true, autoplay: false })
    await page.screenshot({ path: 'output/evidence/inbox-layout-local/previews-mobile.png' })
    await page.getByRole('button', { name: 'Regresar a la bandeja', exact: true }).click()
    await page.route(
      '**/backend/auth/contacts/*?dealerId=*',
      (route) =>
        route.fulfill({
          status: 503,
          contentType: 'application/json',
          json: { error: 'Historial temporalmente no disponible.' },
        }),
      { times: 1 },
    )
    await page.getByRole('button', { name: new RegExp(filesName) }).click()
    await expect(page.locator('.inbox-thread-message-state[role=alert]')).toBeVisible()
    await page.getByRole('button', { name: 'Reintentar', exact: true }).click()
    await expect(page.locator('.inbox-media-storage')).toHaveCount(2)
    await expect(page.locator('#inbox-reply-draft')).toBeVisible()
  } finally {
    await closeContext(context)
  }
})
