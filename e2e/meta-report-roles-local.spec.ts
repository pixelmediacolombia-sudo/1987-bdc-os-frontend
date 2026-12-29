import { test, expect } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { frontendUrl } from './local-target'

test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } })
const ownDealer = '240cfecd-e850-47e6-b426-c15910375bb9'
const isolatedDealer = '72aa4bb9-18a5-4c76-9fd5-8ebd479b2b77'
const command = (script: string) =>
  execFileSync(
    'docker',
    [
      'compose',
      'exec',
      '-T',
      '-e',
      'DATABASE_URL=postgresql://bdc_local:bdc_local_only_not_for_production@postgres:5432/bdc_os_local',
      'backend',
      'node',
      '-r',
      'module-alias/register',
      '-e',
      script,
    ],
    { encoding: 'utf8' },
  )
const qa = () =>
  Object.fromEntries(
    readFileSync('.env.qa.local', 'utf8')
      .split(/\r?\n/)
      .filter(Boolean)
      .map((line) => {
        const i = line.indexOf('=')
        return [line.slice(0, i), line.slice(i + 1)]
      }),
  )

test('Meta reports: advisor denied, single-dealer manager allowed, global administrator reads each dealer separately', async ({
  browser,
}) => {
  test.setTimeout(180_000)
  const admin: { token: string; hash: string; id: string } = JSON.parse(
    command(
      `;(async () => {
  const p =
    require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool()
  try {
    const user = (
      await p.query(
        "SELECT id::text FROM public.app_users WHERE account_type='admin' AND status='active' ORDER BY created_at LIMIT 1",
      )
    ).rows[0]
    if (!user)
      throw new Error(
        'Use the existing active global administrator; do not create another account.',
      )
    const crypto = require('crypto'),
      token = crypto.randomBytes(32).toString('base64url'),
      hash = crypto.createHash('sha256').update(token).digest('hex')
    await p.query(
      "INSERT INTO public.app_sessions (user_id,token_hash,expires_at) VALUES ($1,$2,now()+interval '30 minutes')",
      [user.id, hash],
    )
    console.log(JSON.stringify({ id: user.id, token, hash }))
  } finally {
    await p.end()
  }
})().catch((e) => {
  console.error(e.message)
  process.exit(1)
})
`,
    ),
  )
  const credentials = qa()
  const date = new Date(),
    from = new Date(date)
  from.setUTCDate(from.getUTCDate() - 29)
  const query = (dealerId: string) =>
    new URLSearchParams({
      dealerId,
      from: from.toISOString().slice(0, 10),
      to: date.toISOString().slice(0, 10),
    }).toString()
  try {
    for (const role of ['ADVISOR', 'MANAGER', 'ADMIN'] as const) {
      const context = await browser.newContext({
        viewport: { width: role === 'ADVISOR' ? 390 : 1440, height: 900 },
      })
      try {
        await context.route('**/*', (route) =>
          ['localhost', '127.0.0.1', '::1'].includes(new URL(route.request().url()).hostname)
            ? route.continue()
            : route.abort('blockedbyclient'),
        )
        if (role === 'ADMIN')
          await context.addCookies([
            {
              name: 'bdc_os_session',
              value: admin.token,
              url: frontendUrl,
              httpOnly: true,
              sameSite: 'Lax',
            },
          ])
        if (role === 'ADVISOR')
          await context.addInitScript(() =>
            sessionStorage.setItem(
              'bdc-os:active-section:36693142-acbf-406c-ab31-96326a869c4f',
              'Meta',
            ),
          )
        const page = await context.newPage()
        if (role !== 'ADMIN') {
          await page.goto(frontendUrl)
          await page.getByLabel('Correo electrónico').fill(credentials[`QA_META_${role}_EMAIL`])
          await page
            .getByLabel('Contraseña', { exact: true })
            .fill(credentials[`QA_META_${role}_PASSWORD`])
          await page.getByRole('button', { name: 'Entrar', exact: true }).click()
        } else await page.goto(frontendUrl)
        await page.locator('.app-shell').waitFor()
        const nav = page.getByRole('navigation', { name: 'Navegación principal' })
        const shot = async (name: string) => {
          const overflow = await page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
          )
          if (overflow > 1)
            console.log(
              JSON.stringify({
                name,
                overflow,
                elements: await page.evaluate(() =>
                  [...document.querySelectorAll('.content *')]
                    .filter(
                      (e) =>
                        e.getBoundingClientRect().right > document.documentElement.clientWidth + 1,
                    )
                    .slice(0, 12)
                    .map((e) => ({
                      tag: e.tagName,
                      class: e.className,
                      width: e.getBoundingClientRect().width,
                    })),
                ),
              }),
            )
          expect(overflow).toBeLessThanOrEqual(1)
          await page.screenshot({
            path: `output/evidence/${process.env.BDC_EVIDENCE_PREFIX ?? ''}meta-reportes-roles-${name}-local-2026-12-28.png`,
            fullPage: true,
            animations: 'disabled',
          })
        }
        let ownSignalIds: string[] = []
        for (const kind of ['contacts', 'cohorts', 'meta-signals']) {
          const qs =
            kind === 'meta-signals'
              ? new URLSearchParams({ dealerId: ownDealer }).toString()
              : query(ownDealer)
          const response = await page.request.get(
            `${frontendUrl}/backend/auth/reports/${kind}?${qs}`,
          )
          expect(response.status(), `${role} ${kind}`).toBe(role === 'ADVISOR' ? 403 : 200)
          if (role !== 'ADVISOR') {
            const json = await response.json()
            expect(json.filters.dealerId).toBe(ownDealer)
            if (kind === 'meta-signals')
              ownSignalIds = json.items.map((item: { id: string }) => item.id)
          }
          const otherQs =
            kind === 'meta-signals'
              ? new URLSearchParams({ dealerId: isolatedDealer }).toString()
              : query(isolatedDealer)
          const other = await page.request.get(
            `${frontendUrl}/backend/auth/reports/${kind}?${otherQs}`,
          )
          expect(other.status(), `${role} foreign ${kind}`).toBe(role === 'ADMIN' ? 200 : 403)
          if (role === 'ADMIN') {
            const json = await other.json()
            expect(json.filters.dealerId).toBe(isolatedDealer)
            if (kind === 'meta-signals') {
              expect(json.items.length).toBeGreaterThan(0)
              expect(
                json.items.every((item: { id: string }) => !ownSignalIds.includes(item.id)),
              ).toBe(true)
            }
          }
        }
        if (role === 'ADVISOR') {
          await page.getByRole('button', { name: 'Abrir navegación', exact: true }).click()
          await expect(nav.getByRole('button', { name: 'Resultados', exact: true })).toHaveCount(0)
          await expect(nav.getByRole('button', { name: 'Meta', exact: true })).toHaveCount(0)
          await expect(nav.getByRole('button', { name: 'Bandeja', exact: true })).toBeVisible()
          await shot('asesor-sin-reportes-meta')
          await nav.getByRole('button', { name: 'Inicio', exact: true }).click()
          await page.reload()
          await expect(
            page.getByRole('heading', { name: 'Resumen de hoy', exact: true }),
          ).toBeVisible()
        } else if (role === 'MANAGER') {
          await nav.getByRole('button', { name: 'Resultados', exact: true }).click()
          await expect(page.getByRole('heading', { name: 'Resultados', exact: true })).toBeVisible()
          await expect(page.locator('.reports-provenance')).toBeVisible()
          await shot('gestor-resultados')
          await nav.getByRole('button', { name: 'Meta', exact: true }).click()
          await expect(page.getByRole('heading', { name: 'Meta', exact: true })).toBeVisible()
          await expect(page.getByLabel('Dealer actual')).toContainText('HGS Apex')
          await shot('gestor-meta')
        } else {
          await nav.getByRole('button', { name: 'Dealers', exact: true }).click()
          const dealers = await page.request.get(`${frontendUrl}/backend/auth/admin/dealers`)
          expect(dealers.status()).toBe(200)
          const directory = (await dealers.json()).dealers as { id: string; name: string }[]
          for (const dealerId of [ownDealer, isolatedDealer]) {
            const dealer = directory.find((item) => item.id === dealerId)!
            expect(dealer).toBeTruthy()
            await page.locator('.topbar .search input').fill(dealer.name)
            await page
              .getByRole('button', { name: `Ver dealer ${dealer.name}`, exact: true })
              .click()
            const drawer = page.getByRole('dialog', { name: dealer.name, exact: true })
            await drawer.getByRole('tab', { name: 'Resultados', exact: true }).click()
            await expect(
              drawer.getByRole('heading', { name: 'Resultados', exact: true }),
            ).toBeVisible()
            await expect(drawer.locator('.reports-provenance')).toBeVisible()
            await shot(
              dealerId === ownDealer
                ? 'admin-resultados-dealer-qa'
                : 'admin-resultados-dealer-aislado',
            )
            await drawer.getByRole('tab', { name: 'Meta', exact: true }).click()
            await expect(drawer.getByLabel('Dealer actual')).toHaveText(dealer.name)
            await expect(drawer.locator('.meta-provenance')).toBeVisible()
            if (dealerId === isolatedDealer) {
              await expect(drawer.locator('.meta-signals')).toContainText('QA · caso ajeno')
              await expect(drawer.locator('.meta-signals')).not.toContainText(
                'QA-018 · unidad de interés',
              )
            } else await expect(drawer.locator('.meta-signals')).toContainText('QA')
            await expect(
              drawer.getByRole('button', { name: 'Abrir conversación', exact: true }),
            ).toHaveCount(0)
            await shot(
              dealerId === ownDealer ? 'admin-meta-dealer-qa' : 'admin-meta-dealer-aislado',
            )
            if (dealerId === ownDealer) {
              await page.setViewportSize({ width: 390, height: 844 })
              await shot('admin-meta-movil')
              await page.setViewportSize({ width: 1440, height: 900 })
            }
            await drawer
              .getByRole('button', { name: 'Cerrar detalle del dealer', exact: true })
              .click()
          }
        }
      } finally {
        await context.close()
      }
    }
  } finally {
    command(
      `;(async () => {
  const p =
    require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool()
  try {
    await p.query('DELETE FROM public.app_sessions WHERE user_id=$1 AND token_hash=$2', [
      ${JSON.stringify(admin.id)},
      ${JSON.stringify(admin.hash)},
    ])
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
})
