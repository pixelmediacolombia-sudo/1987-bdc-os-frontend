import AutomationDialogShell from './AutomationDialogShell'

type Props = {
  onKeepEditing: () => void
  onDiscard: () => void
}

export default function DiscardWorkflowChangesDialog({ onKeepEditing, onDiscard }: Props) {
  return (
    <AutomationDialogShell
      titleId="automation-discard-title"
      descriptionId="automation-discard-description"
      className="automation-discard-dialog"
      role="alertdialog"
    >
      <p className="eyebrow">CAMBIOS SIN GUARDAR</p>
      <h2 id="automation-discard-title">¿Estás seguro de que vas a volver?</h2>
      <p id="automation-discard-description">Se perderán los cambios sin guardar.</p>
      <div className="automation-discard-actions">
        <button type="button" className="secondary" autoFocus onClick={onKeepEditing}>
          No
        </button>
        <button type="button" className="primary automation-discard-confirm" onClick={onDiscard}>
          Sí
        </button>
      </div>
    </AutomationDialogShell>
  )
}
