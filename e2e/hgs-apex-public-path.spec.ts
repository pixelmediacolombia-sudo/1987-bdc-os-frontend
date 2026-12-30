import { expect, test } from '@playwright/test'
import {
  adminSession,
  closeContext,
  contextFor,
  credentials,
  removeAdminSession,
  type QaRole,
} from './apx-q01.helpers'
import { backendUrl, frontendUrl } from './local-target'

test('the canonical public path serves assets, preserves invite parameters and keeps API routes', async ({
  page,
  request,
}) => {
  const canonical = await request.get(`${backendUrl}/hgs-apex?invite=synthetic`, {
    maxRedirects: 0,
  })
  expect(canonical.status()).toBe(308)
  expect(canonical.headers().location).toBe('/hgs-apex/?invite=synthetic')
  const session = page.waitForResponse(
    (response) => response.url() === `${backendUrl}/auth/session`,
  )
  await page.goto(`${backendUrl}/hgs-apex/`)
  expect((await session).status()).toBe(401)
  await expect(page.getByRole('heading', { name: 'Inicia sesión' })).toBeVisible()
  const logo = page.locator('.login-brand img')
  await expect(logo).toHaveAttribute('src', '/hgs-apex/hgs-apex-dark.svg')
  await expect
    .poll(() => logo.evaluate((image: HTMLImageElement) => image.naturalWidth))
    .toBeGreaterThan(0)
  const scripts = await page
    .locator('script[src]')
    .evaluateAll((nodes) => nodes.map((node) => (node as HTMLScriptElement).src))
  expect(scripts.length).toBeGreaterThan(0)
  for (const url of scripts) {
    expect(new URL(url).pathname).toMatch(/^\/hgs-apex\/assets\//)
    const asset = await request.get(url)
    expect(asset.status()).toBe(200)
    expect(asset.headers()['content-type']).toContain('javascript')
  }
  expect((await request.get(`${backendUrl}/hgs-apex/assets/missing.js`)).status()).toBe(404)
  expect((await request.get(`${backendUrl}/health`)).status()).toBe(200)
  expect((await request.get(`${frontendUrl}/backend/auth/session`)).status()).toBe(401)
})

for (const role of ['ADMIN', 'MANAGER', 'ADVISOR'] as QaRole[]) {
  test(`existing ${role} account opens and reloads the public path without changing QA data`, async ({
    browser,
  }) => {
    test.setTimeout(60_000)
    const admin = role === 'ADMIN' ? adminSession() : undefined
    const context = await contextFor(browser, role, 'es', role === 'ADVISOR' ? 390 : 1440, admin)
    try {
      const page = await context.newPage()
      const pageErrors: string[] = []
      page.on('pageerror', (error) => pageErrors.push(error.message))
      await page.goto(`${backendUrl}/hgs-apex/`)
      if (role !== 'ADMIN') {
        const qa = credentials()
        await page
          .getByLabel('Correo electrónico', { exact: true })
          .fill(qa[`QA_META_${role}_EMAIL`])
        await page.getByLabel('Contraseña', { exact: true }).fill(qa[`QA_META_${role}_PASSWORD`])
        const login = page.waitForResponse(
          (response) => response.url() === `${backendUrl}/auth/login`,
        )
        await page.getByRole('button', { name: 'Entrar', exact: true }).click()
        expect((await login).status()).toBe(200)
      }
      await expect(page.locator('.app-shell')).toBeVisible()
      await page.reload()
      await expect(page.locator('.app-shell')).toBeVisible()
      expect(new URL(page.url()).pathname).toBe('/hgs-apex/')
      expect(pageErrors).toEqual([])
      if (role !== 'ADMIN') {
        expect((await context.request.post(`${backendUrl}/auth/logout`)).status()).toBe(200)
      }
    } finally {
      await closeContext(context)
      if (admin) removeAdminSession(admin)
    }
  })
}
