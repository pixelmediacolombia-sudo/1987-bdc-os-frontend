import { expect, test } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import {
  closeContext,
  contextFor,
  database,
  isolatedDealer,
  qaDealer,
  signIn,
} from './apx-q01.helpers'

function fixture(role: 'MANAGER' | 'ADVISOR', prefix: string) {
  const email = role === 'MANAGER' ? 'qa.meta.gestor@hgs.test' : 'qa.meta.asesor@hgs.test'
  return JSON.parse(
    database(`;(async () => {
  const p =
    require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool()
  try {
    const users = (
      await p.query('SELECT id::text,email FROM public.app_users WHERE email=ANY($1::text[])', [
        ['qa.meta.gestor@hgs.test', 'qa.meta.asesor@hgs.test'],
      ])
    ).rows
    const owner = users.find((u) => u.email === ${JSON.stringify(email)}),
      other = users.find((u) => u.email !== ${JSON.stringify(email)})
    if (!owner || !other) throw new Error('Permanent QA users required')
    const originals = (
      await p.query(
        'SELECT id::text,to_jsonb(n) AS data FROM public.crm_notifications n WHERE tenant_id=$1 ORDER BY id',
        ['${qaDealer}'],
      )
    ).rows.map((r) => ({
      id: r.id,
      hash: require('crypto').createHash('sha256').update(JSON.stringify(r.data)).digest('hex'),
    }))
    const first = (
      await p.query(
        'INSERT INTO public.crm_notifications(tenant_id,recipient_user_id,title,body,automation_reference_id) VALUES($1,$2,$3,$4,$5) RETURNING id::text',
        [
          '${qaDealer}',
          owner.id,
          'Toast QA · historial',
          'Original English / Español · aviso anterior.',
          ${JSON.stringify(prefix + ':first')},
        ],
      )
    ).rows[0].id
    const foreign = (
      await p.query(
        'INSERT INTO public.crm_notifications(tenant_id,recipient_user_id,title,body,automation_reference_id) VALUES($1,$2,$3,$4,$5) RETURNING id::text',
        [
          '${qaDealer}',
          other.id,
          'Toast QA · otro destinatario',
          'Solo puede leerlo su destinatario.',
          ${JSON.stringify(prefix + ':foreign')},
        ],
      )
    ).rows[0].id
    console.log(JSON.stringify({ owner: owner.id, first, foreign, originals }))
  } finally {
    await p.end()
  }
})().catch((e) => {
  console.error(e.message)
  process.exit(1)
})
`),
  ) as { owner: string; first: string; foreign: string; originals: { id: string; hash: string }[] }
}

function addNotice(owner: string, prefix: string, suffix: string) {
  return JSON.parse(
    database(`;(async () => {
  const p =
    require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool()
  try {
    console.log(
      JSON.stringify(
        (
          await p.query(
            'INSERT INTO public.crm_notifications(tenant_id,recipient_user_id,title,body,automation_reference_id) VALUES($1,$2,$3,$4,$5) RETURNING id::text',
            [
              '${qaDealer}',
              ${JSON.stringify(owner)},
              ${JSON.stringify('Toast QA · ' + suffix)},
              ${JSON.stringify('  Original English / Español\nAviso de prueba local.  ')},
              ${JSON.stringify(prefix + ':' + suffix)},
            ],
          )
        ).rows[0].id,
      ),
    )
  } finally {
    await p.end()
  }
})().catch((e) => {
  console.error(e.message)
  process.exit(1)
})
`),
  ) as string
}

function cleanup(prefix: string, originals: { id: string; hash: string }[]) {
  const result = JSON.parse(
    database(`;(async () => {
  const p =
    require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool()
  try {
    const rows = (
      await p.query(
        'SELECT id::text,to_jsonb(n) AS data FROM public.crm_notifications n WHERE tenant_id=$1 AND id=ANY($2::uuid[]) ORDER BY id',
        ['${qaDealer}', ${JSON.stringify(originals.map((item) => item.id))}],
      )
    ).rows.map((r) => ({
      id: r.id,
      hash: require('crypto').createHash('sha256').update(JSON.stringify(r.data)).digest('hex'),
    }))
    const preserved =
      JSON.stringify(rows) === JSON.stringify(${JSON.stringify(originals)})
    await p.query(
      'DELETE FROM public.crm_notifications WHERE tenant_id=$1 AND automation_reference_id LIKE $2',
      ['${qaDealer}', ${JSON.stringify(prefix + ':%')}],
    )
    console.log(JSON.stringify({ preserved }))
  } finally {
    await p.end()
  }
})().catch((e) => {
  console.error(e.message)
  process.exit(1)
})
`),
  )
  expect(result.preserved, 'existing QA notification records remain unchanged').toBe(true)
}

