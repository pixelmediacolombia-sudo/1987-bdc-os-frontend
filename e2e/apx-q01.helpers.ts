import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import type { Browser, BrowserContext, Page } from '@playwright/test'
import { frontendUrl } from './local-target'

export const qaDealer = '240cfecd-e850-47e6-b426-c15910375bb9'
export const isolatedDealer = '72aa4bb9-18a5-4c76-9fd5-8ebd479b2b77'
export type QaRole = 'MANAGER' | 'ADVISOR' | 'ADMIN'
export const database = (script: string) =>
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
export const seedLanguageDemo = () =>
  JSON.parse(
    execFileSync(process.execPath, ['scripts/seed-apx-q01-qa.cjs'], { encoding: 'utf8' }),
  ) as {
    conversationId: string
    contactName: string
    messages: { direction: string; content: string }[]
  }
export const credentials = () =>
  Object.fromEntries(
    readFileSync('.env.qa.local', 'utf8')
      .split(/\r?\n/)
      .filter(Boolean)
      .map((line) => {
        const i = line.indexOf('=')
        return [line.slice(0, i), line.slice(i + 1)]
      }),
  )

export function adminSession() {
  return JSON.parse(
    database(
      `;(async () => {
  const p =
    require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool()
  try {
    const user = (
      await p.query(
        "SELECT id::text FROM public.app_users WHERE account_type='admin' AND status='active' ORDER BY created_at LIMIT 1",
      )
    ).rows[0]
    if (!user) throw new Error('Existing administrator required')
    const crypto = require('crypto'),
      token = crypto.randomBytes(32).toString('base64url'),
      hash = crypto.createHash('sha256').update(token).digest('hex')
    await p.query(
      "INSERT INTO public.app_sessions (user_id,token_hash,expires_at) VALUES ($1,$2,now()+interval '45 minutes')",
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
  ) as { id: string; token: string; hash: string }
}

export function removeAdminSession(session: ReturnType<typeof adminSession>) {
  database(
    `;(async () => {
  const p =
    require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool()
  try {
    await p.query('DELETE FROM public.app_sessions WHERE user_id=$1 AND token_hash=$2', [
      ${JSON.stringify(session.id)},
      ${JSON.stringify(session.hash)},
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

export async function contextFor(
  browser: Browser,
  role: QaRole,
  language: 'es' | 'en',
  width: number,
  admin?: ReturnType<typeof adminSession>,
) {
  const context = await browser.newContext({ viewport: { width, height: 900 } })
  await context.route('**/*', (route) => {
    const request = route.request(),
      url = new URL(request.url())
    if (!['localhost', '127.0.0.1', '::1'].includes(url.hostname))
      return route.abort('blockedbyclient')
    if (
      !['GET', 'HEAD'].includes(request.method()) &&
      !/\/auth\/(login|logout)$/.test(url.pathname)
    )
      return route.abort('blockedbyclient')
    return route.continue()
  })
  // Exercise both UI languages without saving or resetting the dealer's preferences.
  await context.route('**/backend/auth/dealer/**', async (route) => {
    if (
      route.request().method() !== 'GET' ||
      !/\/(profile|preferences)\?/.test(route.request().url())
    )
      return route.continue()
    const response = await route.fetch(),
      body = await response.json()
    if (body.profile) body.profile.language = language
    if (body.preferences) body.preferences.language = language
    await route.fulfill({ response, json: body })
  })
  await context.addInitScript(
    (locale) => localStorage.setItem('bdc-os:dealer-language', locale),
    language,
  )
  if (role === 'ADMIN') {
    if (!admin) throw new Error('Existing administrator session required')
    await context.addCookies([
      {
        name: 'bdc_os_session',
        value: admin.token,
        url: frontendUrl,
        httpOnly: true,
        sameSite: 'Lax',
      },
    ])
  }
  return context
}

export async function signIn(context: BrowserContext, role: QaRole) {
  const page = await context.newPage()
  page.setDefaultTimeout(15_000)
  await page.goto(frontendUrl)
  if (role !== 'ADMIN') {
    const qa = credentials()
    await page.getByLabel(/^(Correo electrónico|Email address)$/).fill(qa[`QA_META_${role}_EMAIL`])
    await page.getByLabel(/^(Contraseña|Password)$/).fill(qa[`QA_META_${role}_PASSWORD`])
    await page.getByRole('button', { name: /^(Entrar|Sign in)$/ }).click()
  }
  await page.locator('.app-shell').waitFor()
  return page
}

export async function closeContext(context: BrowserContext) {
  // Let preference/query overrides finish before disposing their response bodies.
  await context.unrouteAll({ behavior: 'wait' })
  await context.close()
}

export async function navigate(page: Page, label: string) {
  const menu = page.locator('.mobile-menu')
  if (await menu.isVisible()) await menu.click()
  await page.locator('.sidebar nav').getByRole('button', { name: label, exact: true }).click()
}

export async function measure(page: Page) {
  return page.evaluate(() => {
    const visible = (element: Element) => {
      const r = element.getBoundingClientRect()
      return (
        r.width > 0 &&
        r.height > 0 &&
        !element.closest('[inert], [hidden]') &&
        getComputedStyle(element).visibility !== 'hidden'
      )
    }
    const controls = Array.from(
      document.querySelectorAll<
        HTMLButtonElement | HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
      >('.content button,.content input,.content select,.content textarea'),
    ).filter(visible)
    return {
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      language: document.documentElement.lang,
      mains: document.querySelectorAll('main').length,
      headings: Array.from(document.querySelectorAll('.content h1')).map((e) => e.textContent),
      unnamed: controls
        .filter(
          (e) =>
            !e.matches(':disabled') &&
            !e.getAttribute('aria-label') &&
            !e.getAttribute('aria-labelledby') &&
            !('labels' in e && e.labels?.length) &&
            !e.textContent?.trim() &&
            !e.title,
        )
        .map((e) => ({ tag: e.tagName, class: e.className })),
    }
  })
}
