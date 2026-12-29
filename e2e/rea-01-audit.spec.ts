import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { test, expect, type Page } from './fixtures'

const evidenceDirectory = join(process.cwd(), 'output', 'evidence')
mkdirSync(evidenceDirectory, { recursive: true })

const adminUser = {
  id: 'rea-admin-local',
  email: 'admin@rea.local',
  displayName: 'Admin REA local',
  accountType: 'admin',
}
const dealerUser = {
  id: 'rea-dealer-local',
  email: 'dealer@rea.local',
  displayName: 'Dealer REA local',
  accountType: 'user',
}

async function stubBackendFallback(page: Page) {
  await page.route('**/backend/**', (route) =>
    route.fulfill({
      status: 404,
      contentType: 'application/json',
      body: JSON.stringify({ error: 'Ruta no simulada en REA-01.' }),
    }),
  )
  await page.route('**/backend/auth/notifications', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ notifications: [] }),
    }),
  )
  await page.route('**/backend/auth/logout', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ ok: true }),
    }),
  )
}

function captureApiResponses(page: Page) {
  const responses: Array<{ method: string; path: string; status: number }> = []
  page.on('response', (response) => {
    const url = new URL(response.url())
    if (url.pathname.startsWith('/backend/'))
      responses.push({
        method: response.request().method(),
        path: url.pathname,
        status: response.status(),
      })
  })
  return responses
}

test('REA-01: una sesión expirada antes de abrir la app muestra el login', async ({ page }) => {
  await stubBackendFallback(page)
  const responses = captureApiResponses(page)
  await page.route('**/backend/auth/session', (route) =>
    route.fulfill({
      status: 401,
      contentType: 'application/json',
      body: JSON.stringify({ error: 'La sesión expiró.' }),
    }),
  )

  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Inicia sesión' })).toBeVisible()
  await expect(page.locator('.app-shell')).toHaveCount(0)
  expect(responses).toContainEqual({ method: 'GET', path: '/backend/auth/session', status: 401 })
  await page.screenshot({
    path: join(evidenceDirectory, 'rea-01-sesion-expirada-local-2026-12-07.png'),
    fullPage: true,
  })
})

test('REA-01: un error temporal al revisar sesión conserva el mensaje de recuperación', async ({
  page,
}) => {
  await stubBackendFallback(page)
  const responses = captureApiResponses(page)
  await page.route('**/backend/auth/session', (route) =>
    route.fulfill({
      status: 503,
      contentType: 'application/json',
      body: JSON.stringify({ error: 'Servicio local no disponible.' }),
    }),
  )

  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Inicia sesión' })).toBeVisible()
  await expect(page.getByRole('alert')).toContainText(
    'No pudimos conectar con el servicio de acceso.',
  )
  expect(responses).toContainEqual({ method: 'GET', path: '/backend/auth/session', status: 503 })
  await page.screenshot({
    path: join(evidenceDirectory, 'rea-01-error-servicio-sesion-local-2026-12-07.png'),
    fullPage: true,
  })
})

test('REA-01: el error 503 del directorio Admin ofrece reintento y se recupera', async ({
  page,
}) => {
  await stubBackendFallback(page)
  const responses = captureApiResponses(page)
  let dealerRequests = 0
  await page.route('**/backend/auth/session', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ authenticated: true, user: adminUser }),
    }),
  )
  await page.route('**/backend/auth/admin/dealers', (route) => {
    dealerRequests++
    return dealerRequests === 1
      ? route.fulfill({
          status: 503,
          contentType: 'application/json',
          body: JSON.stringify({ error: 'Directorio local temporalmente no disponible.' }),
        })
      : route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ dealers: [] }),
        })
  })

  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Administración de dealers' })).toBeVisible()
  await expect(page.getByRole('alert')).toContainText(
    'Directorio local temporalmente no disponible.',
  )
  await page.screenshot({
    path: join(evidenceDirectory, 'rea-01-error-admin-local-2026-12-07.png'),
    fullPage: true,
  })
  await page.getByRole('button', { name: 'Reintentar' }).click()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(page.getByText('Aún no hay dealers registrados.')).toBeVisible()
  expect(dealerRequests).toBe(2)
  expect(responses).toContainEqual({
    method: 'GET',
    path: '/backend/auth/admin/dealers',
    status: 503,
  })
  expect(responses).toContainEqual({
    method: 'GET',
    path: '/backend/auth/admin/dealers',
    status: 200,
  })
})

