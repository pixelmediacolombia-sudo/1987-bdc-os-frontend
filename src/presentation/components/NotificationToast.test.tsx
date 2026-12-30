import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import NotificationToast from './NotificationToast'

const notification = {
  id: 'one',
  dealerId: 'dealer',
  dealerName: 'QA',
  title: 'Aviso',
  body: 'Texto',
  readAt: null,
  createdAt: '',
}
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
})
it('keeps the notice available while the browser tab is hidden', () => {
  vi.useFakeTimers()
  const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
  const dismiss = vi.fn()
  render(
    <NotificationToast
      notification={notification}
      en={false}
      onOpen={vi.fn()}
      onDismiss={dismiss}
    />,
  )
  act(() => vi.advanceTimersByTime(30000))
  expect(dismiss).not.toHaveBeenCalled()
  visibility.mockReturnValue('visible')
  fireEvent(document, new Event('visibilitychange'))
  act(() => vi.advanceTimersByTime(8000))
  expect(dismiss).toHaveBeenCalledWith('dealer:one')
})
it('dismisses after eight seconds and pauses while hovered', () => {
  vi.useFakeTimers()
  const dismiss = vi.fn()
  render(
    <NotificationToast
      notification={notification}
      en={false}
      onOpen={vi.fn()}
      onDismiss={dismiss}
    />,
  )
  const toast = screen.getByRole('status')
  fireEvent.mouseEnter(toast)
  act(() => vi.advanceTimersByTime(10_000))
  expect(dismiss).not.toHaveBeenCalled()
  fireEvent.mouseLeave(toast)
  act(() => vi.advanceTimersByTime(8000))
  expect(dismiss).toHaveBeenCalledWith('dealer:one')
})
it('pauses while keyboard focus is inside and offers an explicit open action', () => {
  vi.useFakeTimers()
  const dismiss = vi.fn(),
    open = vi.fn()
  render(
    <NotificationToast notification={notification} en={true} onOpen={open} onDismiss={dismiss} />,
  )
  const button = screen.getByRole('button', { name: /View notifications/ })
  fireEvent.focus(button)
  act(() => vi.advanceTimersByTime(10_000))
  expect(dismiss).not.toHaveBeenCalled()
  fireEvent.click(button)
  expect(open).toHaveBeenCalledTimes(1)
  fireEvent.click(screen.getByRole('button', { name: 'Dismiss notification' }))
  expect(dismiss).toHaveBeenCalledWith('dealer:one')
})
