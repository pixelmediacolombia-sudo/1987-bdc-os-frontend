import { useEffect, type RefObject } from 'react'

const selectors = 'button, input:not([type="hidden"]), select, textarea, a[href], [tabindex]'

export function focusableIn(dialog: HTMLElement): HTMLElement[] {
  return Array.from(dialog.querySelectorAll<HTMLElement>(selectors)).filter(
    (element) =>
      !element.matches(':disabled') &&
      element.tabIndex >= 0 &&
      !element.closest('[inert], [hidden]') &&
      getComputedStyle(element).visibility !== 'hidden' &&
      element.getClientRects().length > 0,
  )
}

export function manageModal(
  dialog: HTMLElement,
  boundary: HTMLElement,
  previous = document.activeElement instanceof HTMLElement ? document.activeElement : null,
): () => void {
  const backgrounds: Array<{ element: HTMLElement; inert: boolean }> = []
  for (
    let child: HTMLElement | null = dialog;
    child && child !== boundary;
    child = child.parentElement
  ) {
    for (const sibling of Array.from(child.parentElement?.children ?? [])) {
      if (
        sibling !== child &&
        sibling instanceof HTMLElement &&
        !sibling.matches('[data-modal-backdrop]')
      ) {
        backgrounds.push({ element: sibling, inert: sibling.inert })
        sibling.inert = true
      }
    }
  }
  const hadTabIndex = dialog.hasAttribute('tabindex')
  if (!hadTabIndex) dialog.tabIndex = -1
  if (!dialog.contains(document.activeElement))
    (focusableIn(dialog)[0] ?? dialog).focus({ preventScroll: true })

  const onKey = (event: KeyboardEvent) => {
    const target = event.target instanceof Element ? event.target : document.activeElement
    const nativeDialog = target?.closest('dialog[open]')
    if (nativeDialog && nativeDialog !== dialog && dialog.contains(nativeDialog)) return

    if (event.key === 'Escape') {
      const close = Array.from(dialog.querySelectorAll<HTMLButtonElement>('button')).find(
        (button) =>
          !button.disabled &&
          (/^(Cerrar|Close)\b/i.test(button.getAttribute('aria-label') ?? '') ||
            /^(Cancelar|Cancel|Seguir editando|Continuar editando|Permanecer aquí|Keep editing|Continue editing|Stay here)$/i.test(
              button.textContent?.trim() ?? '',
            )),
      )
      if (close) {
        event.preventDefault()
        event.stopImmediatePropagation()
        close.click()
      }
      return
    }
    if (event.key !== 'Tab') return
    const controls = focusableIn(dialog)
    const first = controls[0],
      last = controls.at(-1)
    if (!first || !dialog.contains(document.activeElement)) {
      event.preventDefault()
      event.stopImmediatePropagation()
      ;(first ?? dialog).focus()
    } else if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      event.stopImmediatePropagation()
      last?.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      event.stopImmediatePropagation()
      first.focus()
    }
  }
  document.addEventListener('keydown', onKey, true)
  return () => {
    document.removeEventListener('keydown', onKey, true)
    for (const { element, inert } of backgrounds) element.inert = inert
    if (!hadTabIndex) dialog.removeAttribute('tabindex')
    if (previous?.isConnected && !previous.closest('[inert]'))
      previous.focus({ preventScroll: true })
  }
}

export function useModalAccessibility(root: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const shell = root.current
    if (!shell) return
    // Unsaved-work dialogs are siblings of the shell inside the workspace provider.
    const boundary = shell.parentElement ?? shell
    let current: HTMLElement | undefined
    let release: (() => void) | undefined
    const focusHistory: HTMLElement[] = []
    const openers = new WeakMap<HTMLElement, HTMLElement | null>()
    const rememberFocus = (event: FocusEvent) => {
      if (event.target instanceof HTMLElement) {
        focusHistory.push(event.target)
        if (focusHistory.length > 50) focusHistory.shift()
      }
    }
    document.addEventListener('focusin', rememberFocus, true)
    const update = () => {
      const next = Array.from(
        boundary.querySelectorAll<HTMLElement>(
          '[aria-modal="true"][role="dialog"], [aria-modal="true"][role="alertdialog"]',
        ),
      )
        .filter(
          (dialog) =>
            dialog.getClientRects().length > 0 && getComputedStyle(dialog).visibility !== 'hidden',
        )
        .at(-1)
      if (next === current) return
      if (next && !openers.has(next)) {
        // React autoFocus can run before this observer; retain the real opener.
        openers.set(
          next,
          [...focusHistory]
            .reverse()
            .find(
              (element) =>
                element.isConnected && !next.contains(element) && !element.closest('[inert]'),
            ) ?? null,
        )
      }
      release?.()
      current = next
      release = next ? manageModal(next, boundary, openers.get(next) ?? null) : undefined
    }
    const observer = new MutationObserver(update)
    observer.observe(boundary, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['role', 'aria-modal'],
    })
    update()
    return () => {
      observer.disconnect()
      document.removeEventListener('focusin', rememberFocus, true)
      release?.()
    }
  }, [root])
}
