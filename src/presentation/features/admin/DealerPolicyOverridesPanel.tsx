import { useEffect, useState, type FormEvent } from 'react'
import { appServices } from '../../../core/container'
import type { DealerPolicyHistoryEntry, DealerPolicyOverrides, DealerPolicyPreview, DealerPolicySettings, VehiclePaymentRange } from '../../../domain/dealer/dealer-policy'

type QuietToggle = 'inherit' | 'enabled' | 'disabled'
type OtherDraft = { id: number; name: string; min: string; target: string }
type VehicleKey = 'sedan' | 'suv' | 'truck'
const VEHICLES: Array<{ key: VehicleKey; label: string }> = [
  { key: 'sedan', label: 'Sedán' },
  { key: 'suv', label: 'SUV' },
  { key: 'truck', label: 'Troca' },
]

export function DealerPolicyOverridesPanel({ dealerId }: { dealerId: string }) {
  const [settings, setSettings] = useState<DealerPolicySettings | null>(null)
  const [vehicleRanges, setVehicleRanges] = useState<Record<VehicleKey, { min: string; target: string }>>({ sedan: blankRange(), suv: blankRange(), truck: blankRange() })
  const [others, setOthers] = useState<OtherDraft[]>([emptyOther(1)])
  const [nextOtherId, setNextOtherId] = useState(2)
  const [quietToggle, setQuietToggle] = useState<QuietToggle>('inherit')
  const [quietStart, setQuietStart] = useState('')
  const [quietEnd, setQuietEnd] = useState('')
  const [preview, setPreview] = useState<DealerPolicyPreview | null>(null)
  const [loading, setLoading] = useState(true)
  const [working, setWorking] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function load() {
    setLoading(true); setError(''); setPreview(null)
    try {
      const response = await appServices.dealerPolicy.get(dealerId)
      if (!isDealerPolicySettings(response)) throw new Error('La respuesta de políticas no es válida.')
      setSettings(response)
      const ranges = response.currentOverrides.vehicleDownPayments
      setVehicleRanges({
        sedan: { min: valueOf(ranges?.sedan?.min), target: valueOf(ranges?.sedan?.target) },
        suv: { min: valueOf(ranges?.suv?.min), target: valueOf(ranges?.suv?.target) },
        truck: { min: valueOf(ranges?.truck?.min), target: valueOf(ranges?.truck?.target) },
      })
      const custom = ranges?.other ?? []
      setOthers(custom.length ? custom.map((entry, index) => ({ id: index + 1, name: entry.name, min: valueOf(entry.min), target: valueOf(entry.target) })) : [emptyOther(1)])
      setNextOtherId(custom.length + 1)
      setQuietToggle(response.currentOverrides.quietHours?.enabled === undefined ? 'inherit' : response.currentOverrides.quietHours.enabled ? 'enabled' : 'disabled')
      setQuietStart(response.currentOverrides.quietHours?.start ?? '')
      setQuietEnd(response.currentOverrides.quietHours?.end ?? '')
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'No pudimos cargar las políticas del dealer.') }
    finally { setLoading(false) }
  }

  useEffect(() => { void load() }, [dealerId])

  function buildOverrides(): DealerPolicyOverrides {
    const vehicleDownPayments: NonNullable<DealerPolicyOverrides['vehicleDownPayments']> = {}
    for (const { key } of VEHICLES) {
      const draft = vehicleRanges[key]
      const range: { min?: number; target?: number } = {}
      if (draft.min.trim()) range.min = Number(draft.min)
      if (draft.target.trim()) range.target = Number(draft.target)
      if (Object.keys(range).length) vehicleDownPayments[key] = range
    }
    const custom = others.filter((entry) => entry.name.trim()).map((entry) => ({
      name: entry.name.trim(),
      ...(entry.min.trim() ? { min: Number(entry.min) } : {}),
      ...(entry.target.trim() ? { target: Number(entry.target) } : {}),
    }))
    if (custom.length) vehicleDownPayments.other = custom

    const quietHours: NonNullable<DealerPolicyOverrides['quietHours']> = {}
    if (quietToggle !== 'inherit') quietHours.enabled = quietToggle === 'enabled'
    if (quietStart.trim()) quietHours.start = quietStart
    if (quietEnd.trim()) quietHours.end = quietEnd
    return {
      ...(Object.keys(vehicleDownPayments).length ? { vehicleDownPayments } : {}),
      ...(Object.keys(quietHours).length ? { quietHours } : {}),
    }
  }

  async function createPreview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setWorking(true); setError(''); setNotice(''); setPreview(null)
    try { setPreview(await appServices.dealerPolicy.preview(dealerId, buildOverrides())) }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'No pudimos preparar la vista previa.') }
    finally { setWorking(false) }
  }

  async function save() {
    if (!preview) return
    setWorking(true); setError(''); setNotice('')
    try {
      await appServices.dealerPolicy.save(dealerId, preview.previewId)
      setNotice('Política guardada. Sofía usará estos rangos en las próximas conversaciones.')
      await load()
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'No pudimos guardar la política.') }
    finally { setWorking(false) }
  }

  function restoreDraft(entry: DealerPolicyHistoryEntry) {
    const ranges = entry.overrides.vehicleDownPayments
    setVehicleRanges({
      sedan: { min: valueOf(ranges?.sedan?.min), target: valueOf(ranges?.sedan?.target) },
      suv: { min: valueOf(ranges?.suv?.min), target: valueOf(ranges?.suv?.target) },
      truck: { min: valueOf(ranges?.truck?.min), target: valueOf(ranges?.truck?.target) },
    })
    const custom = ranges?.other ?? []
    setOthers(custom.length ? custom.map((item, index) => ({ id: index + 1, name: item.name, min: valueOf(item.min), target: valueOf(item.target) })) : [emptyOther(1)])
    setNextOtherId(custom.length + 1)
    const qh = entry.overrides.quietHours
    setQuietToggle(qh?.enabled === undefined ? 'inherit' : qh.enabled ? 'enabled' : 'disabled')
    setQuietStart(qh?.start ?? ''); setQuietEnd(qh?.end ?? '')
    setPreview(null); setNotice(`Versión ${entry.version} cargada. Revísala y genera una vista previa para restaurarla.`); setError('')
  }

  function proposeSharedDefaults() {
    setVehicleRanges({ sedan: blankRange(), suv: blankRange(), truck: blankRange() })
    setOthers([emptyOther(1)]); setNextOtherId(2)
    setQuietToggle('inherit'); setQuietStart(''); setQuietEnd(''); setPreview(null)
    setNotice('Se propone volver a los valores compartidos. Genera la vista previa para confirmar.')
  }

  return <section className="dealer-policy-panel" aria-labelledby="dealer-policy-title">
    <div className="dealer-policy-heading"><div><span className="dealer-policy-kicker">POLÍTICA DE RESPUESTA</span><h3 id="dealer-policy-title">Valores del dealer</h3><p>Define el rango de enganche por tipo de vehículo y qué valores hereda de la política compartida.</p></div><button className="secondary" onClick={() => void load()} disabled={loading || working}>{loading ? 'Consultando…' : 'Actualizar'}</button></div>
    {loading && <p className="admin-config-state" role="status">Cargando política e historial…</p>}
    {error && <p className="admin-config-error" role="alert">{error}</p>}
    {notice && <p className="admin-success" role="status">{notice}</p>}
    {!loading && settings && <>
      <div className="dealer-policy-version"><span>Versión activa</span><strong>{settings.currentVersion ? `Dealer ${settings.currentVersion}` : settings.basePolicyVersion}</strong><span>Base · {settings.basePolicyVersion}</span></div>
      <form className="dealer-policy-form" onSubmit={(event) => void createPreview(event)}>
        <fieldset className="dealer-policy-vehicle-ranges"><legend>Enganche por vehículo</legend><p className="dealer-policy-help">El mínimo es el piso de referencia; el objetivo es la meta que Sofía usa para esa categoría, no un tope. Los campos vacíos heredan valores compartidos si existen; si no, Sofía no afirmará un monto. Montos en USD.</p>
          {VEHICLES.map(({ key, label }) => <VehicleRangeEditor key={key} category={label} values={vehicleRanges[key]} baseline={settings.baseline.vehicleDownPayments[key]} onChange={(field, value) => { setVehicleRanges((current) => ({ ...current, [key]: { ...current[key], [field]: value } })); setPreview(null) }} />)}
          <div className="dealer-policy-other-heading"><strong>Otro</strong><span>Agrega una categoría y asígnale un nombre, como “Camión” o “Carro de lujo”.</span></div>
          {others.map((entry, index) => <div className="dealer-policy-other" key={entry.id}>
            <div className="dealer-policy-other-title"><span>Otra categoría {index + 1}</span>{others.length > 1 && <button className="link-button" type="button" onClick={() => { setOthers((current) => current.filter((item) => item.id !== entry.id)); setPreview(null) }}>Quitar</button>}</div>
            <label className="dealer-policy-category-name">Nombre del vehículo<input aria-label={`Nombre Otro ${index + 1}`} value={entry.name} maxLength={60} required={Boolean(entry.min || entry.target)} onChange={(event) => { setOthers((current) => current.map((item) => item.id === entry.id ? { ...item, name: event.target.value } : item)); setPreview(null) }} placeholder="Ej. Camión" /></label>
            <div className="dealer-policy-fields"><label>Mínimo<input aria-label={`Mínimo Otro ${index + 1}`} type="number" min="0" max="100000" step="1" required={Boolean(entry.name.trim())} value={entry.min} onChange={(event) => { setOthers((current) => current.map((item) => item.id === entry.id ? { ...item, min: event.target.value } : item)); setPreview(null) }} placeholder="Requerido" /></label><label>Objetivo<input aria-label={`Objetivo Otro ${index + 1}`} type="number" min="0" max="100000" step="1" value={entry.target} onChange={(event) => { setOthers((current) => current.map((item) => item.id === entry.id ? { ...item, target: event.target.value } : item)); setPreview(null) }} placeholder="Opcional" /></label></div>
          </div>)}
          <button className="link-button dealer-policy-add-other" type="button" disabled={others.length >= 12} onClick={() => { setOthers((current) => [...current, emptyOther(nextOtherId)]); setNextOtherId((value) => value + 1); setPreview(null) }}>+ Agregar otro tipo de vehículo</button>
        </fieldset>
        <fieldset><legend>Horario silencioso</legend><p className="dealer-policy-help">Fuera de este horario, el motor puede enviar respuestas automáticas.</p><label className="dealer-policy-select-label">Aplicación para este dealer<select value={quietToggle} onChange={(event) => { setQuietToggle(event.target.value as QuietToggle); setPreview(null) }}><option value="inherit">Heredar política · {settings.baseline.quietHours.enabled ? `Activo (${settings.baseline.quietHours.start}–${settings.baseline.quietHours.end})` : 'Inactivo'}</option><option value="enabled">Activar para este dealer</option><option value="disabled">Desactivar para este dealer</option></select></label><div className="dealer-policy-fields"><label>Desde<input type="time" value={quietStart} onChange={(event) => { setQuietStart(event.target.value); setPreview(null) }} /></label><label>Hasta<input type="time" value={quietEnd} onChange={(event) => { setQuietEnd(event.target.value); setPreview(null) }} /></label></div><small className="admin-config-footnote">Horario compartido: {settings.baseline.quietHours.start ?? 'sin inicio'}–{settings.baseline.quietHours.end ?? 'sin fin'}.</small></fieldset>
        <div className="dealer-policy-actions"><button className="secondary" type="submit" disabled={working}>{working ? 'Preparando…' : 'Revisar cambios'}</button>{preview && <button className="primary" type="button" onClick={() => void save()} disabled={working}>{working ? 'Guardando…' : 'Guardar versión'}</button>}</div>
      </form>
      {preview && <div className="dealer-policy-preview" role="region" aria-label="Vista previa de la política"><div className="dealer-policy-preview-heading"><div><span className="dealer-policy-kicker">VISTA PREVIA</span><strong>Así responderá Sofía</strong></div><span>Base · {settings.basePolicyVersion}</span></div><div className="dealer-policy-range-preview">{VEHICLES.map(({ key, label }) => <PolicyValue key={key} label={label} value={rangeLabel(preview.proposed.vehicleDownPayments[key])} inherited={sameRange(preview.proposed.vehicleDownPayments[key], preview.baseline.vehicleDownPayments[key])} />)}{preview.proposed.vehicleDownPayments.other.map((entry) => <PolicyValue key={entry.name} label={entry.name} value={rangeLabel(entry)} inherited={false} />)}<PolicyValue label="Horario silencioso" value={preview.proposed.quietHours.enabled ? `${preview.proposed.quietHours.start}–${preview.proposed.quietHours.end}` : 'Inactivo'} inherited={preview.proposed.quietHours.enabled === preview.baseline.quietHours.enabled && preview.proposed.quietHours.start === preview.baseline.quietHours.start && preview.proposed.quietHours.end === preview.baseline.quietHours.end} /></div><small>La vista previa vence en 10 minutos y se invalida si otra persona guarda cambios.</small></div>}
      <div className="dealer-policy-history"><div className="dealer-policy-history-title"><strong>Historial de versiones</strong><button className="link-button" onClick={proposeSharedDefaults}>Proponer valores compartidos</button></div>{settings.history.length === 0 ? <p>No hay overrides guardados. Este dealer usa la política compartida.</p> : <ol>{settings.history.map((entry) => <li key={entry.version}><div><strong>Versión {entry.version}</strong><span>{formatDate(entry.created_at)} · {entry.created_by_name}</span></div><button className="link-button" onClick={() => restoreDraft(entry)}>Revisar</button></li>)}</ol>}</div>
    </>}
  </section>
}

