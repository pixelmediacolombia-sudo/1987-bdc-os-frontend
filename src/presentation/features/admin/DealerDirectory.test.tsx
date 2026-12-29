// @vitest-environment jsdom
import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { Dealer } from '../../../domain/dealer/dealer'
import { DealerDirectory } from './DealerDirectory'

const dealers: Dealer[] = Array.from({ length: 9 }, (_, index) => ({
  id: `dealer-${index + 1}`,
  name: `Dealer ${index + 1}`,
  status: 'Activo',
  users: 1,
  pendingInvitations: 0,
  initials: 'DE',
}))

describe('DealerDirectory', () => {
  it('shows four dealers per page and keeps the selected dealer available', () => {
    const onSelectDealer = vi.fn()
    render(
      <DealerDirectory
        dealers={dealers}
        total={dealers.length}
        loading={false}
        error=""
        onRetry={vi.fn()}
        status="Todos"
        onStatusChange={vi.fn()}
        onCreateDealer={vi.fn()}
        onSelectDealer={onSelectDealer}
      />,
    )

    const pagination = screen.getByRole('navigation', { name: 'Páginas de dealers' })
    expect(screen.getAllByRole('button', { name: /^Ver dealer/ })).toHaveLength(4)
    expect(within(pagination).getByText('Mostrando 1–4 de 9 dealers')).toBeTruthy()
    fireEvent.click(within(pagination).getByRole('button', { name: 'Siguiente' }))
    expect(screen.queryByRole('button', { name: 'Ver dealer Dealer 1' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Ver dealer Dealer 5' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Ver dealer Dealer 5' }))
    expect(onSelectDealer).toHaveBeenCalledWith(dealers[4])
    fireEvent.click(within(pagination).getByRole('button', { name: 'Siguiente' }))
    expect(screen.getAllByRole('button', { name: /^Ver dealer/ })).toHaveLength(1)
    expect(within(pagination).getByText('Mostrando 9–9 de 9 dealers')).toBeTruthy()
    expect(
      within(pagination).getByRole('button', { name: 'Siguiente' }).hasAttribute('disabled'),
    ).toBe(true)
  })
})
