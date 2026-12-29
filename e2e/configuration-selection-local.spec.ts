import { expect, test } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { closeContext, contextFor, navigate, signIn } from './apx-q01.helpers'

test('configuration selection shares the main navigation shading', async ({ browser }) => {
  const context = await contextFor(browser, 'MANAGER', 'es', 1440)
  mkdirSync('output/evidence/apx-g05-local', { recursive: true })
  try {
    const page = await signIn(context, 'MANAGER')
    await navigate(page, 'Bandeja')
    await expect(page.locator('.nav-item.is-active')).toHaveCSS(
      'background-color',
      'rgb(41, 43, 46)',
    )
    await expect(page.locator('.nav-item.is-active')).toHaveCSS('color', 'rgb(255, 255, 255)')
    const normal = await page.locator('.nav-item.is-active').evaluate((element) => {
      const css = getComputedStyle(element)
      return { background: css.backgroundColor, color: css.color, shadow: css.boxShadow }
    })
    await navigate(page, 'Configuración')
    const selected = page.locator('.configuration-nav-item.is-active')
    await expect(selected).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Perfil comercial', exact: true })).toBeVisible()
    const actual = await selected.evaluate((element) => {
      const css = getComputedStyle(element)
      return {
        background: css.backgroundColor,
        color: css.color,
        shadow: css.boxShadow,
        borders: [css.borderTopWidth, css.borderRightWidth, css.borderLeftWidth],
        radius: css.borderRadius,
      }
    })
    expect({ background: actual.background, color: actual.color, shadow: actual.shadow }).toEqual(
      normal,
    )
    expect(actual.borders).toEqual(['0px', '0px', '0px'])
    expect(actual.radius).toBe('0px')
    await page.screenshot({
      path: 'output/evidence/apx-g05-local/configuration-selection-desktop.png',
    })
    await page.setViewportSize({ width: 390, height: 844 })
    await page.locator('.mobile-menu').click()
    await expect(selected).toBeVisible()
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
    ).toBeLessThanOrEqual(1)
    await page.screenshot({
      path: 'output/evidence/apx-g05-local/configuration-selection-mobile.png',
    })
  } finally {
    await closeContext(context)
  }
})
