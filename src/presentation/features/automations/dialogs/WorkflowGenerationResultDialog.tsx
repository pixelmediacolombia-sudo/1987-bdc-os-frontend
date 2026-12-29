import AutomationDialogShell from './AutomationDialogShell'

export type WorkflowGenerationOutcome = {
  kind: 'success' | 'error'
  message: string
  nodes: string[]
}

type Props = {
  outcome: WorkflowGenerationOutcome
  onContinue: () => void
  onClose: () => void
}

export default function WorkflowGenerationResultDialog({ outcome, onContinue, onClose }: Props) {
  const success = outcome.kind === 'success'

  return (
    <AutomationDialogShell
      titleId="workflow-generation-result-title"
      className={`automation-ai-result-dialog automation-ai-result-dialog--${outcome.kind}`}
      role={success ? 'dialog' : 'alertdialog'}
      onBackdropClick={onClose}
    >
      <button
        type="button"
        className="automation-dialog-close"
        aria-label="Cerrar"
        onClick={onClose}
      >
        ×
      </button>
      <div className="automation-ai-result-mark" aria-hidden="true">
        {success ? '✓' : '!'}
      </div>
      <p className="eyebrow">ASISTENTE DE WORKFLOWS · LOCAL</p>
      <h2 id="workflow-generation-result-title">
        {success ? 'Workflow generado correctamente' : 'No se pudo generar el workflow'}
      </h2>
      <p className="automation-ai-result-message">{outcome.message}</p>
      {success && (
        <div className="automation-ai-result-nodes">
          <strong>Nodos creados ({outcome.nodes.length})</strong>
          <ul>
            {outcome.nodes.map((node, index) => (
              <li key={`${index}-${node}`}>{node}</li>
            ))}
          </ul>
        </div>
      )}
      <div className="automation-ai-result-actions">
        <button type="button" className="secondary" onClick={onClose}>
          {success ? 'Ahora no' : 'Cerrar'}
        </button>
        {success && (
          <button type="button" className="primary" onClick={onContinue}>
            Ver en canvas
          </button>
        )}
      </div>
    </AutomationDialogShell>
  )
}
