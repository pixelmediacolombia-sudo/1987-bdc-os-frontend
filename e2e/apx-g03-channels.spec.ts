import { expect, test } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import {
  adminSession,
  closeContext,
  contextFor,
  measure,
  navigate,
  qaDealer,
  removeAdminSession,
  signIn,
} from './apx-q01.helpers'
import { openBackup } from './apx-g01.helpers'

let demo: {
  demos: Array<{ channel: string; label: string; contactId: string; conversationId: string }>
}
test.beforeAll(() => {
  demo = JSON.parse(
    execFileSync(process.execPath, ['scripts/seed-apx-g03-qa.cjs'], { encoding: 'utf8' }),
  )
  mkdirSync('output/evidence', { recursive: true })
})
for (const role of ['MANAGER', 'ADVISOR'] as const)
  for (const language of ['es', 'en'] as const) {
    test(`APX-G03 ${role} ${language}: real QA access, literal history, delivery evidence and attachments`, async ({
      browser,
    }) => {
      const width = language === 'es' ? 1440 : 390
      const context = await contextFor(browser, role, language, width)
      try {
        const page = await signIn(context, role)
        for (const item of demo.demos) {
          await navigate(page, language === 'es' ? 'Bandeja' : 'Inbox')
          await page.locator('.topbar .search input').fill(`APX-G03 QA · ${item.label}`)
          await page.getByRole('button', { name: new RegExp(`APX-G03 QA · ${item.label}`) }).click()
          await expect(
            page.locator('.inbox-message p').filter({ hasText: 'Original English / Español' }),
          ).toBeVisible()
          await expect(
            page
              .locator('.inbox-delivery')
              .filter({ hasText: language === 'es' ? 'sin envío externo' : 'no external send' }),
          ).toHaveCount(4)
          const literal = await page
            .locator('.inbox-message p')
            .filter({ hasText: 'Original English / Español' })
            .textContent()
          expect(literal).toBe(
            '  Original English / Español\nAPX-G03 QA: historial de ejemplo, sin mensajes externos.  ',
          )
          expect(await page.locator('.inbox-attachments a').count()).toBe(2)
          const draft = page.locator('#inbox-reply-draft')
          await draft.fill('Keep this draft / Conservar este borrador')
          await page
            .getByRole('button', {
              name:
                language === 'es'
                  ? 'Actualizar mensajes y entrega'
                  : 'Refresh messages and delivery',
              exact: true,
            })
            .click()
          await expect(draft).toHaveValue('Keep this draft / Conservar este borrador')
          await page.locator('.inbox-attachments a').first().click()
          await expect(page.locator('.inbox-attachment-error')).toBeVisible()
          const response = await context.request.get(
            `/backend/auth/contacts/${item.contactId}?dealerId=${qaDealer}`,
          )
          expect(response.status()).toBe(200)
          const body = await response.json()
          const messages = body.contact.conversations.find(
            (cv: { id: string }) => cv.id === item.conversationId,
          ).messages
          expect(messages).toHaveLength(6)
          expect(JSON.stringify(messages)).not.toMatch(
            /access_token|providerMediaId|qa-image-reference|qa-local:/,
          )
          const dimensions = await measure(page)
          expect(dimensions.overflow).toBeLessThanOrEqual(1)
          await page.screenshot({
            path: `output/evidence/apx-g03-${role.toLowerCase()}-${language}-${item.channel}.png`,
            fullPage: true,
          })
          await page.locator('.inbox-delivery').last().scrollIntoViewIfNeeded()
          await expect(page.locator('.inbox-delivery').last()).toBeVisible()
          await page.screenshot({
            path: `output/evidence/apx-g03-${role.toLowerCase()}-${language}-${item.channel}-delivery.png`,
            fullPage: true,
          })
          await page
            .getByRole('button', {
              name: language === 'es' ? 'Regresar a la bandeja' : 'Return to inbox',
              exact: true,
            })
            .click()
        }
      } finally {
        await closeContext(context)
      }
    })
  }
for (const language of ['es', 'en'] as const) {
  test(`APX-G03 admin ${language}: configuration is separated per asset without exposing credentials`, async ({
    browser,
  }) => {
    const admin = adminSession()
    const context = await contextFor(
      browser,
      'ADMIN',
      language,
      language === 'es' ? 1440 : 390,
      admin,
    )
    try {
      const page = await signIn(context, 'ADMIN')
      await openBackup(page, language)
      await page.locator('#dealer-tab-profile').click()
      await expect(page.locator('.meta-channel-readiness')).toBeVisible()
      await expect(page.locator('.meta-channel-row')).toHaveCount(3)
      await page.locator('.meta-channel-readiness').scrollIntoViewIfNeeded()
      expect((await measure(page)).overflow).toBeLessThanOrEqual(1)
      await page.screenshot({
        path: `output/evidence/apx-g03-admin-${language}-channels.png`,
        fullPage: true,
      })
      writeFileSync(
        `output/evidence/apx-g03-admin-${language}-layout.json`,
        JSON.stringify(await measure(page), null, 2),
      )
    } finally {
      await closeContext(context)
      removeAdminSession(admin)
    }
  })
}
