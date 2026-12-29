import {
  workflowIfCombinator,
  workflowIfConditions,
  workflowIfConfig,
  type ConditionField,
  type ConditionIfConfig,
  type ConditionIfClause,
  type ConditionOperator,
} from '../../../domain/automation/workflow'
import { FIELD_OPTIONS, OPERATOR_OPTIONS } from './automation-workflow-editor.helpers'

type Props = { config: ConditionIfConfig; onChange: (config: ConditionIfConfig) => void }

export default function ConditionIfConfigEditor({ config, onChange }: Props) {
  const conditions = workflowIfConditions(config)
  const combinator = workflowIfCombinator(config)

  function updateCondition(index: number, update: Partial<ConditionIfClause>) {
    const nextConditions = conditions.map((condition, conditionIndex) =>
      conditionIndex === index ? { ...condition, ...update } : condition,
    )
    onChange(workflowIfConfig(nextConditions, combinator))
  }

  function updateOperator(index: number, operator: ConditionOperator) {
    updateCondition(index, {
      operator,
      ...(['is_empty', 'is_not_empty'].includes(operator) ? { value: undefined } : {}),
    })
  }

  function removeCondition(index: number) {
    onChange(
      workflowIfConfig(
        conditions.filter((_, conditionIndex) => conditionIndex !== index),
        combinator,
      ),
    )
  }

  function addCondition() {
    if (conditions.length >= 10) return
    onChange(
      workflowIfConfig(
        [...conditions, { field: 'contact.source', operator: 'equals', value: '' }],
        combinator,
      ),
    )
  }

  return (
    <>
      {conditions.map((condition, index) => (
        <div className="automation-if-condition" key={`if-condition-${index}`}>
          <div className="automation-if-condition-fields">
            <label className="automation-field">
              Condición {index + 1}
              <select
                aria-label={`Campo de la condición ${index + 1}`}
                value={condition.field}
                onChange={(event) =>
                  updateCondition(index, { field: event.target.value as ConditionField })
                }
              >
                {FIELD_OPTIONS.map((item) => (
                  <option value={item.value} key={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="automation-field">
              Operador
              <select
                aria-label={`Operador de la condición ${index + 1}`}
                value={condition.operator}
                onChange={(event) => updateOperator(index, event.target.value as ConditionOperator)}
              >
                {OPERATOR_OPTIONS.map((item) => (
                  <option value={item.value} key={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            {!['is_empty', 'is_not_empty'].includes(condition.operator) && (
              <label className="automation-field">
                Valor
                <input
                  aria-label={`Valor de la condición ${index + 1}`}
                  value={condition.value ?? ''}
                  maxLength={200}
                  onChange={(event) => updateCondition(index, { value: event.target.value })}
                />
              </label>
            )}
          </div>
          <button
            className="secondary automation-switch-remove"
            disabled={conditions.length <= 1}
            aria-label={`Eliminar condición ${index + 1}`}
            onClick={() => removeCondition(index)}
          >
            Quitar
          </button>
        </div>
      ))}
      {conditions.length > 1 && (
        <label className="automation-field">
          Combinar condiciones
          <select
            aria-label="Combinar condiciones"
            value={combinator}
            onChange={(event) =>
              onChange(workflowIfConfig(conditions, event.target.value as 'and' | 'or'))
            }
          >
            <option value="and">Y · deben cumplirse todas</option>
            <option value="or">O · debe cumplirse alguna</option>
          </select>
        </label>
      )}
      <button
        className="secondary automation-switch-add"
        disabled={conditions.length >= 10}
        onClick={addCondition}
      >
        + Añadir condición
      </button>
      <small>
        Se evalúan de arriba hacia abajo con el operador elegido. Máximo 10 condiciones.
      </small>
    </>
  )
}
