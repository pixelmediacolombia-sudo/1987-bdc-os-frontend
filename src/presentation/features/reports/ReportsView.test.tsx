import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { appServices } from '../../../core/container'
import type { ContactReport } from '../../../domain/reports/contact-report'
import type { CohortReport } from '../../../domain/reports/cohort-report'
import ReportsView from './ReportsView'

const period = { from: '2026-12-01', to: '2026-12-28', timeZone: 'America/Bogota', previousFrom: '2026-11-03', previousTo: '2026-11-30' }
const contactReport = (dealerId = 'dealer-a', name = 'Contacto A QA'): ContactReport => ({
  generatedAt: '2026-12-28T16:00:00Z', period, filters: { dealerId, channel: '', assignedUserId: '' },
  summary: { newContacts: 1, previousPeriodContacts: 0, withConversation: 1, reachable: 1, consentGranted: 0, consentDenied: 0, consentUnknown: 1 },
  daily: [], channels: [], sources: [], consent: [], assignees: [],
  recentContacts: [{ id: dealerId, name, source: 'manual', consentState: 'unknown', createdAt: '2026-12-28T15:00:00Z', channels: [] }],
})
const cohortReport = (dealerId = 'dealer-a', adId = 'Anuncio A QA'): CohortReport => ({
  cutoffAt: '2026-12-28T15:00:00Z', period, filters: { dealerId, channel: '', assignedUserId: '' },
  summary: { messages: 3, uniqueChats: 1, qualifiedContacts: 1, linkedAppointments: 1 },
  cohorts: [{ weekStart: '2026-12-28', campaignId: 'Campaña QA', adId, messages: 3, uniqueChats: 1, qualifiedContacts: 1, linkedAppointments: 1 }],
  truncated: false, evidence: { visits: 'pending_source', sales: 'pending_dms', adSpend: 'not_connected' },
})

function setup() {
  const dealers = vi.spyOn(appServices.reports, 'listContactDealers').mockResolvedValue([{ id: 'dealer-a', name: 'Dealer A QA' }])
  const contacts = vi.spyOn(appServices.reports, 'contacts').mockResolvedValue(contactReport())
  const cohorts = vi.spyOn(appServices.reports, 'cohorts').mockResolvedValue(cohortReport())
  return { dealers, contacts, cohorts }
}

afterEach(() => { cleanup(); vi.restoreAllMocks() })

