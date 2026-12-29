import type { MouseEvent, ReactNode } from 'react'

type Props = {
  children: ReactNode
  titleId: string
  descriptionId?: string
  className?: string
  role?: 'dialog' | 'alertdialog'
  onBackdropClick?: () => void
}

export default function AutomationDialogShell({
  children,
  titleId,
  descriptionId,
  className = '',
  role = 'dialog',
  onBackdropClick,
}: Props) {
  function handleBackdropMouseDown(event: MouseEvent<HTMLDivElement>) {
    if (event.target === event.currentTarget) onBackdropClick?.()
  }

  return (
    <div
      className="automation-modal-backdrop"
      role="presentation"
      onMouseDown={handleBackdropMouseDown}
    >
      <section
        className={className ? `automation-create-dialog ${className}` : 'automation-create-dialog'}
        role={role}
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
      >
        {children}
      </section>
    </div>
  )
}
