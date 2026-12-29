import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import './workspace-navigation.css'

type Guard = { dirty: boolean; busy: boolean; label: string; discard?: () => void }
type Navigation = {
  request: (action: () => void) => void
  register: (id: string, guard: Guard) => () => void
}
const Context = createContext<Navigation>({
  request: (action) => action(),
  register: () => () => undefined,
})

export function useWorkspaceNavigation() {
  return useContext(Context)
}

export function useUnsavedWorkspaceChanges(guard: Guard) {
  const id = useId(),
    { register } = useWorkspaceNavigation()
  const { dirty, busy, label, discard } = guard
  useLayoutEffect(
    () => register(id, { dirty, busy, label, discard }),
    [register, id, dirty, busy, label, discard],
  )
}

export function WorkspaceNavigationProvider({ children }: { children: ReactNode }) {
  const guards = useRef(new Map<string, Guard>())
  const [pending, setPending] = useState<{
    action: () => void
    busy: boolean
    label: string
  } | null>(null)
  const dialog = useRef<HTMLElement>(null)
  const register = useCallback((id: string, guard: Guard) => {
    guards.current.set(id, guard)
    return () => {
      guards.current.delete(id)
    }
  }, [])
  const request = useCallback((action: () => void) => {
    const active = [...guards.current.values()].filter((guard) => guard.dirty || guard.busy)
    if (!active.length) {
      action()
      return
    }
    setPending({
      action,
      busy: active.some((guard) => guard.busy),
      label: active.map((guard) => guard.label).join(', '),
    })
  }, [])
  useEffect(() => {
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (![...guards.current.values()].some((guard) => guard.dirty || guard.busy)) return
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', beforeUnload)
    return () => window.removeEventListener('beforeunload', beforeUnload)
  }, [])
  useEffect(() => {
    if (!pending) return
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    dialog.current?.querySelector<HTMLButtonElement>('button')?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        setPending(null)
      }
      if (event.key !== 'Tab') return
      const buttons = Array.from(
        dialog.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? [],
      )
      const first = buttons[0],
        last = buttons[buttons.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last?.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first?.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      if (previous?.isConnected) previous.focus({ preventScroll: true })
    }
  }, [pending])

  function confirm() {
    if (!pending || [...guards.current.values()].some((guard) => guard.busy)) return
    for (const guard of guards.current.values()) if (guard.dirty) guard.discard?.()
    const action = pending.action
    setPending(null)
    action()
  }

  return (
    <Context.Provider value={{ request, register }}>
      {children}
      {pending && (
        <div className="workspace-leave-overlay">
          <section
            className="workspace-leave-dialog"
            ref={dialog}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="workspace-leave-title"
            aria-describedby="workspace-leave-description"
          >
            <h2 id="workspace-leave-title">
              {pending.busy ? 'Operación en curso' : 'Cambios sin guardar'}
            </h2>
            <p id="workspace-leave-description">
              {pending.busy
                ? 'Espera a que termine la operación antes de salir.'
                : `Hay cambios pendientes en ${pending.label}. Puedes seguir editando o descartarlos para continuar.`}
            </p>
            <div>
              <button className="secondary" onClick={() => setPending(null)}>
                Permanecer aquí
              </button>
              {!pending.busy && (
                <button className="primary" onClick={confirm}>
                  Descartar y continuar
                </button>
              )}
            </div>
          </section>
        </div>
      )}
    </Context.Provider>
  )
}
