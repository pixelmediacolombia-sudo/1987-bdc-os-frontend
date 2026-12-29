import type { FormEventHandler } from 'react'
import AutomationDialogShell from './AutomationDialogShell'

type Props = {
  name: string
  creating: boolean
  onNameChange: (name: string) => void
  onCancel: () => void
  onSubmit: FormEventHandler<HTMLFormElement>
}

export default function CreateWorkflowFolderDialog({
  name,
  creating,
  onNameChange,
  onCancel,
  onSubmit,
}: Props) {
  return (
    <AutomationDialogShell
      titleId="automation-folder-title"
      onBackdropClick={() => {
        if (!creating) onCancel()
      }}
    >
      <button
        className="automation-dialog-close"
        aria-label="Cerrar"
        onClick={() => {
          if (!creating) onCancel()
        }}
      >
        ×
      </button>
      <p className="eyebrow">ORGANIZA WORKFLOWS</p>
      <h2 id="automation-folder-title">Nueva carpeta</h2>
      <p>Crea una carpeta para agrupar automatizaciones de este dealer.</p>
      <form onSubmit={onSubmit}>
        <label htmlFor="automation-folder-name">Nombre</label>
        <input
          id="automation-folder-name"
          value={name}
          onChange={(event) => onNameChange(event.target.value)}
          maxLength={60}
          required
          autoFocus
          placeholder="Ej. Seguimiento de leads"
        />
        <div>
          <button type="button" className="secondary" onClick={onCancel} disabled={creating}>
            Cancelar
          </button>
          <button className="primary" disabled={creating || !name.trim()}>
            {creating ? 'Creando…' : 'Crear carpeta'}
          </button>
        </div>
      </form>
    </AutomationDialogShell>
  )
}
