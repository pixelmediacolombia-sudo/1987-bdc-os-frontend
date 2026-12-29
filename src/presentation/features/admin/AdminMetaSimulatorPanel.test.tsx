// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AdminMetaSimulatorPanel } from './AdminMetaSimulatorPanel'

const service = vi.hoisted(() => ({ get: vi.fn(), save: vi.fn(), run: vi.fn() }))
vi.mock('../../../core/container', () => ({ appServices: { adminMetaSimulator: service } }))

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('AdminMetaSimulatorPanel', () => {
  it('loads and saves only the synthetic local settings', async () => {
    service.get.mockResolvedValue({
      mode: 'simulated',
      enabled: true,
      settings: {
        app_id: 'local-demo',
        callback_url: 'http://localhost:4173/callback',
        scopes: ['pages_show_list'],
      },
      secretConfigured: false,
      externalCallsEnabled: false,
    })
    service.save.mockResolvedValue({
      mode: 'simulated',
      enabled: true,
      settings: {
        app_id: 'local-demo',
        callback_url: 'http://localhost:4173/callback',
        scopes: ['pages_show_list'],
      },
      secretConfigured: false,
      externalCallsEnabled: false,
    })
    render(<AdminMetaSimulatorPanel />)
    const appId = await screen.findByLabelText('ID de aplicación simulado')
    expect((appId as HTMLInputElement).value).toBe('local-demo')
    fireEvent.click(screen.getByRole('button', { name: 'Guardar simulación' }))
    expect(
      await screen.findByText('Configuración del simulador guardada en la base de datos.'),
    ).toBeTruthy()
    expect(service.save).toHaveBeenCalledWith({
      appId: 'local-demo',
      callbackUrl: 'http://localhost:4173/callback',
      scopes: ['pages_show_list'],
    })
  })

  it('shows the synthetic two-dealer assets and confirms no external requests', async () => {
    service.get.mockResolvedValue({
      mode: 'simulated',
      enabled: true,
      settings: {
        app_id: 'local-demo',
        callback_url: 'http://localhost:4173/callback',
        scopes: ['pages_show_list'],
      },
      secretConfigured: false,
      externalCallsEnabled: false,
    })
    service.run.mockResolvedValue({
      mode: 'simulated',
      status: 'passed',
      externalRequests: 0,
      dealerFixtures: ['dealer-local-a', 'dealer-local-b'],
      assets: {
        pages: [
          { id: 'local-page-a', name: 'Página HGS Demo A', instagramBusinessId: 'local-ig-a' },
        ],
        whatsapp: { displayNumber: '+1 555 0100', phoneNumberId: 'local-wa-number' },
      },
      scenarios: [
        { id: 'network_guard', status: 'passed', detail: 'No se realizaron solicitudes de red.' },
      ],
    })
    render(<AdminMetaSimulatorPanel />)
    fireEvent.click(await screen.findByRole('button', { name: 'Ejecutar prueba local' }))
    expect((await screen.findAllByText(/0 solicitudes externas/)).length).toBeGreaterThan(0)
    expect(screen.getByText(/local-page-a/)).toBeTruthy()
    expect(screen.getByText(/local-wa-number/)).toBeTruthy()
  })
})
