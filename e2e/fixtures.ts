import { test as base, expect, type Page } from '@playwright/test'

export const test = base.extend<{ page: Page }>({
  page: async ({ page }, use) => {
    await page.route('**/*', (route) => {
      const url = new URL(route.request().url())
      if (url.protocol !== 'http:' && url.protocol !== 'https:') return route.continue()
      if (url.hostname === 'localhost' || url.hostname === '127.0.0.1' || url.hostname === '::1') {
        return route.continue()
      }
      return route.abort('blockedbyclient')
    })
    // Keep unspecified dealer APIs deterministic without hiding the local
    // admin endpoints exercised against Docker by the admin E2E specs.
    await page.route('**/backend/auth/**', (route) => {
      const url = new URL(route.request().url())
      if (url.pathname.endsWith('/session') || url.pathname.includes('/admin/'))
        return route.continue()
      const body = url.pathname.endsWith('/automation/workflow-folders')
        ? { folders: [] }
        : url.pathname.endsWith('/automation/workflows')
          ? { workflows: [] }
          : url.pathname.endsWith('/contacts/dealers')
            ? { dealers: [] }
            : url.pathname.endsWith('/contacts')
              ? {
                  contacts: [],
                  total: 0,
                  limit: Number(url.searchParams.get('limit') ?? 10),
                  offset: Number(url.searchParams.get('offset') ?? 0),
                }
              : url.pathname.endsWith('/opportunities')
                ? { opportunities: [] }
                : url.pathname.endsWith('/conversations')
                  ? { conversations: [], total: 0 }
                  : url.pathname.endsWith('/notifications')
                    ? { notifications: [] }
                    : url.pathname.endsWith('/conversations/assignees')
                      ? { assignees: [] }
                      : url.pathname.endsWith('/conversation-agents')
                        ? { agents: [] }
                        : url.pathname.endsWith('/dashboard')
                          ? {
                              metrics: {
                                unreadConversations: 0,
                                newContacts: 0,
                                activeOpportunities: 0,
                                pipelineValueCents: '0',
                              },
                              attention: [],
                              activities: [],
                            }
                          : {}
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(body),
      })
    })
    // Keep tests isolated from the developer's local auth session. Individual
    // specs register more specific routes for the API behavior they exercise.
    await page.route('**/backend/auth/notifications**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ notifications: [] }),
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
    await page.route('**/backend/auth/conversation-agents**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ agents: [] }),
      }),
    )
    await page.route('**/backend/auth/automation/workflow-folders**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ folders: [] }),
      }),
    )
    await use(page)
  },
})

export { expect }
export type { Page }
