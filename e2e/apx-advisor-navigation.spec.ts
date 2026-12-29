import { expect, test } from './fixtures'

test('advisor cannot reach settings through a restored section or the profile avatar', async ({
  page,
}, testInfo) => {
  await page.route('**/backend/auth/session', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        authenticated: true,
        user: {
          id: 'apx-advisor',
          email: 'advisor@qa.local',
          displayName: 'Asesora QA',
          accountType: 'user',
          dealerRole: 'advisor',
        },
      }),
    }),
  )
  await page.addInitScript(() =>
    sessionStorage.setItem('bdc-os:active-section:apx-advisor', 'Configuración'),
  )
  await page.goto('/')

  await expect(page.locator('.breadcrumb strong')).toHaveText('Inicio')
  await expect(
    page
      .getByRole('navigation', { name: 'Navegación principal' })
      .getByRole('button', { name: 'Configuración' }),
  ).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Perfil de Asesora QA' })).toHaveCount(0)
  await expect(page.locator('.top-avatar--static')).toHaveText('AQ')
  await expect(page.getByRole('button', { name: 'Cerrar sesión' })).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('apx-advisor-home.png'), fullPage: true })
})

test('dealer manager can still open settings from the profile avatar', async ({ page }) => {
  await page.route('**/backend/auth/session', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        authenticated: true,
        user: {
          id: 'apx-manager',
          email: 'manager@qa.local',
          displayName: 'Gestor QA',
          accountType: 'user',
          dealerRole: 'manager',
        },
      }),
    }),
  )
  await page.goto('/')

  await page.getByRole('button', { name: 'Perfil de Gestor QA' }).click()
  await expect(page.locator('.breadcrumb strong')).toHaveText('Configuración')
})