test.beforeAll(() => mkdirSync('output/evidence/notifications-toast-local', { recursive: true }))
for (const role of ['MANAGER', 'ADVISOR'] as const)
  for (const language of ['es', 'en'] as const) {
    test(`notification toast ${role} ${language}: arrivals, persisted reads, retry and recipient isolation`, async ({
      browser,
    }) => {
      test.setTimeout(100_000)
      const prefix = `qa-toast-${randomUUID()}`
      const data = fixture(role, prefix),
        allowed = new Set([data.first])
      const context = await contextFor(browser, role, language, language === 'es' ? 1440 : 390)
      let failingId = ''
      await context.route('**/backend/auth/notifications', async (route) => {
        const response = await route.fetch(),
          body = await response.json()
        // Exercise real HTTP/DB while keeping every existing QA notice untouched.
        await route.fulfill({
          response,
          json: {
            notifications: body.notifications.filter((item: { id: string }) =>
              allowed.has(item.id),
            ),
          },
        })
      })
      await context.route('**/backend/auth/notifications/*/read?*', (route) => {
        const id = new URL(route.request().url()).pathname.split('/').at(-2)!
        if (!allowed.has(id) || route.request().method() !== 'PATCH') return route.abort()
        if (id === failingId)
          return route.fulfill({
            status: 503,
            json: { error: 'QA · lectura temporalmente no disponible.' },
          })
        return route.continue()
      })
      try {
        const page = await signIn(context, role)
        const badge = page.locator('.notification-count')
        await expect(badge).toHaveText('1')
        await expect(page.locator('.notification-toast')).toContainText('Toast QA · historial')
        await page
          .getByRole('button', {
            name: language === 'es' ? 'Descartar aviso' : 'Dismiss notification',
          })
          .click()
        await expect(page.locator('.notification-toast')).toHaveCount(0)
        const second = addNotice(data.owner, prefix, 'nueva consulta')
        allowed.add(second)
        await page.evaluate(() => window.dispatchEvent(new Event('focus')))
        await expect(page.locator('.notification-toast')).toContainText('Toast QA · nueva consulta')
        await expect(badge).toHaveText('2')
        expect(await page.locator('.notification-toast p').textContent()).toBe(
          '  Original English / Español\nAviso de prueba local.  ',
        )
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
          ),
        ).toBeLessThanOrEqual(1)
        await page.screenshot({
          path: `output/evidence/notifications-toast-local/${role.toLowerCase()}-${language}-toast.png`,
        })
        await page
          .getByRole('button', {
            name: language === 'es' ? 'Descartar aviso' : 'Dismiss notification',
          })
          .click()
        await expect(badge).toHaveText('2')
        const refresh = page.waitForResponse((response) =>
          response.url().endsWith('/auth/notifications'),
        )
        await page.evaluate(() => window.dispatchEvent(new Event('focus')))
        await refresh
        await expect(page.locator('.notification-toast')).toHaveCount(0)

        const third = addNotice(data.owner, prefix, 'respuesta pendiente')
        allowed.add(third)
        await page.evaluate(() => window.dispatchEvent(new Event('focus')))
        await page
          .getByRole('button', {
            name: language === 'es' ? 'Ver notificaciones' : 'View notifications',
            exact: false,
          })
          .click()
        await expect(page.locator('#notification-popover')).toBeVisible()
        await expect(page.locator('#notification-popover li')).toHaveCount(3)
        await expect(badge).toHaveCount(0)
        await expect
          .poll(async () => {
            const result = await (await context.request.get('/backend/auth/notifications')).json()
            return result.notifications.filter(
              (item: { id: string; readAt: string | null }) => allowed.has(item.id) && item.readAt,
            ).length
          })
          .toBe(3)
        await page.screenshot({
          path: `output/evidence/notifications-toast-local/${role.toLowerCase()}-${language}-read.png`,
        })

        const fourth = addNotice(data.owner, prefix, 'recuperación de lectura')
        allowed.add(fourth)
        failingId = fourth
        await page.evaluate(() => window.dispatchEvent(new Event('focus')))
        await expect(page.locator('.notification-error')).toContainText(
          'lectura temporalmente no disponible',
        )
        await expect(badge).toHaveText('1')
        await expect(page.locator('.notification-toast')).toHaveCount(0)
        failingId = ''
        await page
          .getByRole('button', { name: language === 'es' ? 'Reintentar' : 'Retry', exact: true })
          .click()
        await expect(badge).toHaveCount(0)
        await expect
          .poll(async () => {
            const result = await (await context.request.get('/backend/auth/notifications')).json()
            return Boolean(
              result.notifications.find(
                (item: { id: string; readAt: string | null }) => item.id === fourth,
              )?.readAt,
            )
          })
          .toBe(true)

        expect(
          (
            await context.request.patch(
              `/backend/auth/notifications/${data.foreign}/read?dealerId=${qaDealer}`,
            )
          ).status(),
        ).toBe(404)
        expect(
          (
            await context.request.patch(
              `/backend/auth/notifications/${data.first}/read?dealerId=${isolatedDealer}`,
            )
          ).status(),
        ).toBe(403)
        const response = await context.request.get('/backend/auth/notifications')
        expect(
          (await response.json()).notifications.some(
            (item: { id: string }) => item.id === data.foreign,
          ),
        ).toBe(false)
        await page.reload()
        await expect(page.locator('.app-shell')).toBeVisible()
        await expect
          .poll(async () => {
            const result = await (await context.request.get('/backend/auth/notifications')).json()
            return result.notifications.filter(
              (item: { id: string; readAt: string | null }) => allowed.has(item.id) && item.readAt,
            ).length
          })
          .toBe(4)
        await expect(badge).toHaveCount(0)
        await expect(page.locator('.notification-toast')).toHaveCount(0)
      } finally {
        await closeContext(context)
        cleanup(prefix, data.originals)
      }
    })
  }
