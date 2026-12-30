import { expect, test } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import {
  adminSession,
  closeContext,
  contextFor,
  navigate,
  qaDealer,
  removeAdminSession,
  signIn,
} from './apx-q01.helpers'

const report = '/backend/auth/reports/meta-signals'
for (const role of ['ADMIN', 'MANAGER'] as const) {
  for (const language of ['es', 'en'] as const) {
    test(`APX-G08 ${role} ${language}: filtered totals, ad B and synthetic alternative`, async ({
      browser,
    }) => {
      test.setTimeout(120000)
      mkdirSync('output/evidence/apx-g08-local', { recursive: true })
      const session = role === 'ADMIN' ? adminSession() : undefined
      const context = await contextFor(
        browser,
        role,
        language,
        language === 'es' ? 1440 : 390,
        session,
      )
      try {
        const page = await signIn(context, role)
        if (role === 'ADMIN') {
          await navigate(page, 'Dealers')
          await page
            .getByRole('textbox', { name: /^(Buscar dealer o ID|Search dealers or ID)$/ })
            .fill('HGS Apex · DEMO QA permanente')
          await page
            .getByRole('button', { name: /^(Ver|View) dealer HGS Apex · DEMO QA permanente$/ })
            .click()
          await page.getByRole('tab', { name: 'Meta', exact: true }).click()
        } else {
          await navigate(page, 'Meta')
        }
        const summary = page.locator('.meta-summary')
        await expect(summary).toBeVisible()
        const response = await context.request.get(`${report}?dealerId=${qaDealer}`)
        expect(response.status()).toBe(200)
        const body = await response.json()
        const nextPage = await context.request.get(`${report}?dealerId=${qaDealer}&offset=25`)
        expect((await nextPage.json()).summary).toEqual(body.summary)
        expect(body.summary.qaSignals).toBeGreaterThanOrEqual(3)
        expect(body.summary.uncertainSignals).toBeGreaterThanOrEqual(1)
        const signal = body.items.find(
          (item: { reasonCode: string; opportunity: { title: string } }) =>
            item.reasonCode === 'apx_g08_qa' &&
            item.opportunity.title.includes('alternativa al anuncio B'),
        )
        expect(signal.origin.adId).toBe('APX-G08 QA · anuncio B')
        expect(signal.origin.advertisedVehicle.vin).toBe('1HGCM82633A004352')
        expect(signal.isQa).toBe(true)
        expect(signal.appointments).toHaveLength(2)
        expect(
          signal.appointments.filter((item: { saleFolio: string | null }) => item.saleFolio),
        ).toHaveLength(1)
        await page.getByRole('button', { name: /(?:trazabilidad|trace).*APX-G08 QA-018/i }).click()
        const trace = page.locator('.meta-trace')
        await expect(trace).toContainText('fixture:apx-g08:ad-B')
        await expect(trace).toContainText('1HGCM82633A004353')
        await expect(trace).toContainText('APX-G08-QA-FOLIO-SINTETICO')
        await expect(page.getByText('APX-G08-QA-ACK-NO-REAL', { exact: true })).toHaveCount(0)
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
        ).toBeLessThanOrEqual(1)
        await summary.getByRole('heading').scrollIntoViewIfNeeded()
        await page.screenshot({
          path: `output/evidence/apx-g08-local/${role}-${language}-summary.png`,
        })
        await trace.getByRole('heading', { level: 2 }).scrollIntoViewIfNeeded()
        await page.screenshot({
          path: `output/evidence/apx-g08-local/${role}-${language}-trace.png`,
        })
        await trace.locator('.meta-visits h3').scrollIntoViewIfNeeded()
        await page.screenshot({
          path: `output/evidence/apx-g08-local/${role}-${language}-visits.png`,
        })
        const forbidden = await context.request.get(
          `${report}?dealerId=72aa4bb9-18a5-4c76-9fd5-8ebd479b2b77`,
        )
        expect(forbidden.status()).toBe(role === 'ADMIN' ? 200 : 403)
        {
          const routes = await context.request.get(
            `/backend/auth/commercial-signal-routes?dealerId=${qaDealer}`,
          )
          const route = (await routes.json()).routes.find(
            (item: { channel: string }) => item.channel === 'whatsapp',
          )
          const preview = await context.request.post(
            '/backend/auth/commercial-signal-routes/preview',
            {
              data: {
                dealerId: qaDealer,
                channel: 'whatsapp',
                emitter: route?.selectedEmitter === 'ghl' ? 'hgs_direct' : 'ghl',
                expectedVersion: route?.version ?? 0,
              },
            },
          )
          expect(preview.status()).toBe(200)
          expect((await preview.json()).blockers).toContain('commercial_signals_unresolved')
          const operations = await context.request.get(
            `/backend/auth/commercial-signal-routes/reconciliation?dealerId=${qaDealer}&channel=whatsapp`,
          )
          expect(operations.status()).toBe(200)
          expect(
            (await operations.json()).items.some(
              (item: { eventId: string }) =>
                item.eventId === '30800000-0000-4000-8000-000000000026',
            ),
          ).toBe(true)
          expect(
            (
              await context.request.get(
                `/backend/auth/commercial-signal-routes/history?dealerId=${qaDealer}&channel=whatsapp`,
              )
            ).status(),
          ).toBe(200)
        }
      } finally {
        await closeContext(context, role)
        if (session) removeAdminSession(session)
      }
    })
  }
}

