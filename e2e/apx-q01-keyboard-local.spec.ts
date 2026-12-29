import { test, expect } from '@playwright/test'
import { closeContext, contextFor, measure, navigate, signIn } from './apx-q01.helpers'

test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } })
test('APX-Q01 mobile navigation, dialog focus, Escape and unsaved-work keyboard guards', async ({
  browser,
}) => {
  test.setTimeout(180_000)
  const context = await contextFor(browser, 'MANAGER', 'es', 390)
  try {
    const page = await signIn(context, 'MANAGER')
    await page.keyboard.press('Tab')
    await expect(page.locator('.app-skip-link')).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.locator('#workspace-content')).toBeFocused()
    const menu = page.getByRole('button', { name: 'Abrir navegación', exact: true })
    await menu.click()
    await expect(menu).toHaveAttribute('aria-expanded', 'true')
    const navigation = page.getByRole('dialog', { name: 'Navegación principal', exact: true })
    await expect(navigation).toBeVisible()
    await expect
      .poll(() => page.locator('.main-column').evaluate((e) => (e as HTMLElement).inert))
      .toBe(true)
    const first = navigation.getByRole('button', { name: 'Cerrar navegación', exact: true })
    const last = navigation.getByRole('button', { name: 'Cerrar sesión', exact: true })
    await last.focus()
    await page.keyboard.press('Tab')
    await expect(first).toBeFocused()
    await page.keyboard.press('Shift+Tab')
    await expect(last).toBeFocused()
    await page.screenshot({
      path: 'output/evidence/apx-q01-teclado-menu-movil-local-2026-12-28.png',
      fullPage: true,
    })
    await page.keyboard.press('Escape')
    await expect(menu).toHaveAttribute('aria-expanded', 'false')
    await expect(menu).toBeFocused()
    await expect
      .poll(() => page.locator('.sidebar').evaluate((e) => (e as HTMLElement).inert))
      .toBe(true)
    await menu.click()
    await page.setViewportSize({ width: 1024, height: 900 })
    await expect
      .poll(() => page.locator('.sidebar').evaluate((e) => (e as HTMLElement).inert))
      .toBe(false)
    await expect
      .poll(() => page.locator('.main-column').evaluate((e) => (e as HTMLElement).inert))
      .toBe(false)
    await page.setViewportSize({ width: 320, height: 844 })
    await navigate(page, 'Visitas')
    const open = page.getByRole('button', { name: 'Nueva cita', exact: true })
    await open.click()
    const appointment = page.getByRole('dialog', { name: 'Nueva cita', exact: true })
    await expect(appointment.getByLabel('Nombre de la cita', { exact: true })).toBeFocused()
    await appointment.getByRole('button', { name: 'Guardar cita', exact: true }).focus()
    await page.keyboard.press('Tab')
    await expect(appointment.getByRole('button', { name: 'Cerrar', exact: true })).toBeFocused()
    await page.screenshot({
      path: 'output/evidence/apx-q01-teclado-cita-320-local-2026-12-28.png',
      fullPage: true,
    })
    await page.keyboard.press('Escape')
    await expect(appointment).toHaveCount(0)
    await expect(open).toBeFocused()
    expect((await measure(page)).overflow).toBeLessThanOrEqual(1)
    await navigate(page, 'SofIA')
    const name = page.getByRole('textbox', { name: 'Nombre', exact: true })
    await name.fill('APX-Q01 · borrador local sin guardar')
    await navigate(page, 'Inicio')
    const guard = page.getByRole('alertdialog', { name: 'Cambios sin guardar', exact: true })
    await expect(guard).toBeVisible()
    const stay = guard.getByRole('button', { name: 'Permanecer aquí', exact: true })
    const discard = guard.getByRole('button', { name: 'Descartar y continuar', exact: true })
    await discard.focus()
    await page.keyboard.press('Tab')
    await expect(stay).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(guard).toHaveCount(0)
    await expect(name).toHaveValue('APX-Q01 · borrador local sin guardar')
    await navigate(page, 'Inicio')
    await expect(guard).toBeVisible()
    await page.screenshot({
      path: 'output/evidence/apx-q01-teclado-cambios-pendientes-local-2026-12-28.png',
      fullPage: true,
    })
    await guard.getByRole('button', { name: 'Descartar y continuar', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Resumen de hoy', exact: true })).toBeVisible()
  } finally {
    await closeContext(context)
  }
})
