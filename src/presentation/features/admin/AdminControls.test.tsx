import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { AdminControlsResponse } from './AdminControls'

const services = vi.hoisted(() => ({
  get: vi.fn(),
  preview: vi.fn(),
  save: vi.fn(),
  rollback: vi.fn(),
}))
vi.mock('../../../core/container', () => ({ appServices: { adminControls: services } }))

import { AdminControls } from './AdminControls'

const rules: AdminControlsResponse['rules'] = {
  health: { warning: 1, critical: 3 },
  webhookPending: { warningSeconds: 60, criticalSeconds: 300 },
  webhookDeadLetter: { criticalCount: 1 },
  automationDeadLetter: { criticalCount: 1 },
  automationPending: { warningSeconds: 120, criticalSeconds: 300 },
  outboundPerMinute: { warningCount: 16, criticalCount: 20 },
}
const response: AdminControlsResponse = {
  rules,
  version: 2,
  alerts: [],
  events: [],
  redisFailures: 0,
  metrics: {
    checkedAt: '2026-12-14T12:00:00Z',
    redisAvailable: true,
    webhookPendingAgeSeconds: 0,
    webhookDeadLetter: 0,
    automationDeadLetter: 0,
    automationPendingAgeSeconds: 0,
    outboundPerMinuteMax: 0,
  },
}

beforeEach(() => {
  Object.values(services).forEach((service) => service.mockReset())
  services.get.mockResolvedValue(response)
  services.preview.mockResolvedValue({ metrics: response.metrics, alerts: [] })
  services.save.mockResolvedValue({ version: 3 })
  services.rollback.mockResolvedValue({ version: 4 })
})
afterEach(cleanup)

describe('AdminControls', () => {
  it('requires a fresh preview before saving edited rules and reloads the persisted version', async () => {
    services.get.mockResolvedValueOnce(response).mockResolvedValueOnce({
      ...response,
      version: 3,
      rules: { ...rules, webhookPending: { ...rules.webhookPending, warningSeconds: 90 } },
    })
    render(<AdminControls />)
    await screen.findByText('Versión activa 2 · editar requiere previsualizar.')
    const webhookRules = within(screen.getByRole('group', { name: 'Cola de webhooks' }))
    const warning = webhookRules.getByLabelText('Advertencia (segundos)')
    const save = screen.getByRole('button', { name: 'Guardar reglas' })
    expect(save).toHaveProperty('disabled', true)

    fireEvent.change(warning, { target: { value: '75' } })
    fireEvent.click(screen.getByRole('button', { name: 'Previsualizar cambios' }))
    await waitFor(() =>
      expect(services.preview).toHaveBeenCalledWith({
        ...rules,
        webhookPending: { ...rules.webhookPending, warningSeconds: 75 },
      }),
    )
    expect(save).toHaveProperty('disabled', false)

    fireEvent.change(warning, { target: { value: '90' } })
    expect(save).toHaveProperty('disabled', true)
    fireEvent.click(screen.getByRole('button', { name: 'Previsualizar cambios' }))
    await waitFor(() => expect(save).toHaveProperty('disabled', false))
    fireEvent.click(save)
    await waitFor(() =>
      expect(services.save).toHaveBeenCalledWith({
        ...rules,
        webhookPending: { ...rules.webhookPending, warningSeconds: 90 },
      }),
    )
    await screen.findByText('Versión activa 3 · editar requiere previsualizar.')
  })

  it('restores the previous version and reports a retryable loading error', async () => {
    services.get
      .mockRejectedValueOnce(new Error('Controles temporalmente indisponibles.'))
      .mockResolvedValueOnce(response)
      .mockResolvedValueOnce({ ...response, version: 3 })
    render(<AdminControls />)
    await screen.findByText('Controles temporalmente indisponibles.')
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    await screen.findByText('Versión activa 2 · editar requiere previsualizar.')
    fireEvent.click(screen.getByRole('button', { name: 'Restaurar versión anterior' }))
    await waitFor(() => expect(services.rollback).toHaveBeenCalledTimes(1))
    await screen.findByText('Versión activa 3 · editar requiere previsualizar.')
  })
})
