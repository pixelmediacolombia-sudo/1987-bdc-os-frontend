import { useState, type FormEvent } from 'react'
import Icon from '../../components/Icon'
import type { Dealer, DealerInvitation } from '../../../domain/dealer/dealer'
import { DealerStatusBadge } from './AdminStates'
import { DealerConfigurationPanel } from './DealerConfigurationPanel'
import { DealerPolicyOverridesPanel } from './DealerPolicyOverridesPanel'
import { AttributionReviewPanel } from './AttributionReviewPanel'
import { MemberInviteForm } from './MemberInviteForm'
import ReportsView from '../reports/ReportsView'
import MetaView from '../meta/MetaView'
import WorkflowMigrationPanel from '../automations/WorkflowMigrationPanel'
import OperationMigrationPanel from '../dealer-settings/OperationMigrationPanel'
import CaptureMigrationPanel from '../dealer-settings/CaptureMigrationPanel'
import PilotRehearsalPanel from '../dealer-settings/PilotRehearsalPanel'
import GhlBackupsPanel from '../dealer-settings/GhlBackupsPanel'
import './dealer-reporting.css'

export function DealerDetails({
  dealer,
  onClose,
  onInviteMember,
  onInvited,
  onRename,
  onDelete,
}: {
  dealer: Dealer
  onClose: () => void
  onInviteMember: (name: string, email: string) => Promise<DealerInvitation>
  onInvited: () => void
  onRename: (name: string) => Promise<void>
  onDelete: (dealerId: string) => Promise<void>
}) {
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const [dealerName, setDealerName] = useState(
    dealer.name === 'Dealer sin nombre' ? '' : dealer.name,
  )
  const [savingName, setSavingName] = useState(false)
  const [nameError, setNameError] = useState('')
  const [nameSaved, setNameSaved] = useState(false)
  const [view, setView] = useState<
    | 'profile'
    | 'results'
    | 'meta'
    | 'ghl-backups'
    | 'workflow-migrations'
    | 'operation-migrations'
    | 'capture-migrations'
    | 'pilot-rehearsals'
  >('profile')

  async function deleteDealer() {
    setDeleting(true)
    setDeleteError('')
    try {
      await onDelete(dealer.id)
    } catch (cause) {
      setDeleteError(cause instanceof Error ? cause.message : 'No pudimos eliminar el dealer.')
    } finally {
      setDeleting(false)
    }
  }

  async function saveDealerName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const name = dealerName.trim()
    if (!name || name.length > 160) {
      setNameError('Ingresa un nombre de hasta 160 caracteres.')
      return
    }
    setSavingName(true)
    setNameError('')
    setNameSaved(false)
    try {
      await onRename(name)
      setNameSaved(true)
    } catch (cause) {
      setNameError(cause instanceof Error ? cause.message : 'No pudimos guardar el nombre.')
    } finally {
      setSavingName(false)
    }
  }

  return (
    <div
      className="overlay drawer-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !confirmDelete) onClose()
      }}
    >
      <aside
        className="drawer admin-dealer-drawer admin-dealer-drawer--reporting"
        role="dialog"
        aria-modal="true"
        aria-labelledby="dealer-detail-title"
      >
        <div className="drawer-top">
          <span className="eyebrow">RESUMEN DE CUENTA</span>
          <button className="icon-button" aria-label="Cerrar detalle del dealer" onClick={onClose}>
            <Icon name="close" />
          </button>
        </div>
        <span className="dealer-detail-avatar">{dealer.initials}</span>
        <h2 id="dealer-detail-title">{dealer.name}</h2>
        <p className="dealer-id">ID · {dealer.id}</p>
        <DealerStatusBadge status={dealer.status} />
        <div className="dealer-reporting-tabs" role="tablist" aria-label="Secciones del dealer">
          {(
            [
              ['profile', 'Ficha'],
              ['results', 'Resultados'],
              ['meta', 'Meta'],
              ['ghl-backups', 'Respaldo GHL'],
              ['workflow-migrations', 'Workflows GHL'],
              ['operation-migrations', 'Embudo y agenda'],
              ['capture-migrations', 'Formularios y páginas'],
              ['pilot-rehearsals', 'Piloto integral'],
            ] as const
          ).map(([id, label]) => (
            <button
              type="button"
              role="tab"
              key={id}
              id={`dealer-tab-${id}`}
              aria-controls={`dealer-panel-${id}`}
              aria-selected={view === id}
              onClick={() => setView(id)}
            >
              {label}
            </button>
          ))}
        </div>
        <section
          key={`${dealer.id}:${view}`}
          role="tabpanel"
          id={`dealer-panel-${view}`}
          aria-labelledby={`dealer-tab-${view}`}
        >
          {view === 'pilot-rehearsals' ? (
            <PilotRehearsalPanel
              dealerId={dealer.id}
              language={document.documentElement.lang === 'en' ? 'en' : 'es'}
            />
          ) : view === 'capture-migrations' ? (
            <CaptureMigrationPanel
              dealerId={dealer.id}
              language={document.documentElement.lang === 'en' ? 'en' : 'es'}
            />
          ) : view === 'operation-migrations' ? (
            <OperationMigrationPanel
              dealerId={dealer.id}
              language={document.documentElement.lang === 'en' ? 'en' : 'es'}
            />
          ) : view === 'workflow-migrations' ? (
            <WorkflowMigrationPanel dealerId={dealer.id} />
          ) : view === 'results' ? (
            <ReportsView dealer={dealer} />
          ) : view === 'meta' ? (
            <MetaView dealer={dealer} />
          ) : view === 'ghl-backups' ? (
            <GhlBackupsPanel
              dealerId={dealer.id}
              language={document.documentElement.lang === 'en' ? 'en' : 'es'}
            />
          ) : (
            <>
              <section className="admin-member-invite" aria-label="Editar nombre del dealer">
                <h3>Nombre del dealer</h3>
                <form onSubmit={(event) => void saveDealerName(event)}>
                  <label>
                    Nombre visible
                    <input
                      required
                      maxLength={160}
                      value={dealerName}
                      onChange={(event) => {
                        setDealerName(event.target.value)
                        setNameSaved(false)
                      }}
                    />
                  </label>
                  {nameError && (
                    <p className="admin-form-error" role="alert">
                      {nameError}
                    </p>
                  )}
                  {nameSaved && (
                    <p className="admin-success" role="status">
                      Nombre guardado en la ficha del dealer.
                    </p>
                  )}
                  <button className="primary" disabled={savingName}>
                    {savingName ? 'Guardando…' : 'Guardar nombre'}
                  </button>
                </form>
              </section>
              <div className="dealer-detail-facts">
                <div>
                  <small>Miembros activos</small>
                  <strong>{dealer.users}</strong>
                </div>
                <div>
                  <small>Invitaciones pendientes</small>
                  <strong>{dealer.pendingInvitations}</strong>
                </div>
              </div>
              <div className="dealer-detail-note">
                Los miembros se cuentan después de aceptar la invitación y crear su contraseña. El
                estado se actualizará a Activo al completar ese proceso.
              </div>
              <DealerConfigurationPanel dealerId={dealer.id} />
              <AttributionReviewPanel dealerId={dealer.id} />
              <DealerPolicyOverridesPanel dealerId={dealer.id} />
              <MemberInviteForm onInvite={onInviteMember} onInvited={onInvited} />
              <div className="dealer-detail-actions">
                <button className="secondary dealer-detail-close" onClick={onClose}>
                  Cerrar ficha
                </button>
                <button className="dealer-delete-trigger" onClick={() => setConfirmDelete(true)}>
                  Eliminar dealer
                </button>
              </div>
              {deleteError && (
                <p className="admin-form-error" role="alert">
                  {deleteError}
                </p>
              )}
              {confirmDelete && (
                <div
                  className="dealer-delete-confirm"
                  role="alertdialog"
                  aria-labelledby="dealer-delete-title"
                  aria-describedby="dealer-delete-warning"
                >
                  <h3 id="dealer-delete-title">¿Eliminar {dealer.name}?</h3>
                  <p id="dealer-delete-warning">
                    Esta acción no se puede deshacer. También eliminará sus invitaciones, membresías
                    y datos asociados al dealer.
                  </p>
                  <div>
                    <button
                      className="secondary"
                      onClick={() => setConfirmDelete(false)}
                      disabled={deleting}
                    >
                      Cancelar
                    </button>
                    <button
                      className="dealer-delete-button"
                      onClick={() => void deleteDealer()}
                      disabled={deleting}
                    >
                      {deleting ? 'Eliminando…' : 'Sí, eliminar dealer'}
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      </aside>
    </div>
  )
}
