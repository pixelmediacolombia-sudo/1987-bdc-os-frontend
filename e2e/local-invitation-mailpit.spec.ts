import { backendUrl, mailpitUrl, inviteOrigin, postgresDb, composeArgs } from './local-target'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { expect, test } from './fixtures'

const root = process.cwd()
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
    { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  )

const stamp = `${Date.now()}${Math.floor(Math.random() * 1000)}`
const email = `qa-mailpit-${stamp}@example.test`
const advisorNames = ['David', 'Hugo', 'Ericka', 'Edgar'] as const
const advisorEmails = advisorNames.map((name) => `qa-${name.toLowerCase()}-${stamp}@example.test`)
const existingDealerId = process.env.EXISTING_DEALER_ID ?? ''
const keepDemo = process.env.KEEP_LOCAL_ADVISOR_DEMO === '1' || Boolean(existingDealerId)
const dealerName = existingDealerId ? 'PRUEBA LOCAL BDC OS 2026-11-20' : `QA Mailpit ${stamp}`
const sessionToken = randomBytes(32).toString('base64url')
const sessionHash = createHash('sha256').update(sessionToken).digest('hex')
let dealerId = ''

test.afterEach(async () => {
  if (keepDemo) return
  try {
    if (dealerId) {
      const response = await fetch(`${backendUrl}/auth/admin/dealers/${dealerId}`, {
        method: 'DELETE',
        headers: { cookie: `bdc_os_session=${sessionToken}` },
      })
      expect([204, 404]).toContain(response.status)
    }
  } finally {
    psql(`DELETE FROM public.app_users WHERE email='${email}'`)
    psql(
      `DELETE FROM public.app_users WHERE email IN (${advisorEmails.map((item) => `'${item}'`).join(',')})`,
    )
    psql(`DELETE FROM public.app_sessions WHERE token_hash='${sessionHash}'`)
  }
})

