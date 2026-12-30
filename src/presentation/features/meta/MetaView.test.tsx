import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { appServices } from '../../../core/container'
import type { MetaSignalsReport } from '../../../domain/reports/meta-signals'
import MetaView from './MetaView'

const report = (): MetaSignalsReport => ({
  generatedAt: '2026-12-28T16:00:00Z',
  timeZone: 'America/Bogota',
  filters: { dealerId: 'dealer-a', channel: '', status: '', offset: 0 },
  limit: 25,
  hasMore: false,
  canViewRoutes: true,
  summary: {
    totalSignals: 51,
    contacts: 12,
    conversations: 14,
    opportunities: 51,
    qaSignals: 2,
    acknowledgedSignals: 3,
    unresolvedSignals: 4,
    uncertainSignals: 1,
    appointments: 8,
    arrivalsRecorded: 5,
    salesDeclared: 2,
  },
  routes: [
    {
      channel: 'whatsapp',
      eventName: 'LeadSubmitted',
      selectedEmitter: 'ghl',
      deliveryEnabled: false,
      version: 2,
      changedAt: '2026-12-28T15:00:00Z',
    },
  ],
  evidence: {
    advertisedVehicle: 'not_recorded',
    visits: 'pending_source',
    sales: 'pending_dms',
    adSpend: 'not_connected',
  },
  items: [
    {
      id: 'signal-qa',
      isQa: false,
      status: 'compared',
      reasonCode: 'local_qa_fixture',
      comparedAt: '2026-12-28T15:00:00Z',
      channel: 'whatsapp',
      emitter: 'hgs_direct',
      routeVersion: 1,
      providerAckId: null,
      deliveredAt: null,
      deliveryError: null,
      contact: { id: 'contact-qa', name: 'QA-018' },
      opportunity: { id: 'opportunity-qa', title: 'Unidad QA-018', stage: 'working' },
      origin: {
        messageId: 'message-b',
        conversationId: 'conversation-qa',
        receivedAt: '2026-12-28T14:00:00Z',
        adId: 'Anuncio B QA',
        campaignId: 'Campaña QA',
        provenance: 'meta_referral',
        advertisedVehicle: null,
      },
      appointmentsTruncated: false,
      appointments: [
        {
          id: 'visit-qa',
          title: 'Visita QA',
          startsAt: '2026-12-29T15:00:00Z',
          status: 'completed',
          vehicleVin: '1HGCM82633A004352',
          arrivalAt: '2026-12-28T15:00:00Z',
          arrivalSource: 'manual',
          saleAt: '2026-12-28T15:00:00Z',
          saleSource: 'manual',
          saleFolio: 'QA-FOLIO-MANUAL',
        },
      ],
    },
  ],
})

