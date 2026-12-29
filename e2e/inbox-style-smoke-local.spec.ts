import { expect, test } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import {
  adminSession,
  closeContext,
  contextFor,
  navigate,
  removeAdminSession,
  signIn,
} from './apx-q01.helpers'

test.beforeAll(() => mkdirSync('output/evidence/inbox-layout-local/modules', { recursive: true }))
for (const role of ['MANAGER', 'ADMIN'] as const)
  for (const width of [1440, 390]) {
    test(`HGS Raster remains consistent across ${role} modules at ${width}`, async ({
      browser,
    }) => {
      test.setTimeout(90_000)
      const admin = role === 'ADMIN' ? adminSession() : undefined
      const context = await contextFor(browser, role, 'es', width, admin)
      try {
        const page = await signIn(context, role)
        const errors: string[] = []
        page.on('pageerror', (error) => errors.push(error.message))
        const modules =
          role === 'ADMIN'
            ? ['Resumen', 'Dealers', 'Usuarios', 'Actividad', 'Salud', 'Controles', 'Configuración']
            : [
                'Inicio',
                'Bandeja',
                'Contactos',
                'Oportunidades',
                'Inventario',
                'Tareas',
                'Automatizaciones',
                'SofIA',
                'Visitas',
                'Resultados',
                'Meta',
                'Configuración',
              ]
        for (const name of modules) {
          await navigate(page, name)
          await expect(page.locator('.breadcrumb strong')).toHaveText(name)
          await expect(page.locator('.content h1').first()).toBeVisible()
          await expect(
            page.locator('main#workspace-content').getByText(/^Cargando(?:\b|…|\.{3})/),
          ).toHaveCount(0)
          expect(
            await page.evaluate(
              () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
            ),
            name,
          ).toBeLessThanOrEqual(1)
          expect(
            await page
              .locator('.sidebar')
              .evaluate((element) => getComputedStyle(element).backgroundColor),
          ).toBe('rgb(17, 18, 20)')
          expect(
            await page
              .locator('.top-avatar')
              .evaluate((element) => getComputedStyle(element).backgroundColor),
          ).toBe('rgb(255, 107, 36)')
          await expect(page.locator('.sidebar .brand img')).toHaveAttribute(
            'src',
            '/hgs-apex-light.svg',
          )
          expect(
            await page
              .locator('main#workspace-content')
              .evaluate((element) => getComputedStyle(element).borderRadius),
          ).toBe('0px')
          await page.screenshot({
            path: `output/evidence/inbox-layout-local/modules/${role.toLowerCase()}-${width}-${name.toLowerCase()}.png`,
          })
        }
        expect(errors).toEqual([])
      } finally {
        await closeContext(context)
        if (admin) removeAdminSession(admin)
      }
    })
  }
