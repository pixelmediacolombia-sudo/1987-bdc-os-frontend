import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { AttributionReviewPanel } from './AttributionReviewPanel'

const { list, resolve } = vi.hoisted(() => ({ list: vi.fn(), resolve: vi.fn() }))
vi.mock('../../../core/container', () => ({
  appServices: {
    attributionReviews: {
      list: (...args: unknown[]) => list(...args),
      resolve: (...args: unknown[]) => resolve(...args),
    },
  },
}))

const review = {
  id: 'review-1',
  eventId: 'event-1',
  contactId: 'contact-1',
  contactName: 'Comprador QA',
  reason: 'source_ambiguous',
  createdAt: '2026-12-22T15:00:00Z',
  candidates: [
    {
      id: 'touchpoint-b',
      contactId: 'contact-1',
      providerMessageId: 'message-B',
      adId: 'ad-B',
      campaignId: 'campaign-B',
      occurredAt: null,
      recordedAt: '2026-12-22T14:00:00Z',
    },
  ],
  messages: [
    {
      id: 'organic-message',
      contactId: 'contact-1',
      externalId: 'message-organic',
      createdAt: '2026-12-22T14:30:00Z',
      hasAttribution: false,
    },
  ],
}

afterEach(() => {
  cleanup()
  list.mockReset()
  resolve.mockReset()
})

describe('AttributionReviewPanel', () => {
  it('requires a selected message and a reason before confirming click B', async () => {
    list.mockResolvedValueOnce({ reviews: [review] }).mockResolvedValueOnce({ reviews: [] })
    resolve.mockResolvedValue({ status: 'pending' })
    render(<AttributionReviewPanel dealerId="dealer-1" />)

    expect(await screen.findByText('Comprador QA')).toBeTruthy()
    const confirm = screen.getByRole('button', { name: 'Confirmar origen' })
    expect(confirm).toHaveProperty('disabled', true)
    fireEvent.change(screen.getByLabelText('Interacción de origen'), {
      target: { value: 'click:touchpoint-b' },
    })
    fireEvent.change(screen.getByLabelText('Motivo de la decisión'), {
      target: { value: 'Revisé anuncio B y conversación.' },
    })
    expect(confirm).toHaveProperty('disabled', false)
    fireEvent.click(confirm)
    await waitFor(() =>
      expect(resolve).toHaveBeenCalledWith('dealer-1', 'review-1', {
        decision: 'click',
        touchpointId: 'touchpoint-b',
        note: 'Revisé anuncio B y conversación.',
      }),
    )
    expect(await screen.findByText('Revisión de origen guardada.')).toBeTruthy()
    expect(await screen.findByText('No hay señales pendientes de revisión.')).toBeTruthy()
  })

  it('links an organic review to its message and supports English', async () => {
    list.mockResolvedValue({ reviews: [review] })
    resolve.mockResolvedValue({ status: 'skipped_no_attribution' })
    render(<AttributionReviewPanel dealerId="dealer-2" language="en" />)

    await screen.findByText('Comprador QA')
    fireEvent.change(screen.getByLabelText('Source interaction'), {
      target: { value: 'organic:organic-message' },
    })
    fireEvent.change(screen.getByLabelText('Reason for the decision'), {
      target: { value: 'This message came from the organic chat.' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Confirm origin' }))
    await waitFor(() =>
      expect(resolve).toHaveBeenCalledWith('dealer-2', 'review-1', {
        decision: 'organic',
        sourceMessageId: 'organic-message',
        note: 'This message came from the organic chat.',
      }),
    )
  })
})
