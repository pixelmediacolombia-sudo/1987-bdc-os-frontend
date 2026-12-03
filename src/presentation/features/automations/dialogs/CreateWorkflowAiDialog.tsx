import type { FormEventHandler } from 'react'
import type { WorkflowDefinition } from '../../../../domain/automation/workflow'
import AutomationDialogShell from './AutomationDialogShell'

type Props = {
  prompt: string
  consent: boolean
  busy: boolean
  result: WorkflowDefinition | null
  clarification: string
  error: string
  onPromptChange: (prompt: string) => void
  onConsentChange: (consent: boolean) => void
  onCancel: () => void
  onSubmit: FormEventHandler<HTMLFormElement>
  onReview: () => void
}

export default function CreateWorkflowAiDialog({
  prompt,
  consent,
  busy,
  result,
  clarification,
  error,
  onPromptChange,
  onConsentChange,
  onCancel,
  onSubmit,
  onReview,
}: Props) {
  return (
    <AutomationDialogShell
      titleId="automation-ai-title"
      className="automation-ai-dialog"
      onBackdropClick={() => { if (!busy) onCancel() }}
    >
      <button className="automation-dialog-close" aria-label="Cerrar" disabled={busy} onClick={onCancel}>×</button>
      <p className="eyebrow">ASISTENTE DE WORKFLOWS · LOCAL</p>
      <h2 id="automation-ai-title">Crear un borrador con IA</h2>
      <p className="automation-ai-intro">Describe la automatización y revisa la propuesta antes de guardarla. Si la primera propuesta no valida, enviaremos también los problemas detectados para intentar corregirla una vez. No incluyas datos de clientes.</p>
      <form onSubmit={onSubmit}>
        <label className="automation-field" htmlFor="automation-ai-prompt">
          Describe el flujo
          <textarea
            id="automation-ai-prompt"
            value={prompt}
            onChange={(event) => onPromptChange(event.target.value)}
            minLength={12}
            maxLength={2000}
            required
            rows={5}
            placeholder="Cuando llegue un lead nuevo, clasifica la intención y crea una tarea para el equipo…"
          />
        </label>
        <label className="automation-ai-consent" htmlFor="automation-ai-consent">
          <input id="automation-ai-consent" type="checkbox" checked={consent} onChange={(event) => onConsentChange(event.target.checked)} />
          <span className="automation-ai-consent-copy">
            <strong>Confirmo que quiero enviar este texto al proveedor de IA configurado.</strong>
            <small>No se adjunta información del CRM. La propuesta no se guarda ni publica hasta que la revises.</small>
          </span>
        </label>
        {error && <p className="automation-alert" role="alert">{error}</p>}
        {clarification && <p role="status">La IA necesita una aclaración: {clarification}</p>}
        {result && <div role="status"><strong>Propuesta lista: {result.name}</strong><p>{result.nodes.length} nodos y {result.edges.length} conexiones. Se revisará en el canvas antes de guardar.</p></div>}
        <div className="automation-create-actions automation-ai-actions">
          <button type="button" className="secondary" disabled={busy} onClick={onCancel}>Cancelar</button>
          {result
            ? <button type="button" className="primary" onClick={onReview}>Revisar en canvas</button>
            : <button type="submit" className="primary" disabled={busy || !consent || prompt.trim().length < 12}>{busy ? 'Generando…' : 'Generar propuesta'}</button>}
        </div>
      </form>
    </AutomationDialogShell>
  )
}
