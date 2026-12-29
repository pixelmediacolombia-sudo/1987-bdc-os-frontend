import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import OpportunityBoard from './OpportunityBoard'

afterEach(cleanup)

it('uses native scrolling without navigation buttons and keeps card keyboard controls intact', () => {
  render(
    <OpportunityBoard columns={5}>
      <section className="opportunity-lane">
        <label>
          Etapa
          <select>
            <option>Nuevo</option>
          </select>
        </label>
      </section>
    </OpportunityBoard>,
  )
  const region = screen.getByRole('region', { name: 'Tablero de oportunidades por etapa' })
  const scrollBy = vi.fn()
  region.scrollBy = scrollBy
  expect(screen.queryByRole('button', { name: /etapas anteriores|etapas siguientes/i })).toBeNull()
  fireEvent.keyDown(region, { key: 'ArrowRight' })
  expect(scrollBy.mock.calls[0][0].left).toBeGreaterThan(0)
  fireEvent.keyDown(region, { key: 'ArrowLeft' })
  expect(scrollBy.mock.calls[1][0].left).toBeLessThan(0)
  fireEvent.keyDown(screen.getByLabelText('Etapa'), { key: 'ArrowRight' })
  expect(scrollBy).toHaveBeenCalledTimes(2)
})
