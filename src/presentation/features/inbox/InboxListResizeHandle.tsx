import { useLayoutEffect, useRef, useState, type RefObject } from 'react'

const minimumWidth = 240
const defaultWidth = 292

export default function InboxListResizeHandle({
  workspaceRef,
  en,
}: {
  workspaceRef: RefObject<HTMLDivElement | null>
  en: boolean
}) {
  const [width, setWidth] = useState(defaultWidth)
  const [maximumWidth, setMaximumWidth] = useState(560)
  const [dragging, setDragging] = useState(false)
  const currentWidth = useRef(defaultWidth)
  const drag = useRef<{ x: number; width: number } | null>(null)

  function resize(value: number, maximum = maximumWidth) {
    const next = Math.max(minimumWidth, Math.min(maximum, value))
    currentWidth.current = next
    workspaceRef.current?.style.setProperty('--inbox-list-width', `${next}px`)
    setWidth(next)
  }

  useLayoutEffect(() => {
    const workspace = workspaceRef.current
    if (!workspace) return
    const update = () => {
      const detailsWidth = workspace.closest('.has-details') ? 280 : 0
      const maximum = Math.max(
        minimumWidth,
        Math.min(560, workspace.clientWidth - detailsWidth - 368),
      )
      setMaximumWidth(maximum)
      const next = Math.max(minimumWidth, Math.min(maximum, currentWidth.current))
      currentWidth.current = next
      workspace.style.setProperty('--inbox-list-width', `${next}px`)
      setWidth(next)
    }
    update()
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(update)
    observer?.observe(workspace)
    window.addEventListener('resize', update)
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', update)
      workspace.style.removeProperty('--inbox-list-width')
    }
  }, [workspaceRef])

  function stopDragging() {
    drag.current = null
    setDragging(false)
  }

  return (
    <div
      className={`inbox-list-resizer ${dragging ? 'is-dragging' : ''}`}
      role="separator"
      tabIndex={0}
      aria-label={en ? 'Resize conversation list' : 'Cambiar ancho de la lista de conversaciones'}
      aria-orientation="vertical"
      aria-controls="inbox-conversations"
      aria-valuemin={minimumWidth}
      aria-valuemax={maximumWidth}
      aria-valuenow={width}
      aria-valuetext={`${Math.round(width)} px`}
      title={
        en
          ? 'Drag or use Left/Right. Double-click to reset.'
          : 'Arrastra o usa las flechas izquierda/derecha. Doble clic para restablecer.'
      }
      onPointerDown={(event) => {
        if (event.button !== 0) return
        event.preventDefault()
        event.currentTarget.focus()
        event.currentTarget.setPointerCapture(event.pointerId)
        drag.current = { x: event.clientX, width: currentWidth.current }
        setDragging(true)
      }}
      onPointerMove={(event) => {
        if (drag.current) resize(drag.current.width + event.clientX - drag.current.x)
      }}
      onPointerUp={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          event.currentTarget.releasePointerCapture(event.pointerId)
        }
        stopDragging()
      }}
      onPointerCancel={stopDragging}
      onLostPointerCapture={stopDragging}
      onDoubleClick={() => resize(defaultWidth)}
      onKeyDown={(event) => {
        const step = event.shiftKey ? 40 : 16
        const value =
          event.key === 'ArrowLeft'
            ? width - step
            : event.key === 'ArrowRight'
              ? width + step
              : event.key === 'Home'
                ? minimumWidth
                : event.key === 'End'
                  ? maximumWidth
                  : undefined
        if (value === undefined) return
        event.preventDefault()
        resize(value)
      }}
    />
  )
}
