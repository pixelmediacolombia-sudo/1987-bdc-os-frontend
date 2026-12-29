import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { appServices } from '../../../core/container'
import ContactsView from '../contacts/ContactsView'
import OpportunitiesView from '../opportunities/OpportunitiesView'
import TasksView from '../tasks/TasksView'
import type { ContactDetail } from '../../../domain/contact/contact'
import type { Opportunity } from '../../../domain/opportunity/opportunity'
import type { TaskRecord } from '../../../domain/task/task'

const contact = {
  id: 'contact-qa',
  dealerId: 'dealer-qa',
  providerContactId: 'manual:qa',
  displayName: 'Contacto QA',
  phone: null,
  email: null,
  source: 'manual',
  preferredLanguage: 'es',
  consentState: 'unknown',
  tags: [],
  activities: [],
  conversations: [],
} as unknown as ContactDetail
const opportunity = {
  id: 'opportunity-qa',
  dealerId: 'dealer-qa',
  contactId: contact.id,
  contactName: 'Contacto QA',
  title: 'Oportunidad QA',
  stage: 'working',
  amountCents: '10000',
  currency: 'USD',
  assignedUserId: 'advisor-qa',
  assignedUserName: 'Asesor QA',
  archivedAt: null,
} as Opportunity
const task = {
  id: 'task-qa',
  dealerId: 'dealer-qa',
  contactId: contact.id,
  contactName: 'Contacto QA',
  title: 'Seguimiento QA',
  description: null,
  status: 'open',
  assignedUserName: 'Asesor QA',
  sourceEntityType: 'opportunity',
  sourceEntityId: opportunity.id,
  dueAt: null,
} as TaskRecord
const scope = { dealerId: 'dealer-qa', contactId: contact.id, label: 'Contacto QA' }
const deferred = <T,>() => {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((value) => {
    resolve = value
  })
  return { promise, resolve }
}

