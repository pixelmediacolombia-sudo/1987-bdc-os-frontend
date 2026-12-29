import type { RecordScope } from '../../domain/contact/record-scope'
import './record-navigation.css'

export default function RecordContextBar({
  scope,
  onClear,
}: {
  scope?: RecordScope | null
  onClear?: () => void
}) {
  if (!scope) return null
  return (
    <section className="record-context-bar" aria-label="Contexto del registro">
      <div>
        <small>{scope.opportunityId ? 'OPORTUNIDAD VINCULADA' : 'CONTACTO VINCULADO'}</small>
        <strong>{scope.label}</strong>
        <p>Solo se muestran los registros vinculados que tu cuenta puede consultar.</p>
      </div>
      {onClear && (
        <button className="secondary" onClick={onClear}>
          Quitar filtro del registro
        </button>
      )}
    </section>
  )
}