test('REA-01: 401 durante la sesión cierra el shell y devuelve al login', async ({ page }) => {
  await stubBackendFallback(page)
  const responses = captureApiResponses(page)
  let contactRequests = 0
  await page.route('**/backend/auth/session', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ authenticated: true, user: dealerUser }),
    }),
  )
  await page.route('**/backend/auth/dashboard**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        metrics: {
          unreadConversations: 0,
          newContacts: 0,
          activeOpportunities: 0,
          pipelineValueCents: '0',
        },
        attention: [],
        activities: [],
      }),
    }),
  )
  await page.route('**/backend/auth/contacts**', (route) => {
    const pathname = new URL(route.request().url()).pathname
    if (pathname.endsWith('/contacts/dealers'))
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ dealers: [{ id: 'dealer-rea-local', name: 'Dealer REA local' }] }),
      })
    contactRequests++
    return contactRequests === 1
      ? route.fulfill({
          status: 401,
          contentType: 'application/json',
          body: JSON.stringify({ error: 'La sesión expiró.' }),
        })
      : route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ contacts: [], total: 0, limit: 25, offset: 0 }),
        })
  })

  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Resumen de hoy' })).toBeVisible()
  await page.locator('.sidebar .nav-item').filter({ hasText: 'Contactos' }).click()
  await expect(page.getByRole('heading', { name: 'Inicia sesión' })).toBeVisible()
  await expect(page.getByRole('alert')).toContainText('Tu sesión expiró. Inicia sesión nuevamente.')
  await expect(page.locator('.app-shell')).toHaveCount(0)
  await page.screenshot({
    path: join(evidenceDirectory, 'rea-01-401-durante-sesion-dealer-local-2026-12-07.png'),
    fullPage: true,
  })
  expect(contactRequests).toBe(1)
  expect(responses).toContainEqual({ method: 'GET', path: '/backend/auth/contacts', status: 401 })
  expect(responses).toContainEqual({ method: 'POST', path: '/backend/auth/logout', status: 200 })
})

test('REA-01: el dealer no conserva una sección Admin guardada ni ve su navegación', async ({
  page,
}) => {
  await stubBackendFallback(page)
  const responses = captureApiResponses(page)
  await page.addInitScript(() =>
    window.sessionStorage.setItem('bdc-os:active-section:rea-dealer-local', 'Usuarios'),
  )
  await page.route('**/backend/auth/session', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ authenticated: true, user: dealerUser }),
    }),
  )
  await page.route('**/backend/auth/contacts/dealers', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ dealers: [{ id: 'dealer-rea-local', name: 'Dealer REA local' }] }),
    }),
  )
  await page.route('**/backend/auth/dashboard**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        metrics: {
          unreadConversations: 0,
          newContacts: 0,
          activeOpportunities: 0,
          pipelineValueCents: '0',
        },
        attention: [],
        activities: [],
      }),
    }),
  )

  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Resumen de hoy' })).toBeVisible()
  expect(responses.filter((response) => response.status === 404)).toEqual([])
  await expect(page.getByRole('button', { name: 'Usuarios' })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Usuarios de la plataforma' })).toHaveCount(0)
  const normalizedSection = await page.evaluate(() =>
    window.sessionStorage.getItem('bdc-os:active-section:rea-dealer-local'),
  )
  expect(normalizedSection).toBe('Inicio')
  await page.screenshot({
    path: join(evidenceDirectory, 'rea-01-navegacion-dealer-local-2026-12-07.png'),
    fullPage: true,
  })
})