function VehicleRangeEditor({ category, values, baseline, onChange }: { category: string; values: { min: string; target: string }; baseline: VehiclePaymentRange; onChange: (field: 'min' | 'target', value: string) => void }) {
  return <div className="dealer-policy-vehicle-row"><strong>{category}</strong><div className="dealer-policy-fields"><label>Mínimo<input aria-label={`Mínimo ${category}`} type="number" min="0" max="100000" step="1" value={values.min} onChange={(event) => onChange('min', event.target.value)} placeholder={baseline.min === null ? 'Sin mínimo configurado' : `Heredar · ${money(baseline.min)}`} /></label><label>Objetivo<input aria-label={`Objetivo ${category}`} type="number" min="0" max="100000" step="1" value={values.target} onChange={(event) => onChange('target', event.target.value)} placeholder={baseline.target === null ? 'Sin objetivo configurado' : `Heredar · ${money(baseline.target)}`} /></label></div></div>
}

function PolicyValue({ label, value, inherited }: { label: string; value: string; inherited: boolean }) { return <div><span>{label}</span><strong>{value}</strong><small>{inherited ? 'Compartido' : 'Dealer'}</small></div> }
function isDealerPolicySettings(value: unknown): value is DealerPolicySettings {
  if (!value || typeof value !== 'object') return false
  const settings = value as Partial<DealerPolicySettings>
  return Boolean(settings.baseline?.downPayment && settings.baseline?.vehicleDownPayments?.sedan && settings.baseline?.quietHours && settings.currentOverrides && Array.isArray(settings.history))
}
function blankRange() { return { min: '', target: '' } }
function emptyOther(id: number): OtherDraft { return { id, name: '', min: '', target: '' } }
function valueOf(value: number | null | undefined): string { return value === null || value === undefined ? '' : String(value) }
function money(value: number | null): string { return value === null ? 'Sin límite' : new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(value) }
function rangeLabel(range: VehiclePaymentRange): string { return `${range.min === null ? 'sin mínimo' : money(range.min)} · ${range.target === null ? 'sin objetivo' : `objetivo ${money(range.target)}`}` }
function sameRange(left: VehiclePaymentRange, right: VehiclePaymentRange): boolean { return left.min === right.min && left.target === right.target }
function formatDate(value: string): string { const date = new Date(value); return Number.isNaN(date.getTime()) ? 'Fecha no disponible' : new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'short' }).format(date) }