function setup() {
  vi.spyOn(appServices.commercialSignalRoutes, 'list').mockResolvedValue({
    routes: report().routes,
    deliveryEnabled: false,
  })
  const dealers = vi
    .spyOn(appServices.contacts, 'listDealers')
    .mockResolvedValue([{ id: 'dealer-a', name: 'Dealer A QA', role: 'manager' }])
  const query = vi.spyOn(appServices.metaSignals, 'get').mockResolvedValue(report())
  const open = vi.fn()
  return { dealers, query, open }
}
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('Meta local', () => {
  it('shows whole-filter denominators without deriving totals from the current page', async () => {
    setup()
    render(<MetaView />)
    const summary = await screen.findByLabelText('Conciliación de señales')
    expect(summary.textContent).toContain('51')
    expect(summary.textContent).toContain('Contactos únicos')
    expect(summary.textContent).toContain('sin fuente')
    expect(summary.textContent).toContain('no acreditan ventas verificadas')
  })

  it('keeps synthetic acknowledgments out of real delivery evidence and flags uncertain outcomes', async () => {
    const { query } = setup()
    const qa = report()
    Object.assign(qa.items[0], {
      isQa: true,
      status: 'sent',
      providerAckId: 'SYNTHETIC-ACK',
      deliveredAt: '2026-12-30T12:00:00Z',
      deliveryError: 'delivery_outcome_unknown',
    })
    query.mockResolvedValue(qa)
    render(<MetaView />)
    await screen.findByLabelText('Trazabilidad de la señal')
    expect(screen.queryByText('SYNTHETIC-ACK')).toBeNull()
    expect(screen.queryByText('Acuse registrado')).toBeNull()
    expect(screen.getAllByText('Referencia QA · sin acuse real')).toHaveLength(2)
    expect(screen.getByText('Resultado incierto · conciliar antes de reintentar')).toBeTruthy()
  })

  it('keeps ad B vehicle provenance separate from the alternative and its synthetic sale reference', async () => {
    const { query } = setup()
    const qa = report()
    qa.items[0].isQa = true
    qa.items[0].origin!.advertisedVehicle = {
      vin: '1HGCM82633A004350',
      reference: 'fixture:ad-b',
      evidenceKind: 'qa',
    }
    query.mockResolvedValue(qa)
    render(<MetaView />)
    const trace = await screen.findByLabelText('Trazabilidad de la señal')
    expect(trace.textContent).toContain('1HGCM82633A004350 · fixture:ad-b')
    expect(trace.textContent).toContain('QA sintética · sin verificación externa')
    expect(trace.textContent).toContain(
      'Alternativa registrada; venta pendiente de conciliación DMS.',
    )
  })

  it('separates current routes, signal emitter, source B and manual evidence', async () => {
    const user = userEvent.setup()
    const { open } = setup()
    render(<MetaView onOpenConversation={open} />)
    await screen.findByLabelText('Trazabilidad de la señal')
    expect(screen.getByLabelText('Configuración vigente de emisores').textContent).toContain('GHL')
    const trace = screen.getByLabelText('Trazabilidad de la señal')
    expect(trace.textContent).toContain('HGS directo')
    expect(trace.textContent).toContain('Anuncio B QA')
    expect(trace.textContent).toContain('1HGCM82633A004352')
    expect(trace.textContent).toContain(
      'QA-FOLIO-MANUAL · Fuente: manual · Pendiente de conciliación DMS',
    )
    expect(trace.textContent).toContain('la atribución no registra su VIN')
    expect(trace.textContent).toContain('Sin acuse conciliado')
    await user.click(screen.getByRole('button', { name: 'Abrir conversación' }))
    expect(open).toHaveBeenCalledWith('conversation-qa', 'dealer-a')
  })

  it('shows an acknowledgment only with matching recorded emitter, state and date', async () => {
    const user = userEvent.setup()
    const { query, open } = setup()
    const invalid = report()
    invalid.items[0].providerAckId = 'QA-ACK'
    invalid.items[0].status = 'failed'
    query.mockResolvedValueOnce(invalid)
    render(<MetaView onOpenConversation={open} />)
    await screen.findByLabelText('Trazabilidad de la señal')
    expect(screen.queryByText('QA-ACK')).toBeNull()
    const valid = report()
    Object.assign(valid.items[0], {
      status: 'sent',
      providerAckId: 'QA-ACK',
      deliveredAt: '2026-12-28T15:30:00Z',
    })
    query.mockResolvedValue(valid)
    await user.click(screen.getByRole('button', { name: 'Actualizar señales' }))
    expect(await screen.findByText('QA-ACK')).toBeTruthy()
    expect(screen.getByText('Acuse registrado')).toBeTruthy()
  })

  it('does not expose route configuration for advisors or invent missing attribution', async () => {
    const { query, open } = setup()
    const own = report()
    own.canViewRoutes = false
    own.routes = []
    own.items[0].origin = null
    own.items[0].appointments = []
    query.mockResolvedValue(own)
    render(<MetaView onOpenConversation={open} />)
    await screen.findByLabelText('Trazabilidad de la señal')
    expect(screen.getByLabelText('Configuración vigente de emisores').textContent).toContain(
      'solo para el gestor',
    )
    expect(screen.queryByRole('button', { name: 'Abrir conversación' })).toBeNull()
    expect(screen.getByText('Sin mensaje vinculado')).toBeTruthy()
    expect(screen.getByText('No hay citas vinculadas visibles para tu usuario.')).toBeTruthy()
  })

  it('rejects an ambiguous dealer context instead of offering a selector', async () => {
    const { dealers, query, open } = setup()
    dealers.mockResolvedValue([
      { id: 'dealer-a', name: 'Dealer A QA' },
      { id: 'dealer-b', name: 'Dealer B QA' },
    ])
    render(<MetaView onOpenConversation={open} />)
    expect(await screen.findByRole('alert')).toBeTruthy()
    expect(screen.getByRole('alert').textContent).toContain('un solo dealer')
    expect(screen.queryByRole('combobox', { name: 'Dealer de Meta' })).toBeNull()
    expect(query).not.toHaveBeenCalled()
  })

  it('recovers dealer and report errors and distinguishes empty results', async () => {
    const user = userEvent.setup()
    const { dealers, query, open } = setup()
    dealers.mockRejectedValueOnce(new Error('Dealer no disponible QA'))
    query.mockRejectedValueOnce(new Error('Señales no disponibles QA'))
    render(<MetaView onOpenConversation={open} />)
    await screen.findByText('Dealer no disponible QA')
    await user.click(screen.getByRole('button', { name: 'Reintentar acceso' }))
    await screen.findByText('Señales no disponibles QA')
    expect(screen.queryByLabelText('Trazabilidad de la señal')).toBeNull()
    const empty = report()
    empty.items = []
    query.mockResolvedValue(empty)
    await user.click(screen.getByRole('button', { name: 'Reintentar señales' }))
    expect(
      await screen.findByText('No hay señales para este dealer y los filtros elegidos.'),
    ).toBeTruthy()
    expect(screen.queryByLabelText('Trazabilidad de la señal')).toBeNull()
  })

  it('paginates and returns to the first page when filters change', async () => {
    const user = userEvent.setup()
    const { query, open } = setup()
    const more = report()
    more.hasMore = true
    query.mockResolvedValue(more)
    render(<MetaView onOpenConversation={open} />)
    await screen.findByLabelText('Trazabilidad de la señal')
    await user.click(screen.getByRole('button', { name: 'Siguiente' }))
    await waitFor(() =>
      expect(query).toHaveBeenLastCalledWith(expect.objectContaining({ offset: 25 })),
    )
    await user.selectOptions(screen.getByLabelText('Estado de señales'), 'failed')
    await waitFor(() =>
      expect(query).toHaveBeenLastCalledWith(
        expect.objectContaining({ offset: 0, status: 'failed' }),
      ),
    )
    expect(within(screen.getByLabelText('Señales registradas')).getByText('Página 1')).toBeTruthy()
  })
})
