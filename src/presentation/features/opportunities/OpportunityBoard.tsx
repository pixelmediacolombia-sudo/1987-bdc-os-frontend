import { useEffect, useLayoutEffect, useId, useRef, type ReactNode } from 'react'
import './opportunity-board-scroll.css'

export default function OpportunityBoard({
  columns,
  focusId,
  focusFirst = false,
  children,
}: {
  columns: number
  focusId?: string
  focusFirst?: boolean
  children: ReactNode
}) {
  const viewport = useRef<HTMLDivElement>(null)
  const hintId = useId()
  useLayoutEffect(() => {
    const node = viewport.current
    if (!node) return
    let frame = 0
    const measure = () => {
      const bottom =
        (window.visualViewport?.height ?? window.innerHeight) +
        (window.visualViewport?.offsetTop ?? 0)
      const height = `${Math.max(96, Math.floor(bottom - node.getBoundingClientRect().top - 20))}px`
      if (node.style.height !== height) node.style.height = height
    }
    const schedule = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(measure)
    }
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(schedule)
    const view = node.closest('.opportunities-view')
    if (view)
      for (const child of Array.from(view.children))
        if (child !== node.parentElement) observer?.observe(child)
    const content = node.closest('.content')
    content?.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    window.visualViewport?.addEventListener('resize', schedule)
    measure()
    return () => {
      cancelAnimationFrame(frame)
      observer?.disconnect()
      content?.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      window.visualViewport?.removeEventListener('resize', schedule)
    }
  }, [columns])

  useEffect(() => {
    const node = viewport.current
    if (!node || (!focusId && !focusFirst)) return
    const cards = Array.from(node.querySelectorAll<HTMLElement>('[data-opportunity-id]'))
    const card = focusId ? cards.find((item) => item.dataset.opportunityId === focusId) : cards[0]
    const lane = card?.closest('.opportunity-lane')
    if (lane)
      node.scrollLeft += lane.getBoundingClientRect().left - node.getBoundingClientRect().left
  }, [focusId, focusFirst])

  function move(direction: number) {
    const node = viewport.current
    if (!node) return
    const lane = node.querySelector('.opportunity-lane')
    const distance = (lane?.getBoundingClientRect().width || 340) + 16
    node.scrollBy({ left: direction * distance, behavior: 'auto' })
  }

  return (
    <div className="opportunity-board-shell">
      <p className="opportunity-board-hint" id={hintId}>
        Desplaza el tablero para ver todas las etapas.
      </p>
      <div
        className="opportunity-board-scroller"
        ref={viewport}
        role="region"
        aria-label="Tablero de oportunidades por etapa"
        aria-describedby={hintId}
        tabIndex={0}
        onKeyDown={(event) => {
          if (
            event.target !== event.currentTarget ||
            !['ArrowLeft', 'ArrowRight'].includes(event.key)
          )
            return
          event.preventDefault()
          move(event.key === 'ArrowLeft' ? -1 : 1)
        }}
      >
        <div
          className="opportunity-board"
          style={{ gridTemplateColumns: `repeat(${columns}, var(--opportunity-column-width))` }}
        >
          {children}
        </div>
      </div>
    </div>
  )
}
