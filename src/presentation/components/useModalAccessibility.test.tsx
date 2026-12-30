// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { manageModal } from './useModalAccessibility'

afterEach(() => {
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})
const visibleControls = () =>
  vi.spyOn(HTMLElement.prototype, 'getClientRects').mockImplementation(function (
    this: HTMLElement,
  ) {
    return (this.hidden ? [] : [{ width: 100, height: 40 }]) as unknown as DOMRectList
  })

describe('modal keyboard and focus accessibility', () => {
  it('keeps Tab and Shift+Tab in the visible enabled controls and restores the opener', () => {
    visibleControls()
    document.body.innerHTML =
      '<div id="shell"><button id="open">Open</button><section role="dialog"><button id="close" aria-label="Cerrar">×</button><input hidden><fieldset disabled><input></fieldset><input id="last"></section></div>'
    const root = document.getElementById('shell')!,
      opener = document.getElementById('open')!
    opener.focus()
    const release = manageModal(root.querySelector('section')!, root)
    expect(document.activeElement?.id).toBe('close')
    expect(opener.inert).toBe(true)
    document.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true }),
    )
    expect(document.activeElement?.id).toBe('last')
    document.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }),
    )
    expect(document.activeElement?.id).toBe('close')
    release()
    expect(opener.inert).toBeFalsy()
    expect(document.activeElement).toBe(opener)
  })

  it('uses the actual close action once and respects a disabled close control', () => {
    visibleControls()
    document.body.innerHTML =
      '<div id="shell"><section role="dialog"><button aria-label="Close">×</button></section></div>'
    const root = document.getElementById('shell')!,
      close = root.querySelector('button')!,
      click = vi.fn()
    close.addEventListener('click', click)
    const release = manageModal(root.querySelector('section')!, root)
    document.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
    )
    expect(click).toHaveBeenCalledTimes(1)
    close.disabled = true
    document.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
    )
    expect(click).toHaveBeenCalledTimes(1)
    release()
  })

  it('preserves existing inert regions and leaves the mouse backdrop usable', () => {
    visibleControls()
    document.body.innerHTML =
      '<div id="shell"><aside inert></aside><button data-modal-backdrop></button><section role="dialog"><input autofocus></section></div>'
    const root = document.getElementById('shell')!,
      aside = root.querySelector('aside')!,
      backdrop = root.querySelector('button')!
    aside.inert = true
    const release = manageModal(root.querySelector('section')!, root)
    expect(backdrop.inert).toBeFalsy()
    release()
    expect(aside.inert).toBe(true)
  })

  it('leaves Escape and Tab to a nested open native dialog', () => {
    visibleControls()
    document.body.innerHTML =
      '<div id="shell"><section role="dialog"><button aria-label="Close">×</button><dialog open><input id="nested"></dialog></section></div>'
    const root = document.getElementById('shell')!
    const close = root.querySelector('button')!
    const click = vi.fn()
    close.addEventListener('click', click)
    const release = manageModal(root.querySelector('section')!, root)
    const input = document.getElementById('nested')!
    input.focus()
    for (const key of ['Escape', 'Tab']) {
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
      input.dispatchEvent(event)
      expect(event.defaultPrevented).toBe(false)
    }
    expect(click).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(input)
    release()
  })
})
