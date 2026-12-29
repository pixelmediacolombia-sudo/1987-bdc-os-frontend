import type { AutomationLocalTestEvent } from '../../../../domain/automation/workflow'

type Props = {
  revision: number
  triggerEvent: AutomationLocalTestEvent | null
  triggerDescription?: string
  selectedEvent: AutomationLocalTestEvent | null
  canRun: boolean
  busy: boolean
  error: string
  onEventChange: (event: AutomationLocalTestEvent | null) => void
  onCancel: () => void
  onSubmit: () => void
}

export default function LocalAutomationTestDialog({
  revision,
  triggerEvent,
  triggerDescription,
  selectedEvent,
  canRun,
  busy,
  error,
  onEventChange,
  onCancel,
  onSubmit,
}: Props) {
  return (
    <div className="automation-modal-backdrop" role="presentation">
      <section
        className="automation-run-confirm automation-local-test-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="automation-local-test-title"
      >
        <p className="eyebrow">EJECUCIÓN QA · LOCAL</p>
        <h2 id="automation-local-test-title">Ejecutar con contacto sintético</h2>
        <p>
          Creará una ejecución persistida con el borrador guardado v{revision} y el motor backend
          local. Sólo corre este workflow.
        </p>
        <label className="automation-local-test-field">
          Evento del trigger
          <select
            aria-label="Evento de prueba"
            value={selectedEvent ?? ''}
            onChange={(event) =>
              onEventChange(event.target.value === triggerEvent ? triggerEvent : null)
            }
          >
            {triggerEvent && (
              <option value={triggerEvent}>
                {triggerEvent} · {triggerDescription}
              </option>
            )}
          </select>
        </label>
        <label className="automation-local-test-field">
          Contacto de prueba
          <select aria-label="Contacto de prueba" value="qa-local" disabled>
            <option value="qa-local">QA Automatizaciones local · sintético</option>
          </select>
        </label>
        <p className="automation-local-test-note">
          Crea o reutiliza el fixture local y conserva el run en el historial. Los mensajes van al
          outbox local; no llama a Meta ni a proveedores externos.
        </p>
        {error && (
          <p className="automation-run-error" role="alert">
            {error}
          </p>
        )}
        <div>
          <button className="secondary" onClick={onCancel} disabled={busy}>
            Cancelar
          </button>
          <button
            className="primary"
            onClick={onSubmit}
            disabled={!canRun || !selectedEvent || busy}
          >
            {busy ? 'Iniciando…' : 'Crear ejecución QA'}
          </button>
        </div>
      </section>
    </div>
  )
}