test('manager invites four advisors by email; each accepts and signs in with advisor access', async ({
  page,
  browser,
}) => {
  test.setTimeout(180_000)
  expect(
    psql(
      `INSERT INTO public.app_sessions (user_id, token_hash, expires_at) SELECT id, '${sessionHash}', now() + interval '30 minutes' FROM public.app_users WHERE account_type='admin' AND status='active' LIMIT 1`,
    ),
  ).toContain('INSERT 0 1')
  const created = await fetch(
    `${backendUrl}${existingDealerId ? `/auth/admin/dealers/${existingDealerId}/invitations` : '/auth/admin/dealers'}`,
    {
      method: 'POST',
      headers: { cookie: `bdc_os_session=${sessionToken}`, 'content-type': 'application/json' },
      body: JSON.stringify(
        existingDealerId
          ? { displayName: 'Gestor QA local', email }
          : { dealerName, ownerName: 'QA invitación local', ownerEmail: email },
      ),
    },
  )
  expect(created.status).toBe(201)
  const result = (await created.json()) as {
    dealer?: { id: string }
    invitation: { delivery: string }
  }
  dealerId = existingDealerId || result.dealer?.id || ''
  expect(dealerId).toBeTruthy()
  expect(result.invitation.delivery).toBe('sent')

  type MailpitItem = { ID: string; To: Array<{ Address: string }> }
  const inbox = async () => {
    const response = await fetch(`${mailpitUrl}/api/v1/messages?limit=100`)
    expect(response.ok).toBe(true)
    const data = (await response.json()) as { messages: MailpitItem[] }
    return data.messages.find((item) => item.To.some((recipient) => recipient.Address === email))
  }
  await expect.poll(inbox).toBeTruthy()
  const messageId = (await inbox())!.ID
  const messageResponse = await fetch(`${mailpitUrl}/api/v1/message/${messageId}`)
  expect(messageResponse.ok).toBe(true)
  const message = (await messageResponse.json()) as { Text: string; HTML: string }
  const inviteUrl = message.Text.match(
    /https?:\/\/[^\s]+\/auth\/invitations\/accept\?token=[A-Za-z0-9_-]+/,
  )?.[0]
  expect(inviteUrl).toBeTruthy()
  expect(new URL(inviteUrl!).origin).toBe(inviteOrigin)
  expect(message.HTML).toContain('Definir contraseña')

  await page.goto(inviteUrl!)
  await expect(page.getByRole('heading', { name: 'Activa tu cuenta' })).toBeVisible()
  const password = `QA-local-${stamp}-segura`
  await page.getByLabel('Contraseña', { exact: true }).fill(password)
  await page.getByLabel('Confirma la contraseña').fill(password)
  const activation = page.waitForResponse(
    (response) =>
      response.url().endsWith('/auth/invitations/accept') && response.request().method() === 'POST',
  )
  await page.getByRole('button', { name: 'Crear cuenta' }).click()
  expect((await activation).status()).toBe(200)
  await expect(page.getByRole('status')).toContainText('Cuenta activada.')

  const token = new URL(inviteUrl!).searchParams.get('token')!
  const repeated = await fetch(`${backendUrl}/auth/invitations/accept`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ token, password }),
  })
  expect(repeated.status).toBe(400)
  expect(
    psql(
      `SELECT role FROM public.user_tenant_memberships m JOIN public.app_users u ON u.id=m.user_id WHERE u.email='${email}' AND m.tenant_id='${dealerId}'`,
    ),
  ).toContain('manager')

  await page.unroute('**/backend/auth/**')
  await page.goto('/')
  await page.getByLabel('Correo electrónico').fill(email)
  await page.getByLabel('Contraseña', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Entrar' }).click()
  await expect(page.getByRole('heading', { name: 'Resumen de hoy' })).toBeVisible()
  for (const [index, name] of advisorNames.entries()) {
    if (await page.getByRole('button', { name: 'Configuración', exact: true }).count())
      await page.getByRole('button', { name: 'Configuración', exact: true }).click()
    const team = page.getByRole('region', { name: 'Asesores del dealer' })
    await expect(team.getByRole('heading', { name: 'Acceso de asesores' })).toBeVisible()
    await team.getByLabel('Nombre del asesor').fill(name)
    await team.getByLabel('Correo del asesor').fill(advisorEmails[index]!)
    const invited = page.waitForResponse(
      (response) =>
        response.url().includes('/advisors/invitations') && response.request().method() === 'POST',
    )
    await team.getByRole('button', { name: 'Invitar asesor' }).click()
    expect((await invited).status()).toBe(201)
    await expect(team.getByText('Invitación de asesor creada')).toBeVisible()
    const advisorMail = async () => {
      const response = await fetch(`${mailpitUrl}/api/v1/messages?limit=100`)
      const data = (await response.json()) as { messages: MailpitItem[] }
      return data.messages.find((item) =>
        item.To.some((recipient) => recipient.Address === advisorEmails[index]),
      )
    }
    await expect.poll(advisorMail).toBeTruthy()
    const mail = (await fetch(`${mailpitUrl}/api/v1/message/${(await advisorMail())!.ID}`).then(
      (response) => response.json(),
    )) as { Text: string }
    const url = mail.Text.match(
      /https?:\/\/[^\s]+\/auth\/invitations\/accept\?token=[A-Za-z0-9_-]+/,
    )?.[0]
    expect(url).toBeTruthy()
    const advisorContext = await browser.newContext()
    try {
      const advisorPage = await advisorContext.newPage()
      await advisorPage.goto(url!)
      await expect(advisorPage.getByRole('heading', { name: 'Activa tu cuenta' })).toBeVisible()
      const advisorPassword = `QA-${name}-${stamp}-segura`
      await advisorPage.getByLabel('Contraseña', { exact: true }).fill(advisorPassword)
      await advisorPage.getByLabel('Confirma la contraseña').fill(advisorPassword)
      await advisorPage.getByRole('button', { name: 'Crear cuenta' }).click()
      await expect(advisorPage.getByRole('status')).toContainText('Cuenta activada.')
      await advisorPage.goto('/')
      await advisorPage.getByLabel('Correo electrónico').fill(advisorEmails[index]!)
      await advisorPage.getByLabel('Contraseña', { exact: true }).fill(advisorPassword)
      await advisorPage.getByRole('button', { name: 'Entrar' }).click()
      await expect(advisorPage.getByRole('heading', { name: 'Resumen de hoy' })).toBeVisible()
      await expect(
        advisorPage.getByRole('button', { name: 'Configuración', exact: true }),
      ).toHaveCount(0)
      await expect(
        advisorPage.getByRole('button', { name: 'Automatizaciones', exact: true }),
      ).toHaveCount(0)
      await expect(advisorPage.getByRole('button', { name: 'SofIA', exact: true })).toHaveCount(0)
    } finally {
      await advisorContext.close()
    }
    expect(
      psql(
        `SELECT role FROM public.user_tenant_memberships m JOIN public.app_users u ON u.id=m.user_id WHERE u.email='${advisorEmails[index]}' AND m.tenant_id='${dealerId}'`,
      ),
    ).toContain('advisor')
    await page.reload()
  }
  const managerCookie = (await page.context().cookies()).find(
    (cookie) => cookie.name === 'bdc_os_session',
  )?.value
  expect(managerCookie).toBeTruthy()
  const managerHeaders = {
    cookie: `bdc_os_session=${managerCookie}`,
    'content-type': 'application/json',
  }
  const assigneesResponse = await fetch(
    `${backendUrl}/auth/conversations/assignees?dealerId=${dealerId}`,
    { headers: managerHeaders },
  )
  expect(assigneesResponse.status).toBe(200)
  const { assignees } = (await assigneesResponse.json()) as {
    assignees: Array<{ id: string; displayName: string }>
  }
  const advisorIds = advisorNames.map((name) => {
    const advisor = assignees.find((item) => item.displayName === name)
    expect(advisor).toBeTruthy()
    return advisor!.id
  })
  const workflowName = 'Asignación rotativa de mensajes: David, Hugo, Ericka y Edgar'
  const createdWorkflow = await fetch(`${backendUrl}/auth/automation/workflows`, {
    method: 'POST',
    headers: managerHeaders,
    body: JSON.stringify({ dealerId, name: workflowName }),
  })
  expect(createdWorkflow.status).toBe(201)
  const { workflow } = (await createdWorkflow.json()) as { workflow: { id: string } }
  const [triggerId, assignmentId, endId] = [randomUUID(), randomUUID(), randomUUID()]
  const definition = {
    schemaVersion: 1,
    name: workflowName,
    nodes: [
      {
        id: triggerId,
        type: 'trigger.event',
        position: { x: 0, y: 0 },
        config: { eventType: 'message.received' },
      },
      {
        id: assignmentId,
        type: 'conversation.assign_round_robin',
        position: { x: 300, y: 0 },
        config: { advisorIds },
      },
      { id: endId, type: 'flow.end', position: { x: 600, y: 0 }, config: { outcome: 'complete' } },
    ],
    edges: [
      {
        id: randomUUID(),
        source: triggerId,
        sourcePort: 'next',
        target: assignmentId,
        targetPort: 'in',
      },
      {
        id: randomUUID(),
        source: assignmentId,
        sourcePort: 'next',
        target: endId,
        targetPort: 'in',
      },
    ],
  }
  const savedDraft = await fetch(
    `${backendUrl}/auth/automation/workflows/${workflow.id}/draft?dealerId=${dealerId}`,
    {
      method: 'PUT',
      headers: managerHeaders,
      body: JSON.stringify({ dealerId, name: workflowName, definition, expectedRevision: 1 }),
    },
  )
  expect(savedDraft.status).toBe(200)
  const published = await fetch(`${backendUrl}/auth/automation/workflows/${workflow.id}/publish`, {
    method: 'POST',
    headers: managerHeaders,
    body: JSON.stringify({ dealerId, expectedRevision: 2 }),
  })
  expect(published.status).toBe(200)
  expect(
    psql(
      `SELECT published_revision FROM public.automation_workflows WHERE id='${workflow.id}' AND tenant_id='${dealerId}'`,
    ),
  ).toContain('2')
  if (keepDemo)
    console.log(
      `LOCAL_ADVISOR_DEMO dealer=${dealerName} manager=${email} managerPassword=${password} advisor=${advisorEmails[0]} advisorPassword=QA-${advisorNames[0]}-${stamp}-segura workflow=${workflow.id}`,
    )
})
