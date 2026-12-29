import { backendUrl, frontendUrl, postgresDb, composeArgs } from './local-target'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { expect, test } from './fixtures'

const psql = (sql: string) =>
  execFileSync(
    'docker',
    [
      ...composeArgs,
      'exec',
      '-T',
      'postgres',
      'psql',
      '-U',
      'bdc_local',
      '-d',
      postgresDb,
      '-v',
      'ON_ERROR_STOP=1',
      '-c',
      sql,
    ],
    { cwd: process.cwd(), encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  )
const dealerId = randomUUID()
const userId = randomUUID()
const advisorId = randomUUID()
const contactId = randomUUID()
const conversationId = randomUUID()
const taskId = randomUUID()
const stamp = Date.now()
const email = `qa-settings-${stamp}@example.test`
const sessionToken = randomBytes(32).toString('base64url')
const sessionHash = createHash('sha256').update(sessionToken).digest('hex')

test.beforeAll(() => {
  psql(
    `INSERT INTO public.tenants (dealer_id,dealer_name,timezone,policy_version,status,sofia_enabled,qualification_flow_enabled,qualification_signal_enabled) VALUES ('${dealerId}','QA Settings ${stamp}','America/Bogota','qa-local','active',false,false,false)`,
  )
  psql(`INSERT INTO public.dealer_profile_settings (tenant_id) VALUES ('${dealerId}')`)
  psql(
    `INSERT INTO public.app_users (id,email,display_name,account_type,status) VALUES ('${userId}','${email}','QA Settings','user','active')`,
  )
  psql(
    `INSERT INTO public.user_tenant_memberships (user_id,tenant_id,role) VALUES ('${userId}','${dealerId}','manager')`,
  )
  psql(
    `INSERT INTO public.app_users (id,email,display_name,account_type,status) VALUES ('${advisorId}','qa-advisor-${stamp}@example.test','QA Asesor','user','active')`,
  )
  psql(
    `INSERT INTO public.user_tenant_memberships (user_id,tenant_id,role) VALUES ('${advisorId}','${dealerId}','advisor')`,
  )
  psql(
    `INSERT INTO public.contacts (id,tenant_id,provider_contact_id,display_name,phone,preferred_language,consent_state) VALUES ('${contactId}','${dealerId}','qa:${contactId}','QA Contacto ${stamp}','+1555${String(stamp).slice(-7)}','es','unknown')`,
  )
  psql(
    `INSERT INTO public.conversations (id,tenant_id,contact_id,provider_conversation_id,channel,state,last_activity) VALUES ('${conversationId}','${dealerId}','${contactId}','qa:${conversationId}','messenger','open',now())`,
  )
  psql(
    `INSERT INTO public.crm_tasks (id,tenant_id,contact_id,source_entity_type,source_entity_id,title,status) VALUES ('${taskId}','${dealerId}','${contactId}','contact','${contactId}','QA seguimiento ${stamp}','open')`,
  )
  psql(
    `INSERT INTO public.app_sessions (user_id,token_hash,expires_at) VALUES ('${userId}','${sessionHash}',now()+interval '30 minutes')`,
  )
})

test('dealer sees real contacts, inbox, tasks and report filters, then updates a task', async ({
  page,
}) => {
  expect(
    (
      await fetch(`${backendUrl}/auth/admin/platform/controls`, {
        headers: { cookie: `bdc_os_session=${sessionToken}` },
      })
    ).status,
  ).toBe(403)
  await page.unroute('**/backend/auth/**')
  await page
    .context()
    .addCookies([{ name: 'bdc_os_session', value: sessionToken, url: frontendUrl }])
  await page.goto('/')
  await page.getByRole('button', { name: 'Contactos', exact: true }).click()
  await expect(
    page.getByRole('button', { name: `Abrir ficha de QA Contacto ${stamp}` }),
  ).toBeVisible()
  await page.getByRole('button', { name: `Abrir ficha de QA Contacto ${stamp}` }).click()
  await expect(page.getByRole('dialog')).toContainText(`QA Contacto ${stamp}`)
  await page.getByRole('button', { name: 'Cerrar ficha' }).click()

  await page.getByRole('button', { name: 'Bandeja', exact: true }).click()
  await expect(page.getByText(`QA Contacto ${stamp}`).first()).toBeVisible()
  await page
    .locator('.inbox-conversation-card')
    .filter({ hasText: `QA Contacto ${stamp}` })
    .click()
  const assigned = page.waitForResponse(
    (response) =>
      response.url().includes(`/backend/auth/conversations/${conversationId}`) &&
      response.request().method() === 'PATCH',
  )
  await page.getByLabel('Asignar conversación').selectOption(advisorId)
  expect((await assigned).status()).toBe(200)
  const unread = page.waitForResponse(
    (response) =>
      response.url().includes(`/backend/auth/conversations/${conversationId}`) &&
      response.request().method() === 'PATCH',
  )
  await page.getByRole('button', { name: 'Marcar no leída' }).click()
  expect((await unread).status()).toBe(200)
  await expect(
    page.locator('.inbox-conversation-card').filter({ hasText: `QA Contacto ${stamp}` }),
  ).toContainText('No leída')
  const read = page.waitForResponse(
    (response) =>
      response.url().includes(`/backend/auth/conversations/${conversationId}`) &&
      response.request().method() === 'PATCH',
  )
  await page.getByRole('button', { name: 'Marcar leída' }).click()
  expect((await read).status()).toBe(200)
  await expect(
    page.locator('.inbox-conversation-card').filter({ hasText: `QA Contacto ${stamp}` }),
  ).toContainText('Leída')

  await page.getByRole('button', { name: 'Tareas', exact: true }).click()
  await expect(page.getByText(`QA seguimiento ${stamp}`)).toBeVisible()
  await page.getByLabel(`Estado de QA seguimiento ${stamp}`).selectOption('completed')
  await expect(page.getByText(`QA seguimiento ${stamp}`)).toHaveCount(0)
  await page.getByRole('button', { name: 'Completadas' }).click()
  await expect(page.getByText(`QA seguimiento ${stamp}`)).toBeVisible()

  await page.getByRole('button', { name: 'Reportes', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Resultados' })).toBeVisible()
  await expect(
    page
      .getByRole('region', { name: 'Resumen de contactos' })
      .getByText('1', { exact: true })
      .first(),
  ).toBeVisible()
  await page.getByLabel('Filtrar por canal').selectOption('instagram')
  await expect(
    page
      .getByRole('region', { name: 'Resumen de contactos' })
      .getByText('0', { exact: true })
      .first(),
  ).toBeVisible()
})

test('dealer saves availability and schedules a linked appointment through Docker', async ({
  page,
}) => {
  await page.unroute('**/backend/auth/**')
  await page
    .context()
    .addCookies([{ name: 'bdc_os_session', value: sessionToken, url: frontendUrl }])
  await page.goto('/')
  await page.getByRole('button', { name: 'Visitas', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Visitas' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Disponibilidad' })).toBeEnabled()
  await page.getByRole('button', { name: 'Disponibilidad' }).click()
  const availability = page.getByRole('dialog', { name: 'Disponibilidad semanal' })
  await expect(availability).toBeVisible()
  const monday = availability.getByRole('checkbox', { name: 'Lunes' })
  if (!(await monday.isChecked())) await monday.check()
  const firstSave = page.waitForResponse(
    (response) =>
      response.url().includes('/backend/auth/calendar/availability') &&
      response.request().method() === 'PUT',
  )
  await availability.getByRole('button', { name: 'Guardar disponibilidad' }).click()
  const firstSaveResponse = await firstSave
  expect(firstSaveResponse.status(), await firstSaveResponse.text()).toBe(200)
  await expect(availability).toHaveCount(0)
  await page.getByRole('button', { name: 'Disponibilidad' }).click()
  const secondSave = page.waitForResponse(
    (response) =>
      response.url().includes('/backend/auth/calendar/availability') &&
      response.request().method() === 'PUT',
  )
  await availability.getByRole('button', { name: 'Guardar disponibilidad' }).click()
  const secondSaveResponse = await secondSave
  expect(secondSaveResponse.status(), await secondSaveResponse.text()).toBe(200)
  await expect(availability).toHaveCount(0)

  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
  const date = new Date(`${today}T12:00:00Z`)
  const daysUntilMonday = (8 - date.getUTCDay()) % 7 || 7
  date.setUTCDate(date.getUTCDate() + daysUntilMonday)
  const appointmentDate = date.toISOString().slice(0, 10)
  const title = `QA cita ${stamp}`
  await page.getByRole('button', { name: 'Nueva cita', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Nueva cita' })
  await dialog.getByLabel('Nombre de la cita').fill(title)
  await dialog.getByLabel('Fecha').fill(appointmentDate)
  await dialog.getByLabel('Hora de inicio').fill('10:00')
  await dialog.getByLabel('Contacto').selectOption(contactId)
  const created = page.waitForResponse(
    (response) =>
      response.url().includes('/backend/auth/appointments') &&
      response.request().method() === 'POST',
  )
  await dialog.getByRole('button', { name: 'Guardar cita' }).click()
  expect((await created).status()).toBe(201)
  await expect(dialog).toHaveCount(0)
  await page.getByRole('button', { name: 'Semana siguiente' }).click()
  await expect(page.getByText(title).first()).toBeVisible()

  await page.getByRole('button', { name: 'Nueva cita', exact: true }).click()
  const collisionDialog = page.getByRole('dialog', { name: 'Nueva cita' })
  await collisionDialog.getByLabel('Nombre de la cita').fill(`QA conflicto ${stamp}`)
  await collisionDialog.getByLabel('Fecha').fill(appointmentDate)
  await collisionDialog.getByLabel('Hora de inicio').fill('10:00')
  await collisionDialog.getByLabel('Contacto').selectOption(contactId)
  const overlap = page.waitForResponse(
    (response) =>
      response.url().includes('/backend/auth/appointments') &&
      response.request().method() === 'POST',
  )
  await collisionDialog.getByRole('button', { name: 'Guardar cita' }).click()
  expect((await overlap).status()).toBe(409)
  await expect(page.locator('.calendar-error')).toContainText('Ese responsable ya tiene una cita')
  await expect(collisionDialog).toBeVisible()

  await collisionDialog.getByLabel('Hora de inicio').fill('18:15')
  const outsideHours = page.waitForResponse(
    (response) =>
      response.url().includes('/backend/auth/appointments') &&
      response.request().method() === 'POST',
  )
  await collisionDialog.getByRole('button', { name: 'Guardar cita' }).click()
  expect((await outsideHours).status()).toBe(400)
  await expect(page.locator('.calendar-error')).toContainText('horario')
  await collisionDialog.getByRole('button', { name: 'Cancelar' }).click()

  await page.locator('.calendar-day-heading').first().click()
  await page.getByRole('button', { name: 'Reprogramar' }).click()
  const rescheduleDialog = page.getByRole('dialog', { name: 'Reprogramar cita' })
  await expect(rescheduleDialog).toContainText(title)
  await rescheduleDialog.getByLabel('Hora de inicio').fill('11:00')
  const rescheduled = page.waitForResponse(
    (response) =>
      response.url().includes('/backend/auth/appointments/') &&
      response.request().method() === 'PATCH',
  )
  await rescheduleDialog.getByRole('button', { name: 'Guardar nueva hora' }).click()
  const rescheduledResponse = await rescheduled
  expect(rescheduledResponse.status(), await rescheduledResponse.text()).toBe(200)
  expect(rescheduledResponse.request().postDataJSON()).toMatchObject({
    startsAtLocal: `${appointmentDate}T11:00`,
    endsAtLocal: `${appointmentDate}T12:00`,
  })
  await expect(rescheduleDialog).toHaveCount(0)
  await expect(page.locator('.calendar-agenda-item').filter({ hasText: title })).toContainText(
    '11:00',
  )
})
test.afterAll(() => {
  psql(`DELETE FROM public.app_sessions WHERE token_hash='${sessionHash}'`)
  psql(`DELETE FROM public.user_tenant_memberships WHERE tenant_id='${dealerId}'`)
  psql(`DELETE FROM public.tenants WHERE dealer_id='${dealerId}'`)
  psql(`DELETE FROM public.app_users WHERE id='${userId}'`)
  psql(`DELETE FROM public.app_users WHERE id='${advisorId}'`)
})

test('dealer saves real profile settings and exercises a scoped API token from Chrome', async ({
  page,
}) => {
  await page.unroute('**/backend/auth/**')
  await page
    .context()
    .addCookies([{ name: 'bdc_os_session', value: sessionToken, url: frontendUrl }])
  await page.goto('/')
  await page.getByRole('button', { name: 'Configuración', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Perfil comercial' })).toBeVisible()
  await page.getByLabel('Correo de contacto').fill(email)
  await page.getByLabel('Zona horaria').fill('America/Bogota')
  await page.getByRole('button', { name: 'Guardar cambios' }).click()
  await expect(page.getByRole('status')).toContainText('Cambios guardados.')
  await page.reload()
  await expect(page.getByLabel('Correo de contacto')).toHaveValue(email)

  await page.getByRole('button', { name: 'Integración API' }).click()
  await expect(page.getByText('Aún no has creado tokens API.')).toBeVisible()
  await page.getByRole('button', { name: 'Crear token' }).click()
  await page.getByLabel('Nombre del token').fill(`QA Chrome ${stamp}`)
  await page.getByRole('button', { name: 'Continuar' }).click()
  await page.getByRole('checkbox', { name: /Leer contactos/ }).check()
  await page.getByRole('button', { name: 'Crear token' }).click()
  const secretDialog = page.getByRole('dialog', { name: 'Copia tu token ahora' })
  await expect(secretDialog).toBeVisible()
  const secret = await secretDialog.locator('code').innerText()
  expect(secret).toMatch(/^hgs_/)
  expect(
    (
      await fetch(`${backendUrl}/api/v1/contacts`, {
        headers: { authorization: `Bearer ${secret}` },
      })
    ).status,
  ).toBe(200)
  expect(
    (
      await fetch(`${backendUrl}/api/v1/conversations`, {
        headers: { authorization: `Bearer ${secret}` },
      })
    ).status,
  ).toBe(403)
  await secretDialog.getByRole('button', { name: 'Cerrar' }).click()
  await page.getByRole('button', { name: 'Revocar', exact: true }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Revocar y eliminar' }).click()
  await expect(page.getByText('Aún no has creado tokens API.')).toBeVisible()
  expect(
    (
      await fetch(`${backendUrl}/api/v1/contacts`, {
        headers: { authorization: `Bearer ${secret}` },
      })
    ).status,
  ).toBe(401)
})

test('dealer previews and persists its own policy from the real settings screen', async ({
  page,
}) => {
  await page.unroute('**/backend/auth/**')
  await page
    .context()
    .addCookies([{ name: 'bdc_os_session', value: sessionToken, url: frontendUrl }])
  await page.goto('/')
  await page.getByRole('button', { name: 'Configuración', exact: true }).click()
  await page.getByRole('button', { name: 'Políticas del dealer' }).click()
  await expect(page.getByRole('heading', { name: 'Valores del dealer' })).toBeVisible()
  await page.getByLabel('Mínimo Sedán').fill('2500')
  const preview = page.waitForResponse(
    (response) =>
      response.url().includes('/backend/auth/dealer/policies/') &&
      response.request().method() === 'POST',
  )
  await page.getByRole('button', { name: 'Revisar cambios' }).click()
  expect((await preview).status()).toBe(200)
  await expect(page.getByRole('region', { name: 'Vista previa de la política' })).toBeVisible()
  const saved = page.waitForResponse(
    (response) =>
      response.url().includes('/backend/auth/dealer/policies/') &&
      response.request().method() === 'PUT',
  )
  await page.getByRole('button', { name: 'Guardar versión' }).click()
  expect((await saved).status()).toBe(200)
  await page.reload()
  await expect(page.getByLabel('Mínimo Sedán')).toHaveValue('2500')
})

test('dealer creates and edits a contact through the real directory', async ({ page }) => {
  await page.unroute('**/backend/auth/**')
  await page
    .context()
    .addCookies([{ name: 'bdc_os_session', value: sessionToken, url: frontendUrl }])
  await page.goto('/')
  await page.getByRole('button', { name: 'Contactos', exact: true }).click()
  await page
    .locator('.contacts-heading-actions')
    .getByRole('button', { name: 'Nuevo contacto' })
    .click()
  const dialog = page.getByRole('dialog', { name: 'Nuevo contacto' })
  await dialog.getByLabel('Nombre').fill(`QA nuevo ${stamp}`)
  await dialog.getByLabel('Correo electrónico').fill(`qa-new-${stamp}@example.test`)
  const created = page.waitForResponse(
    (response) =>
      response.url().endsWith('/backend/auth/contacts') && response.request().method() === 'POST',
  )
  await dialog.getByRole('button', { name: 'Crear contacto' }).click()
  const createResponse = await created
  expect(createResponse.status()).toBe(201)
  const newContactId = ((await createResponse.json()) as { contact: { id: string } }).contact.id
  const drawer = page.getByRole('dialog', { name: `QA nuevo ${stamp}` })
  await expect(drawer).toBeVisible()
  await drawer.getByRole('button', { name: 'Editar' }).click()
  const editor = page.getByRole('dialog', { name: 'Editar contacto' })
  await editor.getByLabel('Nombre').fill(`QA editado ${stamp}`)
  const updated = page.waitForResponse(
    (response) =>
      response.url().includes(`/backend/auth/contacts/${newContactId}`) &&
      response.request().method() === 'PATCH',
  )
  await editor.getByRole('button', { name: 'Guardar cambios' }).click()
  expect((await updated).status()).toBe(200)
  await expect(page.getByRole('dialog', { name: `QA editado ${stamp}` })).toBeVisible()
  const detail = await fetch(`${backendUrl}/auth/contacts/${newContactId}?dealerId=${dealerId}`, {
    headers: { cookie: `bdc_os_session=${sessionToken}` },
  })
  expect(detail.status).toBe(200)
  expect(((await detail.json()) as { contact: { displayName: string } }).contact.displayName).toBe(
    `QA editado ${stamp}`,
  )
})
