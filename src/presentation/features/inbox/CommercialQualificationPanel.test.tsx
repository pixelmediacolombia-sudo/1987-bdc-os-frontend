import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import { appServices } from '../../../core/container'
import CommercialQualificationPanel from './CommercialQualificationPanel'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

for (const canReviewSignals of [false, true]) {
  it(`keeps qualification available with signal review permission ${canReviewSignals}`, async () => {
    vi.spyOn(appServices.contacts, 'getCommercialQualification').mockResolvedValue({
      qualification: null,
      policy: { version: 'shared_dealer_v1', requireBdcReview: true },
      contactReachable: true,
      history: [],
    })
    const signals = vi.spyOn(appServices.contacts, 'listCommercialSignals').mockResolvedValue([])
    vi.spyOn(appServices.opportunities, 'list').mockResolvedValue([])
    render(
      <CommercialQualificationPanel
        dealerId="dealer-qa"
        conversationId="conversation-qa"
        contactId="contact-qa"
        messages={[]}
        canReviewSignals={canReviewSignals}
      />,
    )
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Revisar caso' }))
    expect(await screen.findByLabelText('Petición concreta')).toBeTruthy()
    const review = screen.queryByText('Revisar señal comercial por oportunidad')
    expect(Boolean(review)).toBe(canReviewSignals)
    if (review) {
      await user.click(review)
      expect(
        await screen.findByText('Este contacto no tiene oportunidades vinculadas.'),
      ).toBeTruthy()
      expect(signals).toHaveBeenCalledOnce()
    } else {
      expect(signals).not.toHaveBeenCalled()
    }
  })
}
