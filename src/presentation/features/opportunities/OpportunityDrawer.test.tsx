// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import type { Opportunity, OpportunityStageConfig } from '../../../domain/opportunity/opportunity'
import { appServices } from '../../../core/container'
import OpportunityDrawer from './OpportunityDrawer'

const item: Opportunity = {
  id: 'own',
  dealerId: 'dealer',
  title: 'Seguimiento QA',
  contactId: 'contact',
  contactName: 'Comprador QA',
  contactPhone: null,
  amountCents: '20000',
  currency: 'USD',
  stage: 'working',
  assignedUserId: 'advisor',
  assignedUserName: 'Asesor QA',
  expectedCloseDate: null,
  notes: 'Notas originales',
  nextAction: 'Llamar',
  nextActionAt: null,
  archivedAt: null,
  createdAt: '2026-12-28T10:00:00Z',
  updatedAt: '2026-12-28T10:00:00Z',
}
const stages: OpportunityStageConfig[] = [
  { stageKey: 'working', label: 'En proceso', position: 0 },
  { stageKey: 'closing', label: 'Cierre', position: 1 },
]
const assignees = [
  { id: 'advisor', displayName: 'Asesor QA' },
  { id: 'manager', displayName: 'Gestor QA' },
]
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

it('sends only edited fields, trims notes, preserves draft on failure and retries', async () => {
  vi.spyOn(appServices.opportunities, 'activity').mockResolvedValue([])
  const onSave = vi
    .fn()
    .mockRejectedValueOnce(new Error('Servicio temporalmente no disponible.'))
    .mockImplementation(async (input) => ({ ...item, ...input }))
  const user = userEvent.setup()
  render(
    <OpportunityDrawer
      opportunity={item}
      stages={stages}
      assignees={assignees}
      canManage={false}
      onSave={onSave}
      onClose={vi.fn()}
    />,
  )
  expect(screen.queryByLabelText('Responsable de Seguimiento QA')).toBeNull()
  const notes = screen.getByLabelText('Notas')
  await user.clear(notes)
  await user.type(notes, '  Seguimiento nuevo  ')
  await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))
  expect(await screen.findByRole('alert')).toHaveProperty(
    'textContent',
    'Servicio temporalmente no disponible.',
  )
  expect(notes).toHaveProperty('value', '  Seguimiento nuevo  ')
  await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))
  await screen.findByText('Cambios guardados.')
  expect(onSave).toHaveBeenNthCalledWith(1, { notes: 'Seguimiento nuevo' })
  expect(onSave).toHaveBeenNthCalledWith(2, { notes: 'Seguimiento nuevo' })
})

it('guards Escape and linked navigation against unsaved changes and traps focus', async () => {
  vi.spyOn(appServices.opportunities, 'activity').mockResolvedValue([])
  const onClose = vi.fn(),
    onOpenTasks = vi.fn(),
    user = userEvent.setup()
  render(
    <OpportunityDrawer
      opportunity={item}
      stages={stages}
      assignees={assignees}
      canManage
      onSave={vi.fn()}
      onClose={onClose}
      onOpenTasks={onOpenTasks}
    />,
  )
  const close = screen.getByRole('button', { name: 'Cerrar oportunidad' })
  expect(document.activeElement).toBe(close)
  await user.tab({ shift: true })
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Archivar oportunidad' }))
  await user.tab()
  expect(document.activeElement).toBe(close)
  await user.selectOptions(screen.getByLabelText('Responsable de Seguimiento QA'), 'manager')
  await user.keyboard('{Escape}')
  expect(await screen.findByRole('alert')).toHaveProperty(
    'textContent',
    expect.stringContaining('cambios sin guardar'),
  )
  expect(onClose).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Seguir editando' }))
  await user.click(screen.getByRole('button', { name: 'Ver tareas' }))
  expect(onOpenTasks).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Descartar y continuar' }))
  expect(onOpenTasks).toHaveBeenCalledOnce()
})

it('recovers failed history and keeps archived fields read only until restore', async () => {
  const activity = vi
    .spyOn(appServices.opportunities, 'activity')
    .mockRejectedValueOnce(new Error('network'))
    .mockResolvedValueOnce([
      {
        id: 'audit',
        action: 'opportunity.archived',
        summary: 'Oportunidad archivada para QA',
        actorName: 'Gestor QA',
        createdAt: item.updatedAt,
      },
    ])
  const onSave = vi.fn().mockResolvedValue(item),
    user = userEvent.setup()
  render(
    <OpportunityDrawer
      opportunity={{ ...item, archivedAt: item.updatedAt }}
      stages={stages}
      assignees={assignees}
      canManage
      onSave={onSave}
      onClose={vi.fn()}
    />,
  )
  await user.click(await screen.findByRole('button', { name: 'Reintentar historial' }))
  expect(await screen.findByText('Oportunidad archivada para QA')).toBeTruthy()
  expect(activity).toHaveBeenCalledTimes(2)
  expect(screen.getByLabelText('Notas').closest('fieldset')).toHaveProperty('disabled', true)
  await user.click(screen.getByRole('button', { name: 'Restaurar oportunidad' }))
  await waitFor(() => expect(onSave).toHaveBeenCalledWith({ archived: false }))
})

it('saves stage and manager assignment together and discards locally without a request', async () => {
  vi.spyOn(appServices.opportunities, 'activity').mockResolvedValue([])
  const onSave = vi.fn().mockImplementation(async (input) => ({ ...item, ...input })),
    user = userEvent.setup()
  render(
    <OpportunityDrawer
      opportunity={item}
      stages={stages}
      assignees={assignees}
      canManage
      onSave={onSave}
      onClose={vi.fn()}
    />,
  )
  await user.selectOptions(screen.getByLabelText('Etapa de Seguimiento QA'), 'closing')
  await user.click(screen.getByRole('button', { name: 'Descartar cambios' }))
  expect(screen.getByLabelText('Etapa de Seguimiento QA')).toHaveProperty('value', 'working')
  expect(onSave).not.toHaveBeenCalled()
  await user.selectOptions(screen.getByLabelText('Etapa de Seguimiento QA'), 'closing')
  await user.selectOptions(screen.getByLabelText('Responsable de Seguimiento QA'), 'manager')
  await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))
  await within(screen.getByRole('dialog')).findByText('Cambios guardados.')
  expect(onSave).toHaveBeenCalledWith({ stage: 'closing', assignedUserId: 'manager' })
})

it('shows the current manager even when the assignment directory lists only advisors', async () => {
  vi.spyOn(appServices.opportunities, 'activity').mockResolvedValue([])
  render(
    <OpportunityDrawer
      opportunity={{ ...item, assignedUserId: 'manager', assignedUserName: 'Gestor QA' }}
      stages={stages}
      assignees={[assignees[0]!]}
      canManage
      onSave={vi.fn()}
      onClose={vi.fn()}
    />,
  )
  const owner = screen.getByLabelText('Responsable de Seguimiento QA')
  expect(owner).toHaveProperty('value', 'manager')
  expect(within(owner).getByRole('option', { name: 'Gestor QA' })).toHaveProperty('selected', true)
})
