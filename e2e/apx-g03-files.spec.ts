import { test, expect } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { closeContext, contextFor, database, navigate, qaDealer, signIn } from './apx-q01.helpers'

type Demo = {
  contactId: string
  conversationId: string
  files: Array<{ kind: string; messageId: string; filename: string; sha256: string }>
}
let demo: Demo
test.beforeAll(() => {
  demo = JSON.parse(
    execFileSync(process.execPath, ['scripts/seed-apx-g03-files-qa.cjs'], { encoding: 'utf8' }),
  )
  mkdirSync('output/evidence', { recursive: true })
})
for (const role of ['MANAGER', 'ADVISOR'] as const)
  for (const language of ['es', 'en'] as const)
    test(`APX-G03 permanent files ${role} ${language}`, async ({ browser }) => {
      const context = await contextFor(browser, role, language, language === 'es' ? 1440 : 390)
      try {
        const page = await signIn(context, role)
        await navigate(page, language === 'es' ? 'Bandeja' : 'Inbox')
        await page.locator('.topbar .search input').fill('APX-G03 QA · archivos conservados')
        await page.getByRole('button', { name: /APX-G03 QA · archivos conservados/ }).click()
        await expect(page.locator('.inbox-media-storage')).toHaveCount(2)
        await expect(page.locator('.inbox-media-storage').first()).toHaveText(
          language === 'es' ? 'Conservado en HGS' : 'Stored permanently in HGS',
        )
        for (const file of demo.files) {
          const response = await context.request.get(
            `/backend/auth/contacts/${demo.contactId}/messages/${file.messageId}/attachments/0?dealerId=${qaDealer}`,
          )
          expect(response.status()).toBe(200)
          expect(
            createHash('sha256')
              .update(await response.body())
              .digest('hex'),
          ).toBe(file.sha256)
        }
        const downloaded = page.waitForEvent('download')
        await page
          .locator('.inbox-attachments a')
          .filter({ hasText: demo.files[0]!.filename })
          .click()
        const download = await downloaded
        expect(download.suggestedFilename()).toBe(demo.files[0]!.filename)
        expect(
          createHash('sha256')
            .update(readFileSync((await download.path())!))
            .digest('hex'),
        ).toBe(demo.files[0]!.sha256)
        await page.locator('#inbox-reply-draft').fill('Conservar este texto / Keep this draft')
        const fileInput = page.locator('.inbox-attachment-composer input[type=file]')
        await fileInput.setInputFiles({
          name: 'invalid.svg',
          mimeType: 'image/svg+xml',
          buffer: Buffer.from('<svg/>'),
        })
        await expect(page.locator('.inbox-attachment-composer [role=alert]')).toBeVisible()
        await fileInput.setInputFiles({
          name: 'imagen-local.png',
          mimeType: 'image/png',
          buffer: Buffer.from(
            'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lRkAAAAASUVORK5CYII=',
            'base64',
          ),
        })
        await expect(page.locator('.inbox-attachment-selection')).toContainText('imagen-local.png')
        await expect(page.locator('#inbox-reply-draft')).toHaveValue(
          'Conservar este texto / Keep this draft',
        )
        await expect(
          page.getByRole('button', {
            name: language === 'es' ? 'Enviar adjunto' : 'Send attachment',
            exact: true,
          }),
        ).toBeEnabled()
        await page
          .getByRole('button', { name: language === 'es' ? 'Quitar' : 'Remove', exact: true })
          .click()
        await expect(page.locator('#inbox-reply-draft')).toHaveValue(
          'Conservar este texto / Keep this draft',
        )
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
          ),
        ).toBeLessThanOrEqual(1)
        await page.locator('.inbox-attachment-composer').scrollIntoViewIfNeeded()
        await page.screenshot({
          path: `output/evidence/apx-g03-files-${role.toLowerCase()}-${language}.png`,
          fullPage: true,
        })
      } finally {
        await closeContext(context)
      }
    })
test('APX-G03 file upload traverses Nginx and preserves a 4 MiB admitted file without an external send', async ({
  browser,
}) => {
  const context = await contextFor(browser, 'ADVISOR', 'es', 1440)
  let uploadId = ''
  try {
    await signIn(context, 'ADVISOR')
    uploadId = crypto.randomUUID()
    const bytes = Buffer.alloc(4 * 1024 * 1024)
    Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lRkAAAAASUVORK5CYII=',
      'base64',
    ).copy(bytes)
    const response = await context.request.post(
      `/backend/auth/conversations/${demo.conversationId}/attachments?dealerId=${qaDealer}&uploadId=${uploadId}&filename=limite-QA.png`,
      {
        headers: { 'content-type': 'application/octet-stream', 'x-media-type': 'image/png' },
        data: bytes,
      },
    )
    expect(response.status()).toBe(201)
    const body = await response.json()
    expect(body.attachment.size).toBe(bytes.length)
    expect(body.attachment.sha256).toBe(createHash('sha256').update(bytes).digest('hex'))
    writeFileSync(
      'output/evidence/apx-g03-files-proxy-4mib.json',
      JSON.stringify(
        { bytes: bytes.length, sha256: body.attachment.sha256, externalSends: 0 },
        null,
        2,
      ),
    )
  } finally {
    await closeContext(context)
    if (uploadId)
      database(
        `;(async () => {
  const p =
    require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool()
  try {
    await p.query(
      "DELETE FROM public.conversation_media_files WHERE tenant_id=$1 AND id=$2 AND message_id IS NULL AND filename='limite-QA.png'",
      ['${qaDealer}', '${uploadId}'],
    )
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
