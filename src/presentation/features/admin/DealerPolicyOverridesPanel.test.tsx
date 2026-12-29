import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { DealerPolicyOverridesPanel } from './DealerPolicyOverridesPanel'

const { get, preview, save } = vi.hoisted(() => ({ get: vi.fn(), preview: vi.fn(), save: vi.fn() }))
vi.mock('../../../core/container', () => ({
  appServices: {
    dealerPolicy: {
      get: (...args: unknown[]) => get(...args),
      preview: (...args: unknown[]) => preview(...args),
      save: (...args: unknown[]) => save(...args),
    },
  },
}))

const settings = {
  basePolicyVersion: 'shared_dealer_v1',
  currentVersion: 0,
  currentOverrides: {},
  canEdit: true,
  baseline: {
    downPayment: { min: null, max: null, currency: 'USD' },
    vehicleDownPayments: {
      sedan: { min: null, target: null },
      suv: { min: null, target: null },
      truck: { min: null, target: null },
      other: [],
    },
    quietHours: { enabled: false, start: null, end: null },
  },
  effective: {
    downPayment: { min: null, max: null, currency: 'USD' },
    vehicleDownPayments: {
      sedan: { min: null, target: null },
      suv: { min: null, target: null },
      truck: { min: null, target: null },
      other: [],
    },
    quietHours: { enabled: false, start: null, end: null },
  },
  history: [],
}

afterEach(() => {
  cleanup()
  get.mockReset()
  preview.mockReset()
  save.mockReset()
})

describe('DealerPolicyOverridesPanel', () => {
  it('shows the advisor the effective policy without publish actions', async () => {
    get.mockResolvedValue({ ...settings, canEdit: false })
    render(<DealerPolicyOverridesPanel dealerId="dealer-1" access="dealer" />)
    expect(await screen.findByText('Política de solo lectura')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Revisar cambios' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Proponer valores compartidos' })).toBeNull()
  })
  it('uses the dealer self-service API when mounted in dealer settings', async () => {
    get.mockResolvedValue(settings)
    render(<DealerPolicyOverridesPanel dealerId="dealer-1" access="dealer" />)

    await screen.findByText('Valores del dealer')
    expect(get).toHaveBeenCalledWith('dealer-1', 'dealer')
  })

  it('renders the policy editor in English for an English dealer', async () => {
    get.mockResolvedValue(settings)
    render(<DealerPolicyOverridesPanel dealerId="dealer-1" access="dealer" language="en" />)

    await screen.findByText('Dealer values')
    expect(screen.getByText('Down payment by vehicle')).toBeTruthy()
    expect(screen.getByText('Sedan')).toBeTruthy()
    expect(screen.getByText('Quiet hours')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Review changes' })).toBeTruthy()
    expect(screen.queryByText('Enganche por vehículo')).toBeNull()
  })

  it('requires a preview before saving and saves only the preview token', async () => {
    get.mockResolvedValue(settings)
    preview.mockResolvedValue({
      previewId: 'preview-1',
      expectedVersion: 0,
      baseline: settings.baseline,
      proposed: {
        ...settings.baseline,
        responseSlaMinutes: 45,
        bdcAbandonedAfterMinutes: 60,
        bdcEscalateAfterMinutes: 120,
        vehicleDownPayments: {
          ...settings.baseline.vehicleDownPayments,
          sedan: { min: 2500, target: 3000 },
          other: [{ name: 'Camión', min: 5000, target: null }],
        },
      },
      overrides: {
        vehicleDownPayments: { sedan: { min: 2500 }, other: [{ name: 'Camión', min: 5000 }] },
        responseSlaMinutes: 45,
        bdcAbandonedAfterMinutes: 60,
        bdcEscalateAfterMinutes: 120,
      },
    })
    save.mockResolvedValue({ version: 1 })
    render(<DealerPolicyOverridesPanel dealerId="dealer-1" />)

    await screen.findByText('Valores del dealer')
    expect(
      screen.getByText(/el objetivo es la meta que SofIA usa para esa categoría, no un tope/i),
    ).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Guardar versión' })).toBeNull()
    fireEvent.change(screen.getByLabelText('Mínimo Sedán'), { target: { value: '2500' } })
    fireEvent.change(screen.getByLabelText('Nombre Otro 1'), { target: { value: 'Camión' } })
    fireEvent.change(screen.getByLabelText('Mínimo Otro 1'), { target: { value: '5000' } })
    fireEvent.change(screen.getByLabelText('Vencimiento de respuesta en minutos'), {
      target: { value: '45' },
    })
    fireEvent.change(screen.getByLabelText('Umbral de abandono en minutos'), {
      target: { value: '60' },
    })
    fireEvent.change(screen.getByLabelText('Umbral de escalación en minutos'), {
      target: { value: '120' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Revisar cambios' }))
    await screen.findByRole('region', { name: 'Vista previa de la política' })
    expect(screen.getByRole('button', { name: 'Guardar versión' })).toHaveProperty(
      'disabled',
      false,
    )
    expect(screen.getByText('Camión')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Guardar versión' }))
    await waitFor(() => expect(save).toHaveBeenCalledWith('dealer-1', 'preview-1', 'admin'))
    expect(preview).toHaveBeenCalledWith(
      'dealer-1',
      {
        vehicleDownPayments: { sedan: { min: 2500 }, other: [{ name: 'Camión', min: 5000 }] },
        responseSlaMinutes: 45,
        bdcAbandonedAfterMinutes: 60,
        bdcEscalateAfterMinutes: 120,
      },
      'admin',
    )
  })
})
