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
import type {
  SignalReviewItem,
  SignalRouteHistoryItem,
} from '../src/domain/dealer/commercial-signal-operations'
import type { CommercialSignalRoute } from '../src/domain/dealer/commercial-signal-route'

for (const role of ['ADMIN', 'MANAGER'] as const) {
  for (const language of ['es', 'en'] as const) {
    test(`APX-G08 ${role} ${language}: review and return controls with local transport doubles`, async ({
      browser,
    }) => {
      test.setTimeout(120000)
      mkdirSync('output/evidence/apx-g08-operations-local', { recursive: true })
      const session = role === 'ADMIN' ? adminSession() : undefined
      const context = await contextFor(
        browser,
        role,
        language,
        language === 'es' ? 1440 : 390,
        session,
      )
      const english = language === 'en'
      try {
        const page = await signIn(context, role)
        const originalResponse = await context.request.get(
          `/backend/auth/commercial-signal-routes?dealerId=${qaDealer}`,
        )
        expect(originalResponse.status()).toBe(200)
        const original = await originalResponse.json()
        let prepared: CommercialSignalRoute = structuredClone(
          original.routes.find((item: CommercialSignalRoute) => item.channel === 'whatsapp'),
        )
        const initialVersion = prepared.version
        const event: SignalReviewItem = {
          source: 'commercial',
          recordId: '70900000-0000-4000-8000-000000000001',
          eventId: '70900000-0000-4000-8000-000000000001',
          channel: 'whatsapp',
          label: 'APX-G08 QA · ensayo temporal de conciliación',
          status: 'failed',
          emitter: 'ghl',
          attempts: 1,
          ackId: null,
          deliveredAt: null,
          error: 'delivery_outcome_unknown',
          isQa: true,
          frozen: false,
          inFlight: false,
          fingerprint: 'a'.repeat(64),
          allowedOutcomes: ['hold', 'delivered', 'not_delivered'],
          reconciled: false,
          stale: false,
          review: null,
        }
        const history: SignalRouteHistoryItem[] = []
        const reviews: Record<string, unknown>[] = []
        let rollbackCalls = 0
        const json = (body: unknown, status = 200) => ({
          status,
          contentType: 'application/json',
          body: JSON.stringify(body),
        })
        await context.route('**/backend/auth/commercial-signal-routes**', async (route) => {
          const request = route.request()
          const url = new URL(request.url())
          if (request.method() === 'GET') {
            if (url.searchParams.get('dealerId') !== qaDealer) return route.abort()
            if (url.pathname.endsWith('/reconciliation'))
              return route.fulfill(
                json({
                  items: [event],
                  history: reviews,
                  total: 1,
                  unresolved: event.reconciled ? 0 : 1,
                  limit: 25,
                  offset: 0,
                  hasMore: false,
                }),
              )
            if (url.pathname.endsWith('/history'))
              return route.fulfill(json({ items: history, route: prepared }))
            return route.fulfill(json({ routes: [prepared], deliveryEnabled: false }))
          }
          const body = request.postDataJSON()
          if (body.dealerId !== qaDealer || body.channel !== 'whatsapp') return route.abort()
          if (url.pathname.endsWith('/preview')) {
            return route.fulfill(
              json({
                currentVersion: prepared.version,
                currentEmitter: prepared.selectedEmitter,
                requestedEmitter: body.emitter,
                comparedSignals: event.reconciled ? 0 : 1,
                unresolvedLegacy: 0,
                sentLegacy: 0,
                blockers: event.reconciled ? [] : ['commercial_signals_unresolved'],
                deliveryEnabled: false,
                contractStatus: 'D-04 pendiente',
                requiresApproval: true,
              }),
            )
          }
          if (url.pathname.endsWith('/reconciliation')) {
            expect(body.recordId).toBe(event.recordId)
            expect(body.expectedFingerprint).toBe(event.fingerprint)
            expect(body.expectedReviewId).toBe(event.review?.id ?? null)
            expect(body.confirm).toBe(true)
            const id = `70900000-0000-4000-8000-${String(reviews.length + 10).padStart(12, '0')}`
            event.frozen = true
            event.reconciled = body.outcome !== 'hold'
            event.review = {
              id,
              outcome: body.outcome,
              reference: body.reference,
              note: body.note,
              actor: 'QA temporal',
              createdAt: '2026-12-30T15:00:00Z',
            }
            reviews.unshift({
              id,
              source: event.source,
              recordId: event.recordId,
              eventId: event.eventId,
              outcome: body.outcome,
              evidenceKind: body.outcome === 'hold' ? 'manual_hold' : 'qa_local',
              reference: body.reference,
              note: body.note,
              actorName: 'QA temporal',
              createdAt: '2026-12-30T15:00:00Z',
            })
            return route.fulfill(json({ id, replayed: false }))
          }
          if (url.pathname.endsWith('/rollback')) {
            expect(body.expectedVersion).toBe(prepared.version)
            expect(body.confirm).toBe(true)
            expect(body.note.length).toBeGreaterThanOrEqual(10)
            expect(event.reconciled).toBe(true)
            rollbackCalls += 1
            const target = history[0]
            history[0].canRollback = false
            const previous = prepared.selectedEmitter
            prepared = {
              ...prepared,
              selectedEmitter: target.previousEmitter!,
              version: prepared.version + 1,
            }
            history.unshift({
              id: '70900000-0000-4000-8000-000000000032',
              channel: 'whatsapp',
              action: 'rollback',
              previousEmitter: previous,
              selectedEmitter: prepared.selectedEmitter,
              version: prepared.version,
              revertsHistoryId: target.id,
              actorName: 'QA temporal',
              note: body.note,
              createdAt: '2026-12-30T15:05:00Z',
              canRollback: true,
            })
            return route.fulfill(json({ route: prepared, replayed: false }))
          }
          expect(request.method()).toBe('PUT')
          expect(event.reconciled).toBe(true)
          expect(body.expectedVersion).toBe(prepared.version)
          const previous = prepared.selectedEmitter
          prepared = { ...prepared, selectedEmitter: body.emitter, version: prepared.version + 1 }
          history.unshift({
            id: '70900000-0000-4000-8000-000000000031',
            channel: 'whatsapp',
            action: 'stage',
            previousEmitter: previous,
            selectedEmitter: prepared.selectedEmitter,
            version: prepared.version,
            revertsHistoryId: null,
            actorName: 'QA temporal',
            note: 'Preparación QA temporal sin envíos',
            createdAt: '2026-12-30T15:03:00Z',
            canRollback: true,
          })
          return route.fulfill(json({ route: prepared, replayed: false }))
        })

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
        const panel = page.locator('.commercial-routes-card')
        await expect(panel).toBeVisible()
        const load = panel.getByRole('button', {
          name: english ? 'Load pending events' : 'Consultar pendientes',
        })
        await load.click()
        await expect(panel.getByText(event.label, { exact: true })).toBeVisible()

        const recordReview = async (outcome: 'hold' | 'not_delivered') => {
          await panel
            .getByRole('button', {
              name: `${english ? 'Review event' : 'Revisar evento'} ${event.label}`,
            })
            .click()
          await expect(panel.locator('.commercial-routes-grid select').first()).toBeDisabled()
          const form = panel.getByRole('form', {
            name: english ? 'Record reconciliation' : 'Registrar conciliación',
          })
          await form
            .getByLabel(english ? 'Review outcome' : 'Resultado de revisión')
            .selectOption(outcome)
          await form
            .getByLabel(english ? 'Evidence reference' : 'Referencia de evidencia')
            .fill(`qa:temporary-${outcome}`)
          await form
            .getByLabel(english ? 'Review note' : 'Nota de revisión')
            .fill('Evidencia QA temporal; no invocar proveedores ni modificar el caso permanente.')
          await form
            .getByLabel(
              english
                ? 'I reviewed the evidence and will preserve this event without resending it.'
                : 'Revisé la evidencia y conservaré este evento sin reenviarlo.',
            )
            .check()
          await form
            .getByRole('button', {
              name: english ? 'Record review' : 'Registrar revisión',
              exact: true,
            })
            .click()
          await expect(form).toHaveCount(0)
        }

        await recordReview('hold')
        await panel
          .getByLabel(english ? 'Proposed emitter' : 'Emisor propuesto')
          .selectOption('hgs_direct')
        await panel
          .getByRole('button', { name: english ? 'Preview change' : 'Vista previa del cambio' })
          .click()
        await expect(
          panel.getByRole('button', {
            name: english ? 'Prepare selection' : 'Preparar selección',
            exact: true,
          }),
        ).toBeDisabled()
        await recordReview('not_delivered')
        if (english) {
          const table = panel.locator('.commercial-operations-table')
          expect(await table.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(
            true,
          )
          expect(
            await table.evaluate((element) => {
              element.scrollLeft = element.scrollWidth
              return element.scrollLeft > 0
            }),
          ).toBe(true)
        }
        await panel.locator('.commercial-operations h3').scrollIntoViewIfNeeded()
        await page.screenshot({
          path: `output/evidence/apx-g08-operations-local/${role}-${language}-controlled-review.png`,
        })
        await panel
          .getByRole('button', { name: english ? 'Preview change' : 'Vista previa del cambio' })
          .click()
        await panel
          .getByRole('button', {
            name: english ? 'Prepare selection' : 'Preparar selección',
            exact: true,
          })
          .click()
        await expect(
          panel.getByText(
            english
              ? 'Selection prepared. Delivery remains disabled.'
              : 'Selección preparada. Los envíos siguen desactivados.',
          ),
        ).toBeVisible()
        expect(event.emitter).toBe('ghl')
        expect(event.eventId).toBe('70900000-0000-4000-8000-000000000001')

        await panel
          .getByRole('button', {
            name: english ? 'Load selection history' : 'Consultar historial de selección',
          })
          .click()
        const restore = panel.getByRole('button', {
          name: english ? 'Restore previous selection' : 'Restaurar selección anterior',
        })
        await restore.click()
        await expect(page.locator('.commercial-operations-dialog')).toBeVisible()
        await page.keyboard.press('Escape')
        await expect(page.locator('.commercial-operations-dialog')).toHaveCount(0)
        await expect(restore).toBeFocused()
        expect(rollbackCalls).toBe(0)
        await restore.click()
        const dialog = page.locator('.commercial-operations-dialog')
        const checkboxAlignment = await dialog
          .locator('.commercial-operations-confirm')
          .evaluate((label) => {
            const checkbox = label.querySelector('input')!.getBoundingClientRect()
            const text = label.querySelector('span')!.getBoundingClientRect()
            return {
              offset: checkbox.top - text.top,
              height: checkbox.height,
              width: checkbox.width,
            }
          })
        expect(checkboxAlignment.height).toBe(16)
        expect(checkboxAlignment.width).toBe(16)
        expect(Math.abs(checkboxAlignment.offset)).toBeLessThanOrEqual(3)
        await dialog
          .getByLabel(english ? 'Restoration reason' : 'Motivo del retorno')
          .fill('Retorno QA temporal después de conciliar los pendientes.')
        await dialog
          .getByLabel(
            english
              ? 'Restore only the preparation and keep delivery disabled.'
              : 'Restaurar solo la preparación y mantener los envíos desactivados.',
          )
          .check()
        await page.screenshot({
          path: `output/evidence/apx-g08-operations-local/${role}-${language}-controlled-confirmation.png`,
        })
        await dialog
          .getByRole('button', { name: english ? 'Confirm restoration' : 'Confirmar retorno' })
          .focus()
        await page.keyboard.press('Enter')
        await expect(dialog).toHaveCount(0)
        await expect(
          panel.getByText(
            english
              ? 'Previous selection restored. Delivery remains disabled.'
              : 'Selección anterior restaurada. Los envíos siguen desactivados.',
          ),
        ).toBeVisible()
        expect(rollbackCalls).toBe(1)
        expect(prepared.selectedEmitter).toBe('ghl')
        expect(prepared.version).toBe(initialVersion + 2)
        expect(prepared.deliveryEnabled).toBe(false)
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
        ).toBeLessThanOrEqual(1)
        await panel.locator('.commercial-operations-history').scrollIntoViewIfNeeded()
        await page.screenshot({
          path: `output/evidence/apx-g08-operations-local/${role}-${language}-controlled-restored.png`,
        })
        expect(
          (
            await context.request
              .get(`/backend/auth/commercial-signal-routes?dealerId=${qaDealer}`)
              .then((response) => response.json())
          ).routes,
        ).toEqual(original.routes)
      } finally {
        await closeContext(context, role)
        if (session) removeAdminSession(session)
      }
    })
  }
}
