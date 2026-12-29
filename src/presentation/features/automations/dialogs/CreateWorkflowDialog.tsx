import type { FormEventHandler } from 'react'
import AutomationDialogShell from './AutomationDialogShell'

type Props = {
  name: string
  saving: boolean
  onNameChange: (name: string) => void
  onCancel: () => void
  onSubmit: FormEventHandler<HTMLFormElement>
}

export default function CreateWorkflowDialog({
  name,
  saving,
  onNameChange,
  onCancel,
  onSubmit,
}: Props) {
  return (
    <AutomationDialogShell titleId="automation-create-title" onBackdropClick={onCancel}>
      <button className="automation-dialog-close" aria-label="Cerrar" onClick={onCancel}>
        ×
      </button>
      <p className="eyebrow">NUEVO WORKFLOW</p>
      <h2 id="automation-create-title">Crea un borrador</h2>
      <p>Ponle un nombre y abre el canvas para conectar su primer trigger.</p>
      <form onSubmit={onSubmit}>
        <label htmlFor="automation-create-name">Nombre</label>
        <input
          id="automation-create-name"
          value={name}
          onChange={(event) => onNameChange(event.target.value)}
          maxLength={120}
          required
          autoFocus
          placeholder="Ej. Seguimiento de mensajes entrantes"
        />
        <div>
          <button type="button" className="secondary" onClick={onCancel}>
            Cancelar
          </button>
          <button className="primary" disabled={saving || !name.trim()}>
            {saving ? 'Creando…' : 'Crear borrador'}
          </button>
        </div>
      </form>
    </AutomationDialogShell>
  )
}
