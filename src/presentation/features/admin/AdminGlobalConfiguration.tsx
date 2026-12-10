import Icon from '../../components/Icon'

export default function AdminGlobalConfiguration() {
  return <section className="admin-view admin-global-config" aria-label="Configuración global">
    <div className="page-heading admin-page-heading">
      <div>
        <p className="eyebrow">PLATAFORMA BDC OS</p>
        <h1>Configuración</h1>
        <p className="subtitle">Los ajustes globales de plataforma se definirán antes de habilitar cambios.</p>
      </div>
    </div>

    <section className="admin-global-config-empty" aria-labelledby="admin-global-config-title">
      <span className="admin-global-config-icon"><Icon name="settings" size={19} /></span>
      <div>
        <h2 id="admin-global-config-title">Sin ajustes globales configurados</h2>
        <p>Primero se definirán el alcance, los responsables y la auditoría de cada ajuste. Esta pantalla es informativa y no cambia servicios.</p>
      </div>
    </section>
  </section>
}
