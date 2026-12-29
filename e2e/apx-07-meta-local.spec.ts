import { test, expect } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { frontendUrl } from './local-target'

type Fixture = {
  dealers: string[]
  users: string[]
  tokens: string[]
  signals: string[]
  opportunities: string[]
  opportunityTitles: string[]
}

function fixtureCommand(script: string): string {
  return execFileSync(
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
}
test('APX-07 Meta uses the local HTTP API and PostgreSQL for QA-018, roles, ack, failures and empty states', async ({
  browser,
}) => {
  test.setTimeout(120_000)
  const fixture: Fixture = JSON.parse(
    fixtureCommand(
      "(async()=>{const f=require('./dist/features/reports/presentation/http/meta-signals.local.fixture');const p=f.localMetaPool();try{process.stdout.write(JSON.stringify(await f.createMetaFixture(p)))}finally{await p.end()}})().catch(e=>{console.error(e);process.exit(1)})",
    ),
  )
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await context.newPage()
  const writes: string[] = []
  page.on('request', (request) => {
    if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method())) writes.push(request.url())
  })
  await context.route('**/*', (route) => {
    const host = new URL(route.request().url()).hostname
    return ['127.0.0.1', 'localhost', '::1'].includes(host)
      ? route.continue()
      : route.abort('blockedbyclient')
  })
  await context.addCookies([
    {
      name: 'bdc_os_session',
      value: fixture.tokens[0],
      url: frontendUrl,
      httpOnly: true,
      sameSite: 'Lax',
    },
  ])
  try {
    await page.goto(frontendUrl)
    await page.getByRole('button', { name: 'Meta', exact: true }).click()
    await expect(page.getByRole('combobox', { name: 'Dealer de Meta' })).toHaveCount(0)
    await expect(
      page.getByRole('button', {
        name: `Ver trazabilidad de ${fixture.opportunityTitles[0]}`,
        exact: true,
      }),
    ).toBeVisible()
    const trace = page.getByLabel('Trazabilidad de la señal')
    await expect(trace).toContainText('Anuncio B QA')
    await expect(trace).toContainText(fixture.opportunities[0])
    await expect(trace).toContainText('1HGCM82633A004352')
    await expect(trace).toContainText('Pendiente de conciliación DMS')
    await expect(trace).toContainText('HGS directo')
    await expect(page.getByLabel('Configuración vigente de emisores')).toContainText('GHL')
    expect(
      await page
        .getByRole('heading', { name: 'Meta', exact: true })
        .evaluate((el) => getComputedStyle(el).fontStyle),
    ).toBe('italic')
    await page.screenshot({
      path: 'output/evidence/apx-07-meta-escritorio-local-2026-12-28.png',
      fullPage: true,
    })
    await trace.scrollIntoViewIfNeeded()
    await page.screenshot({
      path: 'output/evidence/apx-07-meta-trazabilidad-escritorio-local-2026-12-28.png',
      fullPage: true,
    })
    await page
      .getByRole('button', { name: `Ver trazabilidad de ${fixture.opportunityTitles[2]}` })
      .click()
    await expect(page.getByLabel('Trazabilidad de la señal')).toContainText('QA-ACK-SINTETICO')
    await page
      .getByRole('button', { name: `Ver trazabilidad de ${fixture.opportunityTitles[1]}` })
      .click()
    await expect(page.getByLabel('Trazabilidad de la señal')).toContainText('meta_http_503')
    await expect(page.getByLabel('Trazabilidad de la señal')).not.toContainText('QA-ACK-SINTETICO')
    await page
      .getByRole('button', { name: `Ver trazabilidad de ${fixture.opportunityTitles[0]}` })
      .click()
    await page.setViewportSize({ width: 390, height: 844 })
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    ).toBeLessThanOrEqual(1)
    await page.getByRole('heading', { name: 'Meta', exact: true }).scrollIntoViewIfNeeded()
    await page.screenshot({
      path: 'output/evidence/apx-07-meta-movil-local-2026-12-28.png',
      fullPage: true,
    })
    await page.route('**/backend/auth/reports/meta-signals?**', (route) =>
      route.fulfill({
        status: 503,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'Fallo de consulta QA controlado.' }),
      }),
    )
    await page.getByRole('button', { name: 'Actualizar señales' }).click()
    await expect(page.getByRole('alert')).toContainText('Fallo de consulta QA controlado.')
    await expect(page.getByLabel('Trazabilidad de la señal')).toHaveCount(0)
    await page.screenshot({
      path: 'output/evidence/apx-07-meta-error-movil-local-2026-12-28.png',
      fullPage: true,
    })
    await page.unroute('**/backend/auth/reports/meta-signals?**')
    await page.getByRole('button', { name: 'Reintentar señales' }).click()
    await expect(page.getByLabel('Trazabilidad de la señal')).toBeVisible()
    await page.getByLabel('Canal de señales').selectOption('instagram')
    await expect(
      page.getByText('No hay señales para este dealer y los filtros elegidos.'),
    ).toBeVisible()
    await page.screenshot({
      path: 'output/evidence/apx-07-meta-vacio-movil-local-2026-12-28.png',
      fullPage: true,
    })
    expect(writes).toEqual([])
    const advisorContext = await browser.newContext({ viewport: { width: 390, height: 844 } })
    try {
      await advisorContext.addCookies([
        {
          name: 'bdc_os_session',
          value: fixture.tokens[1],
          url: frontendUrl,
          httpOnly: true,
          sameSite: 'Lax',
        },
      ])
      await advisorContext.route('**/*', (route) =>
        ['127.0.0.1', 'localhost', '::1'].includes(new URL(route.request().url()).hostname)
          ? route.continue()
          : route.abort('blockedbyclient'),
      )
      const advisorPage = await advisorContext.newPage()
      await advisorPage.goto(frontendUrl)
      await advisorPage.getByRole('button', { name: 'Abrir navegación' }).click()
      await advisorPage.getByRole('button', { name: 'Meta', exact: true }).click()
      await expect(advisorPage.getByRole('combobox', { name: 'Dealer de Meta' })).toHaveCount(0)
      await expect(
        advisorPage.getByRole('button', {
          name: `Ver trazabilidad de ${fixture.opportunityTitles[0]}`,
          exact: true,
        }),
      ).toBeVisible()
      await expect(
        advisorPage.getByRole('button', {
          name: `Ver trazabilidad de ${fixture.opportunityTitles[1]}`,
          exact: true,
        }),
      ).toHaveCount(0)
      await expect(advisorPage.getByLabel('Configuración vigente de emisores')).toContainText(
        'solo para el gestor',
      )
      await expect(advisorPage.getByText('Cita privada de gestor QA')).toHaveCount(0)
      await advisorPage.screenshot({
        path: 'output/evidence/apx-07-meta-asesor-movil-local-2026-12-28.png',
        fullPage: true,
      })
    } finally {
      await advisorContext.close()
    }
  } finally {
    await context.close()
    fixtureCommand(
      `;(async () => {
  const f = require('./dist/features/reports/presentation/http/meta-signals.local.fixture')
  const p = f.localMetaPool()
  try {
    await f.removeMetaFixture(p, ${JSON.stringify(fixture)})
  } finally {
    await p.end()
  }
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
`,
    )
  }
})