describe('Resultados', () => {
  it('recovers the dealer request and distinguishes source gaps from zero results', async () => {
    const user = userEvent.setup()
    const { dealers } = setup()
    dealers.mockRejectedValueOnce(new Error('No pudimos cargar tus dealers.'))
    render(<ReportsView />)
    expect(await screen.findByRole('alert')).toBeTruthy()
    expect(screen.queryByText('No hay dealers disponibles')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Reintentar dealers' }))
    expect(await screen.findByText('Contacto A QA')).toBeTruthy()
    expect(dealers).toHaveBeenCalledTimes(2)
    const provenance = screen.getByLabelText('Procedencia de contactos')
    expect(provenance.textContent).toContain('registros de contactos y conversaciones HGS CRM')
    expect(provenance.textContent).toContain('no es una instantánea histórica')
    const pending = screen.getByLabelText('Resultados pendientes de fuente')
    expect(pending.textContent).toContain('no equivalen a cero')
    expect(within(pending).queryByText('0')).toBeNull()
    expect(screen.getByText(/No se calcula una tasa de conversión/)).toBeTruthy()
  })

  it('hides the previous dealer immediately and ignores a late response after switching again', async () => {
    const user = userEvent.setup()
    const { dealers, contacts, cohorts } = setup()
    dealers.mockResolvedValue([{ id: 'dealer-a', name: 'Dealer A QA' }, { id: 'dealer-b', name: 'Dealer B QA' }])
    let resolveContacts!: (value: ContactReport) => void
    let resolveCohorts!: (value: CohortReport) => void
    contacts.mockImplementation(filters => filters.dealerId === 'dealer-b'
      ? new Promise(resolve => { resolveContacts = resolve }) : Promise.resolve(contactReport()))
    cohorts.mockImplementation(filters => filters.dealerId === 'dealer-b'
      ? new Promise(resolve => { resolveCohorts = resolve }) : Promise.resolve(cohortReport()))
    render(<ReportsView />)
    await screen.findByText('Contacto A QA')
    await screen.findByText('Anuncio A QA')
    await user.selectOptions(screen.getByLabelText('Dealer del reporte'), 'dealer-b')
    expect(screen.queryByText('Contacto A QA')).toBeNull()
    expect(screen.queryByText('Anuncio A QA')).toBeNull()
    expect(screen.queryByText(/Corte de entradas:/)).toBeNull()
    await user.selectOptions(screen.getByLabelText('Dealer del reporte'), 'dealer-a')
    await screen.findByText('Contacto A QA')
    resolveContacts(contactReport('dealer-b', 'Contacto B QA'))
    resolveCohorts(cohortReport('dealer-b', 'Anuncio B QA'))
    await waitFor(() => expect(screen.getByText('Anuncio A QA')).toBeTruthy())
    expect(screen.queryByText('Contacto B QA')).toBeNull()
    expect(screen.queryByText('Anuncio B QA')).toBeNull()
  })

  it('clears both sets of figures on refresh failure and recovers each request', async () => {
    const user = userEvent.setup()
    const { contacts, cohorts } = setup()
    render(<ReportsView />)
    await screen.findByText('Contacto A QA')
    await screen.findByText('Anuncio A QA')
    contacts.mockRejectedValueOnce(new Error('Contactos no disponibles'))
    cohorts.mockRejectedValueOnce(new Error('Cohortes no disponibles'))
    await user.click(screen.getByRole('button', { name: 'Actualizar resultados' }))
    await screen.findByText('Contactos no disponibles')
    await screen.findByText('Cohortes no disponibles')
    expect(screen.queryByText('Contacto A QA')).toBeNull()
    expect(screen.queryByText('Anuncio A QA')).toBeNull()
    expect(screen.queryByText(/Corte de entradas:/)).toBeNull()
    expect(screen.queryByLabelText('Procedencia de contactos')).toBeNull()
    await user.click(within(screen.getByLabelText('Cohortes comerciales')).getByRole('button', { name: 'Reintentar' }))
    await screen.findByText('Anuncio A QA')
    await user.click(screen.getByRole('button', { name: 'Actualizar resultados' }))
    expect(await screen.findByText('Contacto A QA')).toBeTruthy()
  })

  it('does not query or retain figures for an incomplete or oversized period', async () => {
    const user = userEvent.setup()
    const { contacts, cohorts } = setup()
    render(<ReportsView />)
    await screen.findByText('Contacto A QA')
    const before = contacts.mock.calls.length
    await user.clear(screen.getByLabelText('Desde'))
    expect(screen.queryByText('Contacto A QA')).toBeNull()
    expect(screen.queryByText('Anuncio A QA')).toBeNull()
    expect(screen.getByRole('alert').textContent).toContain('1 a 366 días')
    fireEvent.change(screen.getByLabelText('Desde'), { target: { value: '2020-01-01' } })
    expect(screen.getByRole('alert').textContent).toContain('1 a 366 días')
    expect(contacts).toHaveBeenCalledTimes(before)
    expect(cohorts).toHaveBeenCalledTimes(before)
  })

  it('leaves a missing generation time pending instead of fabricating one', async () => {
    const { contacts } = setup()
    contacts.mockResolvedValue({ ...contactReport(), generatedAt: undefined })
    render(<ReportsView />)
    await screen.findByText('Contacto A QA')
    expect(screen.getByLabelText('Procedencia de contactos').textContent).toContain('Consulta generada: Pendiente de fuente')
  })
})