beforeEach(() => {
  vi.spyOn(appServices.contacts, 'listDealers').mockResolvedValue([
    { id: 'dealer-qa', name: 'Dealer QA', role: 'manager' },
  ])
  vi.spyOn(appServices.opportunities, 'listDealers').mockResolvedValue([
    { id: 'dealer-qa', name: 'Dealer QA', role: 'manager' },
  ])
  vi.spyOn(appServices.contacts, 'list').mockResolvedValue({
    contacts: [],
    total: 0,
    limit: 25,
    offset: 0,
  })
  vi.spyOn(appServices.contacts, 'get').mockResolvedValue(contact)
  vi.spyOn(appServices.contacts, 'listConversationAssignees').mockResolvedValue([])
  vi.spyOn(appServices.opportunities, 'list').mockResolvedValue([opportunity])
  vi.spyOn(appServices.opportunities, 'activity').mockResolvedValue([])
  vi.spyOn(appServices.opportunities, 'stages').mockResolvedValue([
    { stageKey: 'working', label: 'En proceso', position: 0 },
  ])
  vi.spyOn(appServices.dealerProfile, 'get').mockRejectedValue(new Error('No profile in unit test'))
  vi.spyOn(appServices.tasks, 'list').mockResolvedValue([task])
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('APX08 record navigation', () => {
  it('retries a contact opened by ID after a temporary failure and closes with Escape', async () => {
    const user = userEvent.setup()
    vi.mocked(appServices.contacts.get).mockRejectedValueOnce(
      new Error('Ficha QA temporalmente no disponible'),
    )
    render(
      <ContactsView
        search=""
        focus={{ id: contact.id, dealerId: 'dealer-qa', label: 'Contacto QA' }}
      />,
    )
    await screen.findByText('Ficha QA temporalmente no disponible')
    await user.click(screen.getByRole('button', { name: 'Reintentar' }))
    await screen.findByRole('dialog', { name: 'Contacto QA' })
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('opens a contact by ID outside the current page and links its opportunities and tasks', async () => {
    const user = userEvent.setup(),
      openOpportunity = vi.fn(),
      openTasks = vi.fn(),
      openOpportunities = vi.fn()
    render(
      <ContactsView
        search=""
        focus={{ id: contact.id, dealerId: 'dealer-qa', label: 'Contacto QA' }}
        onOpenOpportunity={openOpportunity}
        onOpenTasks={openTasks}
        onOpenOpportunities={openOpportunities}
      />,
    )
    const drawer = await screen.findByRole('dialog', { name: 'Contacto QA' })
    await user.click(
      await within(drawer).findByRole('button', { name: 'Abrir oportunidad: Oportunidad QA' }),
    )
    expect(openOpportunity).toHaveBeenCalledWith({
      id: opportunity.id,
      dealerId: 'dealer-qa',
      label: opportunity.title,
    })
    await user.click(within(drawer).getByRole('button', { name: 'Ver tareas del contacto' }))
    expect(openTasks).toHaveBeenCalledWith(scope)
    await user.click(within(drawer).getByRole('button', { name: 'Ver oportunidades' }))
    expect(openOpportunities).toHaveBeenCalledWith({
      id: contact.id,
      dealerId: 'dealer-qa',
      label: 'Contacto QA',
    })
    expect(appServices.opportunities.list).toHaveBeenCalledWith('dealer-qa', true, {
      contactId: contact.id,
    })
  })

  it('keeps the contact linked when it is absent from the picker first page', async () => {
    const user = userEvent.setup(),
      binding = deferred<ContactDetail>()
    vi.mocked(appServices.contacts.get).mockReturnValue(binding.promise)
    const create = vi
      .spyOn(appServices.opportunities, 'create')
      .mockResolvedValue({ ...opportunity, id: 'created-qa' })
    render(<OpportunitiesView search="" scope={scope} />)
    await screen.findByText(opportunity.title)
    await user.click(screen.getByRole('button', { name: 'Nueva oportunidad' }))
    const dialog = screen.getByRole('dialog')
    expect(
      (within(dialog).getByRole('button', { name: 'Vinculando contacto…' }) as HTMLButtonElement)
        .disabled,
    ).toBe(true)
    binding.resolve(contact)
    await within(dialog).findByText(/Se asociará al contacto seleccionado/)
    await user.type(
      within(dialog).getByLabelText('Nombre de la oportunidad'),
      'Nuevo seguimiento QA',
    )
    await user.click(within(dialog).getByRole('button', { name: 'Crear oportunidad' }))
    await waitFor(() => expect(create).toHaveBeenCalled())
    expect(create.mock.calls[0][0].contactId).toBe(contact.id)
  })

  it('ignores a late task list after the status filter changes', async () => {
    const pending = deferred<TaskRecord[]>()
    vi.mocked(appServices.tasks.list)
      .mockReturnValueOnce(pending.promise)
      .mockResolvedValueOnce([{ ...task, status: 'completed', title: 'Seguimiento completado QA' }])
    render(<TasksView search="" scope={scope} />)
    await waitFor(() => expect(appServices.tasks.list).toHaveBeenCalledTimes(1))
    fireEvent.click(screen.getByRole('button', { name: 'Completadas' }))
    await screen.findByText('Seguimiento completado QA')
    pending.resolve([task])
    await waitFor(() => expect(screen.queryByText('Seguimiento QA')).toBeNull())
    expect(screen.getByText('Seguimiento completado QA')).toBeTruthy()
    expect(appServices.tasks.list).toHaveBeenLastCalledWith('dealer-qa', 'completed', scope)
  })

  it('does not create an unlinked opportunity when resolving the context contact fails', async () => {
    const user = userEvent.setup()
    vi.mocked(appServices.contacts.get).mockRejectedValue(new Error('Contact unavailable'))
    const create = vi.spyOn(appServices.opportunities, 'create')
    render(<OpportunitiesView search="" scope={scope} />)
    await screen.findByText(opportunity.title)
    await user.click(screen.getByRole('button', { name: 'Nueva oportunidad' }))
    const dialog = screen.getByRole('dialog')
    await within(dialog).findByText('No pudimos vincular el contacto. Reintenta desde su ficha.')
    expect(
      (within(dialog).getByRole('button', { name: 'Crear oportunidad' }) as HTMLButtonElement)
        .disabled,
    ).toBe(true)
    expect(create).not.toHaveBeenCalled()
  })

  it('links task records and persists completion without retaining an open task', async () => {
    const user = userEvent.setup(),
      openContact = vi.fn(),
      openOpportunity = vi.fn()
    vi.spyOn(appServices.tasks, 'updateStatus').mockResolvedValue({
      ...task,
      status: 'completed',
      completedAt: new Date().toISOString(),
    })
    render(
      <TasksView
        search=""
        scope={scope}
        onOpenContact={openContact}
        onOpenOpportunity={openOpportunity}
      />,
    )
    await screen.findByText(task.title)
    await user.click(screen.getByRole('button', { name: 'Abrir contacto' }))
    expect(openContact).toHaveBeenCalledWith({
      dealerId: 'dealer-qa',
      id: contact.id,
      label: 'Contacto QA',
    })
    await user.click(screen.getByRole('button', { name: 'Abrir oportunidad' }))
    expect(openOpportunity).toHaveBeenCalledWith({
      dealerId: 'dealer-qa',
      id: opportunity.id,
      label: 'Oportunidad vinculada',
    })
    await user.selectOptions(screen.getByLabelText('Estado de Seguimiento QA'), 'completed')
    expect(await screen.findByText('No hay tareas pendientes')).toBeTruthy()
    expect(appServices.tasks.updateStatus).toHaveBeenCalledWith('dealer-qa', task.id, 'completed')
  })

  it('rejects foreign dealer context without querying tasks or opportunities', async () => {
    const view = render(<TasksView search="" scope={{ ...scope, dealerId: 'foreign' }} />)
    expect((await screen.findByRole('alert')).textContent).toContain('no pertenece')
    expect(appServices.tasks.list).not.toHaveBeenCalled()
    view.unmount()
    render(<OpportunitiesView search="" scope={{ ...scope, dealerId: 'foreign' }} />)
    expect((await screen.findByRole('alert')).textContent).toContain('no pertenece')
    expect(appServices.opportunities.list).not.toHaveBeenCalled()
  })
})