test('APX-G08 advisor keeps daily operations and cannot query Meta reports', async ({
  browser,
}) => {
  const context = await contextFor(browser, 'ADVISOR', 'es', 390)
  try {
    const page = await signIn(context, 'ADVISOR')
    expect((await context.request.get(`${report}?dealerId=${qaDealer}`)).status()).toBe(403)
    expect(
      (
        await context.request.get(`/backend/auth/commercial-signal-routes?dealerId=${qaDealer}`)
      ).status(),
    ).toBe(403)
    expect(
      (
        await context.request.post('/backend/auth/commercial-signal-routes/preview', {
          data: { dealerId: qaDealer, channel: 'whatsapp', emitter: 'ghl', expectedVersion: 0 },
        })
      ).status(),
    ).toBe(403)
    expect(
      (
        await context.request.put('/backend/auth/commercial-signal-routes', {
          data: { dealerId: qaDealer, channel: 'whatsapp', emitter: 'ghl', expectedVersion: 0 },
        })
      ).status(),
    ).toBe(403)
    await expect(page.locator('.sidebar .nav-item').filter({ hasText: /^Meta$/ })).toHaveCount(0)
    for (const endpoint of ['reconciliation', 'history']) {
      expect(
        (
          await context.request.get(
            `/backend/auth/commercial-signal-routes/${endpoint}?dealerId=${qaDealer}&channel=whatsapp`,
          )
        ).status(),
      ).toBe(403)
    }
    expect(
      (
        await context.request.post('/backend/auth/commercial-signal-routes/reconciliation', {
          data: {
            dealerId: qaDealer,
            channel: 'whatsapp',
            source: 'commercial',
            recordId: '30800000-0000-4000-8000-000000000026',
            expectedReviewId: null,
            expectedFingerprint: 'a'.repeat(64),
            outcome: 'hold',
            reference: 'qa:access-check',
            note: 'Comprobación de permisos sin escrituras.',
            confirm: true,
          },
        })
      ).status(),
    ).toBe(403)
    expect(
      (
        await context.request.post(
          '/backend/auth/commercial-signal-routes/history/30800000-0000-4000-8000-000000000026/rollback',
          {
            data: {
              dealerId: qaDealer,
              channel: 'whatsapp',
              expectedVersion: 2,
              note: 'Comprobación de permisos sin retorno.',
              confirm: true,
            },
          },
        )
      ).status(),
    ).toBe(403)
    await navigate(page, 'Bandeja')
    await expect(page.locator('.app-shell')).toBeVisible()
    const conversationId = '30800000-0000-4000-8000-000000000002'
    expect(
      (
        await context.request.get(
          `/backend/auth/conversations/${conversationId}/commercial-signals?dealerId=${qaDealer}`,
        )
      ).status(),
    ).toBe(403)
    expect(
      (
        await context.request.post(
          `/backend/auth/conversations/${conversationId}/commercial-signals/compare?dealerId=${qaDealer}`,
          {
            data: { opportunityId: '30800000-0000-4000-8000-000000000005' },
          },
        )
      ).status(),
    ).toBe(403)
  } finally {
    await closeContext(context, 'ADVISOR')
  }
})
