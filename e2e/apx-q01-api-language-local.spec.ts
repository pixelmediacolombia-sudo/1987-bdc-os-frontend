import { test, expect } from '@playwright/test'
import {
  closeContext,
  contextFor,
  database,
  isolatedDealer,
  navigate,
  qaDealer,
  seedLanguageDemo,
  signIn,
} from './apx-q01.helpers'
import { frontendUrl } from './local-target'

test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } })
const fingerprint = () =>
  database(
    `;(async () => {
  const p =
    require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool()
  try {
    const r = await p.query(
      "SELECT jsonb_build_object('users',(SELECT jsonb_agg(jsonb_build_object('id',id,'email',email,'password_hash',password_hash,'status',status) ORDER BY id) FROM public.app_users WHERE email=ANY($1::text[])),'memberships',(SELECT jsonb_agg(to_jsonb(m) ORDER BY m.user_id) FROM public.user_tenant_memberships m JOIN public.app_users u ON u.id=m.user_id WHERE u.email=ANY($1::text[])),'contacts',(SELECT jsonb_agg(to_jsonb(c) ORDER BY c.id) FROM public.contacts c WHERE c.provider_contact_id LIKE 'manual:qa-permanent:%'),'messages',(SELECT jsonb_agg(to_jsonb(m) ORDER BY m.id) FROM public.messages m JOIN public.conversations cv ON cv.id=m.conversation_id JOIN public.contacts c ON c.id=cv.contact_id WHERE c.provider_contact_id LIKE 'manual:qa-permanent:%'),'profile',(SELECT to_jsonb(s) FROM public.dealer_profile_settings s WHERE s.tenant_id=$2::uuid)) AS state",
      [
        ['qa.meta.gestor@hgs.test', 'qa.meta.asesor@hgs.test'],
        '${qaDealer}',
      ],
    )
    console.log(
      require('crypto').createHash('sha256').update(JSON.stringify(r.rows[0].state)).digest('hex'),
    )
  } finally {
    await p.end()
  }
})().catch((e) => {
  console.error(e.message)
  process.exit(1)
})
`,
  ).trim()

test('APX-Q01 regional preferences are read-only, isolated and available to both QA roles without settings access', async ({
  browser,
}) => {
  test.setTimeout(120_000)
  seedLanguageDemo()
  const before = fingerprint()
  const anonymous = await browser.newContext()
  try {
    expect(
      (
        await anonymous.request.get(
          `${frontendUrl}/backend/auth/dealer/preferences?dealerId=${qaDealer}`,
        )
      ).status(),
    ).toBe(401)
  } finally {
    await anonymous.close()
  }
  for (const role of ['MANAGER', 'ADVISOR'] as const) {
    const context = await contextFor(browser, role, 'es', 1440)
    try {
      const page = await signIn(context, role)
      for (let index = 0; index < 2; index++) {
        const response = await page.request.get(
          `${frontendUrl}/backend/auth/dealer/preferences?dealerId=${qaDealer}`,
        )
        expect(response.status()).toBe(200)
        const body = await response.json()
        expect(Object.keys(body)).toEqual(['preferences'])
        expect(Object.keys(body.preferences).sort()).toEqual([
          'currency',
          'dealerId',
          'language',
          'timezone',
        ])
        expect(body.preferences.dealerId).toBe(qaDealer)
        expect(['es', 'en']).toContain(body.preferences.language)
      }
      expect(
        (
          await page.request.get(
            `${frontendUrl}/backend/auth/dealer/preferences?dealerId=${isolatedDealer}`,
          )
        ).status(),
      ).toBe(403)
      expect(
        (
          await page.request.get(
            `${frontendUrl}/backend/auth/dealer/preferences?dealerId=${qaDealer}&extra=1`,
          )
        ).status(),
      ).toBe(400)
      expect(
        (
          await page.request.get(`${frontendUrl}/backend/auth/dealer/profile?dealerId=${qaDealer}`)
        ).status(),
      ).toBe(role === 'ADVISOR' ? 403 : 200)
      if (role === 'ADVISOR') {
        for (const kind of ['contacts', 'cohorts', 'meta-signals']) {
          const params = new URLSearchParams({
            dealerId: qaDealer,
            ...(kind !== 'meta-signals' ? { from: '2026-12-01', to: '2026-12-28' } : {}),
          })
          expect(
            (
              await page.request.get(`${frontendUrl}/backend/auth/reports/${kind}?${params}`)
            ).status(),
          ).toBe(403)
        }
      }
    } finally {
      await closeContext(context)
    }
  }
  expect(fingerprint()).toBe(before)
})

test('APX-Q01 GUI language preserves permanent incoming/outgoing message text and typed drafts', async ({
  browser,
}) => {
  test.setTimeout(150_000)
  const demo = seedLanguageDemo(),
    before = fingerprint()
  for (const language of ['es', 'en'] as const)
    for (const role of ['MANAGER', 'ADVISOR'] as const) {
      const context = await contextFor(browser, role, language, 390)
      try {
        const page = await signIn(context, role)
        await expect(page.locator('html')).toHaveAttribute('lang', language)
        await navigate(page, language === 'en' ? 'Inbox' : 'Bandeja')
        const preview = page
          .locator('.inbox-conversation-card')
          .filter({ hasText: demo.contactName })
        await expect(preview.locator('.inbox-card-preview')).toHaveText('Inventario')
        await preview.click()
        const history = page.getByRole('region', {
          name: language === 'en' ? 'Message history' : 'Historial de mensajes',
          exact: true,
        })
        await expect(history.locator('.inbox-message')).toHaveCount(4)
        for (const message of demo.messages) {
          await expect(
            history
              .locator(
                message.direction === 'outbound'
                  ? '.inbox-message.outbound'
                  : '.inbox-message:not(.outbound)',
              )
              .locator('p')
              .filter({ hasText: new RegExp(`^${message.content}$`) }),
          ).toHaveText(message.content)
        }
        const draft = page.locator('#inbox-reply-draft')
        await draft.fill('Cancelar · texto original del asesor / Keep my original draft')
        await history.focus()
        await page.keyboard.press('End')
        await expect(draft).toHaveValue(
          'Cancelar · texto original del asesor / Keep my original draft',
        )
        await page.screenshot({
          path: `output/evidence/apx-q01-mensajes-originales-${role.toLowerCase()}-${language}-local-2026-12-28.png`,
          fullPage: true,
          animations: 'disabled',
        })
        await navigate(page, language === 'en' ? 'Contacts' : 'Contactos')
        await page
          .locator('.contacts-table tbody tr')
          .filter({ hasText: demo.contactName })
          .locator('.contact-primary')
          .click()
        await expect(page.locator('.contact-message')).toHaveCount(4)
        for (const message of demo.messages) {
          const direction =
            message.direction === 'outbound'
              ? '.contact-message.outbound'
              : '.contact-message:not(.outbound)'
          await expect(
            page
              .locator(direction)
              .locator('p')
              .filter({ hasText: new RegExp(`^${message.content}$`) }),
          ).toHaveText(message.content)
        }
        await page.locator('.contact-message').last().scrollIntoViewIfNeeded()
        await page.screenshot({
          path: `output/evidence/apx-q01-contactos-mensajes-${role.toLowerCase()}-${language}-local-2026-12-28.png`,
          fullPage: true,
          animations: 'disabled',
        })
      } finally {
        await closeContext(context)
      }
    }
  expect(fingerprint()).toBe(before)
})
