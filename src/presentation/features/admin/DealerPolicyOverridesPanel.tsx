import { useUnsavedWorkspaceChanges, useWorkspaceNavigation } from '../../app/WorkspaceNavigation'
import { useEffect, useState, type FormEvent } from 'react'
import { appServices } from '../../../core/container'
import { formatCurrencyAmount } from '../../formatting/currency'
import type {
  DealerPolicyHistoryEntry,
  DealerPolicyOverrides,
  DealerPolicyPreview,
  DealerPolicySettings,
  VehiclePaymentRange,
} from '../../../domain/dealer/dealer-policy'
import type { Language } from '../../i18n/strings'
import Icon from '../../components/Icon'

type QuietToggle = 'inherit' | 'enabled' | 'disabled'
type OtherDraft = { id: number; name: string; min: string; target: string }
type VehicleKey = 'sedan' | 'suv' | 'truck'
const VEHICLES: Array<{ key: VehicleKey; label: string; labelEn: string }> = [
  { key: 'sedan', label: 'Sedán', labelEn: 'Sedan' },
  { key: 'suv', label: 'SUV', labelEn: 'SUV' },
  { key: 'truck', label: 'Troca', labelEn: 'Truck' },
]

export function DealerPolicyOverridesPanel({
  dealerId,
  access = 'admin',
  language = 'es',
}: {
  dealerId: string
  access?: 'admin' | 'dealer'
  language?: Language
}) {
  const { request: requestNavigation } = useWorkspaceNavigation()
  const [hasEdits, setHasEdits] = useState(false)
  const [settings, setSettings] = useState<DealerPolicySettings | null>(null)
  const [vehicleRanges, setVehicleRanges] = useState<
    Record<VehicleKey, { min: string; target: string }>
  >({ sedan: blankRange(), suv: blankRange(), truck: blankRange() })
  const [others, setOthers] = useState<OtherDraft[]>([emptyOther(1)])
  const [nextOtherId, setNextOtherId] = useState(2)
  const [quietToggle, setQuietToggle] = useState<QuietToggle>('inherit')
  const [quietStart, setQuietStart] = useState('')
  const [quietEnd, setQuietEnd] = useState('')
  const [responseSlaMinutes, setResponseSlaMinutes] = useState('')
  const [bdcAbandonedAfterMinutes, setBdcAbandonedAfterMinutes] = useState('')
  const [bdcEscalateAfterMinutes, setBdcEscalateAfterMinutes] = useState('')
  const [commercialReview, setCommercialReview] = useState<QuietToggle>('inherit')
  const [preview, setPreview] = useState<DealerPolicyPreview | null>(null)
  const [loading, setLoading] = useState(true)
  const [working, setWorking] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function load() {
    setLoading(true)
    setError('')
    setPreview(null)
    setHasEdits(false)
    try {
      const response = await appServices.dealerPolicy.get(dealerId, access)
      if (!isDealerPolicySettings(response))
        throw new Error('La respuesta de políticas no es válida.')
      setSettings(response)
      const ranges = response.currentOverrides.vehicleDownPayments
      setVehicleRanges({
        sedan: { min: valueOf(ranges?.sedan?.min), target: valueOf(ranges?.sedan?.target) },
        suv: { min: valueOf(ranges?.suv?.min), target: valueOf(ranges?.suv?.target) },
        truck: { min: valueOf(ranges?.truck?.min), target: valueOf(ranges?.truck?.target) },
      })
      const custom = ranges?.other ?? []
      setOthers(
        custom.length
          ? custom.map((entry, index) => ({
              id: index + 1,
              name: entry.name,
              min: valueOf(entry.min),
              target: valueOf(entry.target),
            }))
          : [emptyOther(1)],
      )
      setNextOtherId(custom.length + 1)
      setQuietToggle(
        response.currentOverrides.quietHours?.enabled === undefined
          ? 'inherit'
          : response.currentOverrides.quietHours.enabled
            ? 'enabled'
            : 'disabled',
      )
      setQuietStart(response.currentOverrides.quietHours?.start ?? '')
      setQuietEnd(response.currentOverrides.quietHours?.end ?? '')
      setResponseSlaMinutes(valueOf(response.currentOverrides.responseSlaMinutes))
      setBdcAbandonedAfterMinutes(valueOf(response.currentOverrides.bdcAbandonedAfterMinutes))
      setBdcEscalateAfterMinutes(valueOf(response.currentOverrides.bdcEscalateAfterMinutes))
      setCommercialReview(
        response.currentOverrides.commercialQualification?.requireBdcReview === undefined
          ? 'inherit'
          : response.currentOverrides.commercialQualification.requireBdcReview
            ? 'enabled'
            : 'disabled',
      )
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'No pudimos cargar las políticas del dealer.',
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [dealerId, access])

  function buildOverrides(): DealerPolicyOverrides {
    const vehicleDownPayments: NonNullable<DealerPolicyOverrides['vehicleDownPayments']> = {}
    for (const { key } of VEHICLES) {
      const draft = vehicleRanges[key]
      const range: { min?: number; target?: number } = {}
      if (draft.min.trim()) range.min = Number(draft.min)
      if (draft.target.trim()) range.target = Number(draft.target)
      if (Object.keys(range).length) vehicleDownPayments[key] = range
    }
    const custom = others
      .filter((entry) => entry.name.trim())
      .map((entry) => ({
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
      ...(responseSlaMinutes.trim() ? { responseSlaMinutes: Number(responseSlaMinutes) } : {}),
      ...(bdcAbandonedAfterMinutes.trim()
        ? { bdcAbandonedAfterMinutes: Number(bdcAbandonedAfterMinutes) }
        : {}),
      ...(bdcEscalateAfterMinutes.trim()
        ? { bdcEscalateAfterMinutes: Number(bdcEscalateAfterMinutes) }
        : {}),
      ...(commercialReview === 'inherit'
        ? {}
        : { commercialQualification: { requireBdcReview: commercialReview === 'enabled' } }),
    }
  }

  useUnsavedWorkspaceChanges({
    dirty: hasEdits,
    busy: working,
    label: language === 'en' ? 'dealer policies' : 'Políticas del dealer',
    discard: () => setHasEdits(false),
  })

  async function createPreview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setWorking(true)
    setError('')
    setNotice('')
    setPreview(null)
    try {
      setPreview(await appServices.dealerPolicy.preview(dealerId, buildOverrides(), access))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No pudimos preparar la vista previa.')
    } finally {
      setWorking(false)
    }
  }

  async function save() {
    if (!preview) return
    setWorking(true)
    setError('')
    setNotice('')
    try {
      await appServices.dealerPolicy.save(dealerId, preview.previewId, access)
      setNotice(language === 'en' ? 'Dealer policy saved.' : 'Política del dealer guardada.')
      await load()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No pudimos guardar la política.')
    } finally {
      setWorking(false)
    }
  }

  function restoreDraft(entry: DealerPolicyHistoryEntry) {
    setHasEdits(true)
    const ranges = entry.overrides.vehicleDownPayments
    setVehicleRanges({
      sedan: { min: valueOf(ranges?.sedan?.min), target: valueOf(ranges?.sedan?.target) },
      suv: { min: valueOf(ranges?.suv?.min), target: valueOf(ranges?.suv?.target) },
      truck: { min: valueOf(ranges?.truck?.min), target: valueOf(ranges?.truck?.target) },
    })
    const custom = ranges?.other ?? []
    setOthers(
      custom.length
        ? custom.map((item, index) => ({
            id: index + 1,
            name: item.name,
            min: valueOf(item.min),
            target: valueOf(item.target),
          }))
        : [emptyOther(1)],
    )
    setNextOtherId(custom.length + 1)
    const qh = entry.overrides.quietHours
    setQuietToggle(qh?.enabled === undefined ? 'inherit' : qh.enabled ? 'enabled' : 'disabled')
    setQuietStart(qh?.start ?? '')
    setQuietEnd(qh?.end ?? '')
    setResponseSlaMinutes(valueOf(entry.overrides.responseSlaMinutes))
    setBdcAbandonedAfterMinutes(valueOf(entry.overrides.bdcAbandonedAfterMinutes))
    setBdcEscalateAfterMinutes(valueOf(entry.overrides.bdcEscalateAfterMinutes))
    setCommercialReview(
      entry.overrides.commercialQualification?.requireBdcReview === undefined
        ? 'inherit'
        : entry.overrides.commercialQualification.requireBdcReview
          ? 'enabled'
          : 'disabled',
    )
    setPreview(null)
    setNotice(
      language === 'en'
        ? `Version ${entry.version} loaded. Review it and create a preview to restore it.`
        : `Versión ${entry.version} cargada. Revísala y genera una vista previa para restaurarla.`,
    )
    setError('')
  }

  function proposeSharedDefaults() {
    setHasEdits(true)
    setVehicleRanges({ sedan: blankRange(), suv: blankRange(), truck: blankRange() })
    setOthers([emptyOther(1)])
    setNextOtherId(2)
    setQuietToggle('inherit')
    setQuietStart('')
    setQuietEnd('')
    setPreview(null)
    setResponseSlaMinutes('')
    setBdcAbandonedAfterMinutes('')
    setBdcEscalateAfterMinutes('')
    setCommercialReview('inherit')
    setNotice(
      language === 'en'
        ? 'Shared values are proposed. Create a preview to confirm.'
        : 'Se propone volver a los valores compartidos. Genera la vista previa para confirmar.',
    )
  }

  return (
    <section className="dealer-policy-panel" aria-labelledby="dealer-policy-title">
      <div className="dealer-policy-heading">
        <div>
          <span className="dealer-policy-kicker">
            {language === 'en' ? 'DEALER POLICY' : 'POLÍTICA DE RESPUESTA'}
          </span>
          <h3 id="dealer-policy-title">
            {language === 'en' ? 'Dealer values' : 'Valores del dealer'}
          </h3>
          <p>
            {language === 'en'
              ? 'Set down payment ranges by vehicle type and choose which values inherit from the shared policy.'
              : 'Define el rango de enganche por tipo de vehículo y qué valores hereda de la política compartida.'}
          </p>
        </div>
        <button
          className="secondary"
          onClick={() => requestNavigation(() => void load())}
          disabled={loading || working}
        >
          {loading
            ? language === 'en'
              ? 'Loading…'
              : 'Consultando…'
            : language === 'en'
              ? 'Refresh'
              : 'Actualizar'}
        </button>
      </div>
      {loading && (
        <p className="admin-config-state" role="status">
          {language === 'en' ? 'Loading policy and history…' : 'Cargando política e historial…'}
        </p>
      )}
      {error && (
        <p className="admin-config-error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="admin-success" role="status">
          {notice}
        </p>
      )}
      {!loading && settings && (
        <>
          <div className="dealer-policy-version">
            <span>{language === 'en' ? 'Active version' : 'Versión activa'}</span>
            <strong>
              {settings.currentVersion
                ? `Dealer ${settings.currentVersion}`
                : settings.basePolicyVersion}
            </strong>
            <span>
              {language === 'en' ? 'Base' : 'Base'} · {settings.basePolicyVersion}
            </span>
          </div>
          {access === 'dealer' && settings.canEdit !== true && (
            <div className="dealer-policy-preview" role="note">
              <strong>{language === 'en' ? 'Read-only policy' : 'Política de solo lectura'}</strong>
              <p>
                {language === 'en'
                  ? 'Only a dealer manager or the platform administrator can publish changes.'
                  : 'Solo el usuario gestor del dealer o el administrador global pueden publicar cambios.'}
              </p>
              <div className="dealer-policy-range-preview">
                {VEHICLES.map(({ key, label, labelEn }) => (
                  <PolicyValue
                    key={key}
                    label={language === 'en' ? labelEn : label}
                    value={rangeLabel(settings.effective.vehicleDownPayments[key], language)}
                    inherited={false}
                    language={language}
                  />
                ))}
                <PolicyValue
                  label={language === 'en' ? 'Quiet hours' : 'Horario silencioso'}
                  value={
                    settings.effective.quietHours.enabled
                      ? `${settings.effective.quietHours.start}–${settings.effective.quietHours.end}`
                      : language === 'en'
                        ? 'Inactive'
                        : 'Inactivo'
                  }
                  inherited={false}
                  language={language}
                />
                <PolicyValue
                  label={language === 'en' ? 'Response deadline' : 'Vencimiento de respuesta'}
                  value={
                    settings.effective.responseSlaMinutes
                      ? `${settings.effective.responseSlaMinutes} min`
                      : language === 'en'
                        ? 'Not configured'
                        : 'Sin configurar'
                  }
                  inherited={false}
                  language={language}
                />
                <PolicyValue
                  label={language === 'en' ? 'Abandonment review' : 'Revisión por abandono'}
                  value={
                    settings.effective.bdcAbandonedAfterMinutes
                      ? `${settings.effective.bdcAbandonedAfterMinutes} min`
                      : language === 'en'
                        ? 'Not configured'
                        : 'Sin configurar'
                  }
                  inherited={false}
                  language={language}
                />
                <PolicyValue
                  label={language === 'en' ? 'Escalation review' : 'Revisión de escalación'}
                  value={
                    settings.effective.bdcEscalateAfterMinutes
                      ? `${settings.effective.bdcEscalateAfterMinutes} min`
                      : language === 'en'
                        ? 'Not configured'
                        : 'Sin configurar'
                  }
                  inherited={false}
                  language={language}
                />
              </div>
            </div>
          )}
          {(access === 'admin' || settings.canEdit === true) && (
            <form
              className="dealer-policy-form"
              onChangeCapture={() => setHasEdits(true)}
              onSubmit={(event) => void createPreview(event)}
            >
              <section
                className="dealer-policy-vehicle-ranges"
                aria-labelledby="dealer-policy-vehicle-title"
              >
                <h4 id="dealer-policy-vehicle-title">
                  {language === 'en' ? 'Down payment by vehicle' : 'Enganche por vehículo'}
                </h4>
                <p className="dealer-policy-help">
                  {language === 'en'
                    ? 'The minimum is a reference floor; the target is SofIA’s goal for that category, not a cap. Empty fields inherit shared values when available; otherwise SofIA will not state an amount. Amounts in USD.'
                    : 'El mínimo es el piso de referencia; el objetivo es la meta que SofIA usa para esa categoría, no un tope. Los campos vacíos heredan valores compartidos si existen; si no, SofIA no afirmará un monto. Montos en USD.'}
                </p>
                {VEHICLES.map(({ key, label, labelEn }) => (
                  <VehicleRangeEditor
                    key={key}
                    category={language === 'en' ? labelEn : label}
                    values={vehicleRanges[key]}
                    baseline={settings.baseline.vehicleDownPayments[key]}
                    language={language}
                    onChange={(field, value) => {
                      setVehicleRanges((current) => ({
                        ...current,
                        [key]: { ...current[key], [field]: value },
                      }))
                      setPreview(null)
                    }}
                  />
                ))}
                <div className="dealer-policy-other-heading">
                  <strong>{language === 'en' ? 'Other' : 'Otro'}</strong>
                  <span>
                    {language === 'en'
                      ? 'Add a category and name it, such as “Truck” or “Luxury car”.'
                      : 'Agrega una categoría y asígnale un nombre, como “Camión” o “Carro de lujo”.'}
                  </span>
                </div>
                {others.map((entry, index) => (
                  <div className="dealer-policy-other" key={entry.id}>
                    <div className="dealer-policy-other-title">
                      <span>
                        {language === 'en'
                          ? `Other category ${index + 1}`
                          : `Otra categoría ${index + 1}`}
                      </span>
                      {others.length > 1 && (
                        <button
                          className="link-button"
                          type="button"
                          onClick={() => {
                            setOthers((current) => current.filter((item) => item.id !== entry.id))
                            setPreview(null)
                          }}
                        >
                          {language === 'en' ? 'Remove' : 'Quitar'}
                        </button>
                      )}
                    </div>
                    <label className="dealer-policy-category-name">
                      {language === 'en' ? 'Vehicle name' : 'Nombre del vehículo'}
                      <input
                        aria-label={`${language === 'en' ? 'Name Other' : 'Nombre Otro'} ${index + 1}`}
                        value={entry.name}
                        maxLength={60}
                        required={Boolean(entry.min || entry.target)}
                        onChange={(event) => {
                          setOthers((current) =>
                            current.map((item) =>
                              item.id === entry.id ? { ...item, name: event.target.value } : item,
                            ),
                          )
                          setPreview(null)
                        }}
                        placeholder={language === 'en' ? 'e.g. Truck' : 'Ej. Camión'}
                      />
                    </label>
                    <div className="dealer-policy-fields">
                      <label>
                        {language === 'en' ? 'Minimum' : 'Mínimo'}
                        <input
                          aria-label={`${language === 'en' ? 'Minimum Other' : 'Mínimo Otro'} ${index + 1}`}
                          type="number"
                          min="0"
                          max="100000"
                          step="1"
                          required={Boolean(entry.name.trim())}
                          value={entry.min}
                          onChange={(event) => {
                            setOthers((current) =>
                              current.map((item) =>
                                item.id === entry.id ? { ...item, min: event.target.value } : item,
                              ),
                            )
                            setPreview(null)
                          }}
                          placeholder={language === 'en' ? 'Required' : 'Requerido'}
                        />
                      </label>
                      <label>
                        {language === 'en' ? 'Target' : 'Objetivo'}
                        <input
                          aria-label={`${language === 'en' ? 'Target Other' : 'Objetivo Otro'} ${index + 1}`}
                          type="number"
                          min="0"
                          max="100000"
                          step="1"
                          value={entry.target}
                          onChange={(event) => {
                            setOthers((current) =>
                              current.map((item) =>
                                item.id === entry.id
                                  ? { ...item, target: event.target.value }
                                  : item,
                              ),
                            )
                            setPreview(null)
                          }}
                          placeholder={language === 'en' ? 'Optional' : 'Opcional'}
                        />
                      </label>
                    </div>
                  </div>
                ))}
                <button
                  className="secondary dealer-policy-add-other"
                  type="button"
                  disabled={others.length >= 12}
                  onClick={() => {
                    setOthers((current) => [...current, emptyOther(nextOtherId)])
                    setNextOtherId((value) => value + 1)
                    setPreview(null)
                  }}
                >
                  <Icon name="plus" size={15} />
                  {language === 'en' ? 'Add another vehicle type' : 'Agregar otro tipo de vehículo'}
                </button>
              </section>
              <fieldset>
                <legend>{language === 'en' ? 'Quiet hours' : 'Horario silencioso'}</legend>
                <p className="dealer-policy-help">
                  {language === 'en'
                    ? 'Outside these hours, the engine may send automatic replies.'
                    : 'Fuera de este horario, el motor puede enviar respuestas automáticas.'}
                </p>
                <label className="dealer-policy-select-label">
                  {language === 'en' ? 'Apply to this dealer' : 'Aplicación para este dealer'}
                  <select
                    value={quietToggle}
                    onChange={(event) => {
                      setQuietToggle(event.target.value as QuietToggle)
                      setPreview(null)
                    }}
                  >
                    <option value="inherit">
                      {language === 'en' ? 'Inherit policy' : 'Heredar política'} ·{' '}
                      {settings.baseline.quietHours.enabled
                        ? `(${language === 'en' ? 'Active' : 'Activo'} ${settings.baseline.quietHours.start}–${settings.baseline.quietHours.end})`
                        : language === 'en'
                          ? 'Inactive'
                          : 'Inactivo'}
                    </option>
                    <option value="enabled">
                      {language === 'en' ? 'Enable for this dealer' : 'Activar para este dealer'}
                    </option>
                    <option value="disabled">
                      {language === 'en'
                        ? 'Disable for this dealer'
                        : 'Desactivar para este dealer'}
                    </option>
                  </select>
                </label>
                <div className="dealer-policy-fields">
                  <label>
                    {language === 'en' ? 'From' : 'Desde'}
                    <input
                      type="time"
                      value={quietStart}
                      onChange={(event) => {
                        setQuietStart(event.target.value)
                        setPreview(null)
                      }}
                    />
                  </label>
                  <label>
                    {language === 'en' ? 'Until' : 'Hasta'}
                    <input
                      type="time"
                      value={quietEnd}
                      onChange={(event) => {
                        setQuietEnd(event.target.value)
                        setPreview(null)
                      }}
                    />
                  </label>
                </div>
                <small className="admin-config-footnote">
                  {language === 'en' ? 'Shared hours: ' : 'Horario compartido: '}
                  {settings.baseline.quietHours.start ??
                    (language === 'en' ? 'no start' : 'sin inicio')}
                  –{settings.baseline.quietHours.end ?? (language === 'en' ? 'no end' : 'sin fin')}.
                </small>
              </fieldset>
              <fieldset>
                <legend>
                  {language === 'en' ? 'Response deadline' : 'Vencimiento de respuesta'}
                </legend>
                <p className="dealer-policy-help">
                  {language === 'en'
                    ? 'Minutes from the first unanswered customer message until a human response is due. Later messages do not restart the timer. Leave blank to show waiting time without a deadline.'
                    : 'Minutos desde el primer mensaje del cliente sin respuesta humana hasta el vencimiento. Los mensajes posteriores no reinician el reloj. Deja vacío para mostrar la espera sin vencimiento.'}
                </p>
                <label className="dealer-policy-sla-label">
                  {language === 'en' ? 'Minutes to respond' : 'Minutos para responder'}
                  <input
                    aria-label={
                      language === 'en'
                        ? 'Response deadline in minutes'
                        : 'Vencimiento de respuesta en minutos'
                    }
                    type="number"
                    min="1"
                    max="1440"
                    step="1"
                    value={responseSlaMinutes}
                    onChange={(event) => {
                      setResponseSlaMinutes(event.target.value)
                      setPreview(null)
                    }}
                    placeholder={
                      language === 'en' ? 'No deadline configured' : 'Sin vencimiento configurado'
                    }
                  />
                </label>
              </fieldset>
              <fieldset>
                <legend>
                  {language === 'en' ? 'BDC queue thresholds' : 'Umbrales de la cola BDC'}
                </legend>
                <p className="dealer-policy-help">
                  {language === 'en'
                    ? 'Optional minutes from the first unanswered message. These values only change queue priority and suggested manual action; they never send messages or escalate cases automatically.'
                    : 'Minutos opcionales desde el primer mensaje sin respuesta. Solo cambian la prioridad y la acción manual sugerida; no envían mensajes ni escalan casos automáticamente.'}
                </p>
                <div className="dealer-policy-fields">
                  <label>
                    {language === 'en' ? 'Abandonment review' : 'Revisión por abandono'}
                    <input
                      aria-label={
                        language === 'en'
                          ? 'Abandonment threshold in minutes'
                          : 'Umbral de abandono en minutos'
                      }
                      type="number"
                      min="1"
                      max="10080"
                      step="1"
                      value={bdcAbandonedAfterMinutes}
                      onChange={(event) => {
                        setBdcAbandonedAfterMinutes(event.target.value)
                        setPreview(null)
                      }}
                      placeholder={language === 'en' ? 'Not configured' : 'Sin configurar'}
                    />
                  </label>
                  <label>
                    {language === 'en'
                      ? 'Manager escalation review'
                      : 'Revisión de escalación con gestor'}
                    <input
                      aria-label={
                        language === 'en'
                          ? 'Escalation threshold in minutes'
                          : 'Umbral de escalación en minutos'
                      }
                      type="number"
                      min="1"
                      max="10080"
                      step="1"
                      value={bdcEscalateAfterMinutes}
                      onChange={(event) => {
                        setBdcEscalateAfterMinutes(event.target.value)
                        setPreview(null)
                      }}
                      placeholder={language === 'en' ? 'Not configured' : 'Sin configurar'}
                    />
                  </label>
                </div>
              </fieldset>
              <fieldset>
                <legend>
                  {language === 'en' ? 'Commercial qualification' : 'Calificación comercial'}
                </legend>
                <p className="dealer-policy-help">
                  {language === 'en'
                    ? 'Choose whether a human BDC review is required before a contact can be ready to advance.'
                    : 'Define si BDC debe revisar el caso antes de marcarlo listo para avanzar.'}
                </p>
                <label className="dealer-policy-select-label">
                  {language === 'en' ? 'BDC review' : 'Revisión BDC'}
                  <select
                    aria-label={
                      language === 'en' ? 'BDC review requirement' : 'Requisito de revisión BDC'
                    }
                    value={commercialReview}
                    onChange={(event) => {
                      setCommercialReview(event.target.value as QuietToggle)
                      setPreview(null)
                    }}
                  >
                    <option value="inherit">
                      {language === 'en' ? 'Inherit shared policy' : 'Heredar política compartida'}
                    </option>
                    <option value="enabled">
                      {language === 'en' ? 'Required' : 'Obligatoria'}
                    </option>
                    <option value="disabled">{language === 'en' ? 'Optional' : 'Opcional'}</option>
                  </select>
                </label>
              </fieldset>
              <div className="dealer-policy-actions">
                <button className="secondary" type="submit" disabled={working}>
                  {working
                    ? language === 'en'
                      ? 'Preparing…'
                      : 'Preparando…'
                    : language === 'en'
                      ? 'Review changes'
                      : 'Revisar cambios'}
                </button>
                {preview && (
                  <button
                    className="primary"
                    type="button"
                    onClick={() => void save()}
                    disabled={working}
                  >
                    {working
                      ? language === 'en'
                        ? 'Saving…'
                        : 'Guardando…'
                      : language === 'en'
                        ? 'Save version'
                        : 'Guardar versión'}
                  </button>
                )}
              </div>
            </form>
          )}
          {preview && (
            <div
              className="dealer-policy-preview"
              role="region"
              aria-label={language === 'en' ? 'Policy preview' : 'Vista previa de la política'}
            >
              <div className="dealer-policy-preview-heading">
                <div>
                  <span className="dealer-policy-kicker">
                    {language === 'en' ? 'PREVIEW' : 'VISTA PREVIA'}
                  </span>
                  <strong>
                    {language === 'en'
                      ? 'Dealer policy preview'
                      : 'Vista previa de reglas del dealer'}
                  </strong>
                </div>
                <span>Base · {settings.basePolicyVersion}</span>
              </div>
              <div className="dealer-policy-range-preview">
                {VEHICLES.map(({ key, label }) => (
                  <PolicyValue
                    key={key}
                    label={label}
                    value={rangeLabel(preview.proposed.vehicleDownPayments[key], language)}
                    inherited={sameRange(
                      preview.proposed.vehicleDownPayments[key],
                      preview.baseline.vehicleDownPayments[key],
                    )}
                    language={language}
                  />
                ))}
                {preview.proposed.vehicleDownPayments.other.map((entry) => (
                  <PolicyValue
                    key={entry.name}
                    label={entry.name}
                    value={rangeLabel(entry, language)}
                    inherited={false}
                    language={language}
                  />
                ))}
                <PolicyValue
                  label={language === 'en' ? 'Quiet hours' : 'Horario silencioso'}
                  value={
                    preview.proposed.quietHours.enabled
                      ? `${preview.proposed.quietHours.start}–${preview.proposed.quietHours.end}`
                      : language === 'en'
                        ? 'Inactive'
                        : 'Inactivo'
                  }
                  inherited={
                    preview.proposed.quietHours.enabled === preview.baseline.quietHours.enabled &&
                    preview.proposed.quietHours.start === preview.baseline.quietHours.start &&
                    preview.proposed.quietHours.end === preview.baseline.quietHours.end
                  }
                  language={language}
                />
                <PolicyValue
                  label={language === 'en' ? 'Response deadline' : 'Vencimiento de respuesta'}
                  value={
                    preview.proposed.responseSlaMinutes
                      ? `${preview.proposed.responseSlaMinutes} min`
                      : language === 'en'
                        ? 'Not configured'
                        : 'Sin configurar'
                  }
                  inherited={!preview.overrides.responseSlaMinutes}
                  language={language}
                />
                <PolicyValue
                  label={language === 'en' ? 'Abandonment review' : 'Revisión por abandono'}
                  value={
                    preview.proposed.bdcAbandonedAfterMinutes
                      ? `${preview.proposed.bdcAbandonedAfterMinutes} min`
                      : language === 'en'
                        ? 'Not configured'
                        : 'Sin configurar'
                  }
                  inherited={!preview.overrides.bdcAbandonedAfterMinutes}
                  language={language}
                />
                <PolicyValue
                  label={language === 'en' ? 'Escalation review' : 'Revisión de escalación'}
                  value={
                    preview.proposed.bdcEscalateAfterMinutes
                      ? `${preview.proposed.bdcEscalateAfterMinutes} min`
                      : language === 'en'
                        ? 'Not configured'
                        : 'Sin configurar'
                  }
                  inherited={!preview.overrides.bdcEscalateAfterMinutes}
                  language={language}
                />
              </div>
              <small>
                {language === 'en'
                  ? 'The preview expires in 10 minutes and becomes invalid if someone else saves changes.'
                  : 'La vista previa vence en 10 minutos y se invalida si otra persona guarda cambios.'}
              </small>
            </div>
          )}
          <div className="dealer-policy-history">
            <div className="dealer-policy-history-title">
              <strong>{language === 'en' ? 'Version history' : 'Historial de versiones'}</strong>
              {(access === 'admin' || settings.canEdit === true) && (
                <button className="link-button" onClick={proposeSharedDefaults}>
                  {language === 'en' ? 'Propose shared values' : 'Proponer valores compartidos'}
                </button>
              )}
            </div>
            {settings.history.length === 0 ? (
              <p>
                {language === 'en'
                  ? 'No saved overrides. This dealer uses the shared policy.'
                  : 'No hay overrides guardados. Este dealer usa la política compartida.'}
              </p>
            ) : (
              <ol>
                {settings.history.map((entry) => (
                  <li key={entry.version}>
                    <div>
                      <strong>
                        {language === 'en'
                          ? `Version ${entry.version}`
                          : `Versión ${entry.version}`}
                      </strong>
                      <span>
                        {formatDate(entry.created_at, language)} · {entry.created_by_name}
                      </span>
                    </div>
                    {(access === 'admin' || settings.canEdit === true) && (
                      <button className="link-button" onClick={() => restoreDraft(entry)}>
                        {language === 'en' ? 'Review' : 'Revisar'}
                      </button>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </div>
        </>
      )}
    </section>
  )
}

function VehicleRangeEditor({
  category,
  values,
  baseline,
  language,
  onChange,
}: {
  category: string
  values: { min: string; target: string }
  baseline: VehiclePaymentRange
  language: Language
  onChange: (field: 'min' | 'target', value: string) => void
}) {
  return (
    <div className="dealer-policy-vehicle-row">
      <strong>{category}</strong>
      <div className="dealer-policy-fields">
        <label>
          {language === 'en' ? 'Minimum' : 'Mínimo'}
          <input
            aria-label={`${language === 'en' ? 'Minimum' : 'Mínimo'} ${category}`}
            type="number"
            min="0"
            max="100000"
            step="1"
            value={values.min}
            onChange={(event) => onChange('min', event.target.value)}
            placeholder={
              baseline.min === null
                ? language === 'en'
                  ? 'No minimum configured'
                  : 'Sin mínimo configurado'
                : `${language === 'en' ? 'Inherit' : 'Heredar'} · ${money(baseline.min, language)}`
            }
          />
        </label>
        <label>
          {language === 'en' ? 'Target' : 'Objetivo'}
          <input
            aria-label={`${language === 'en' ? 'Target' : 'Objetivo'} ${category}`}
            type="number"
            min="0"
            max="100000"
            step="1"
            value={values.target}
            onChange={(event) => onChange('target', event.target.value)}
            placeholder={
              baseline.target === null
                ? language === 'en'
                  ? 'No target configured'
                  : 'Sin objetivo configurado'
                : `${language === 'en' ? 'Inherit' : 'Heredar'} · ${money(baseline.target, language)}`
            }
          />
        </label>
      </div>
    </div>
  )
}

function PolicyValue({
  label,
  value,
  inherited,
  language,
}: {
  label: string
  value: string
  inherited: boolean
  language: Language
}) {
  return (
    <div>
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{inherited ? (language === 'en' ? 'Shared' : 'Compartido') : 'Dealer'}</small>
    </div>
  )
}

function isDealerPolicySettings(value: unknown): value is DealerPolicySettings {
  if (!value || typeof value !== 'object') return false
  const settings = value as Partial<DealerPolicySettings>
  return Boolean(
    settings.baseline?.downPayment &&
    settings.baseline?.vehicleDownPayments?.sedan &&
    settings.baseline?.quietHours &&
    settings.currentOverrides &&
    Array.isArray(settings.history),
  )
}

function blankRange() {
  return { min: '', target: '' }
}

function emptyOther(id: number): OtherDraft {
  return { id, name: '', min: '', target: '' }
}

function valueOf(value: number | null | undefined): string {
  return value === null || value === undefined ? '' : String(value)
}

function money(value: number | null, language: Language = 'es'): string {
  return value === null
    ? language === 'en'
      ? 'No limit'
      : 'Sin límite'
    : formatCurrencyAmount(value, {
        currency: 'USD',
        locale: language === 'en' ? 'en-US' : 'es-CO',
      })
}

function rangeLabel(range: VehiclePaymentRange, language: Language = 'es'): string {
  return `${range.min === null ? (language === 'en' ? 'no minimum' : 'sin mínimo') : money(range.min, language)} · ${range.target === null ? (language === 'en' ? 'no target' : 'sin objetivo') : `${language === 'en' ? 'target' : 'objetivo'} ${money(range.target, language)}`}`
}

function sameRange(left: VehiclePaymentRange, right: VehiclePaymentRange): boolean {
  return left.min === right.min && left.target === right.target
}

function formatDate(value: string, language: Language = 'es'): string {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? language === 'en'
      ? 'Date unavailable'
      : 'Fecha no disponible'
    : new Intl.DateTimeFormat(language === 'en' ? 'en-US' : 'es-CO', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(date)
}
