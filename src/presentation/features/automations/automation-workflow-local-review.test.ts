import { describe, expect, it } from 'vitest'
import type { WorkflowDefinition } from '../../../domain/automation/workflow'
import {
  DEFAULT_WORKFLOW_SIMULATION_INPUT,
  diffWorkflowDefinitions,
  simulateWorkflow,
} from './automation-workflow-local-review'

const triggerId = 'trigger-0001'
const ifId = 'condition-0001'
const trueEndId = 'end-true-0001'
const falseEndId = 'end-false-0001'

function conditionalWorkflow(): WorkflowDefinition {
  return {
    schemaVersion: 1,
    name: 'Canal de Instagram',
    nodes: [
      {
        id: triggerId,
        type: 'trigger.event',
        position: { x: 0, y: 0 },
        config: { eventType: 'message.received' },
      },
      {
        id: ifId,
        type: 'condition.if',
        position: { x: 300, y: 0 },
        config: { field: 'message.channel', operator: 'equals', value: 'instagram' },
      },
      {
        id: trueEndId,
        type: 'flow.end',
        position: { x: 600, y: 0 },
        config: { outcome: 'complete' },
      },
      {
        id: falseEndId,
        type: 'flow.end',
        position: { x: 600, y: 180 },
        config: { outcome: 'stop' },
      },
    ],
    edges: [
      {
        id: 'edge-trigger-if',
        source: triggerId,
        sourcePort: 'next',
        target: ifId,
        targetPort: 'in',
      },
      { id: 'edge-if-true', source: ifId, sourcePort: 'true', target: trueEndId, targetPort: 'in' },
      {
        id: 'edge-if-false',
        source: ifId,
        sourcePort: 'false',
        target: falseEndId,
        targetPort: 'in',
      },
    ],
  }
}

describe('workflow local review helpers', () => {
  it('steps through the selected IF branch using only synthetic input', () => {
    const result = simulateWorkflow(conditionalWorkflow(), {
      ...DEFAULT_WORKFLOW_SIMULATION_INPUT,
      messageChannel: 'instagram',
    })
    expect(result.status).toBe('complete')
    expect(result.steps.map((step) => step.nodeId)).toEqual([triggerId, ifId, trueEndId])
    expect(result.steps[1]).toMatchObject({ result: 'branch', route: 'Verdadero' })
    expect(result.steps[2].result).toBe('complete')
  })

  it('shows the non-matching route without changing the outcome', () => {
    const result = simulateWorkflow(conditionalWorkflow(), {
      ...DEFAULT_WORKFLOW_SIMULATION_INPUT,
      messageChannel: 'messenger',
    })
    expect(result.status).toBe('stopped')
    expect(result.steps.map((step) => step.nodeId)).toEqual([triggerId, ifId, falseEndId])
    expect(result.steps[1].route).toBe('Falso')
  })

  it('combines multiple IF conditions with AND and OR in the local simulator', () => {
    const graph = conditionalWorkflow()
    const condition = graph.nodes.find((node) => node.type === 'condition.if')!
    if (condition.type !== 'condition.if') throw new Error('IF fixture missing')
    condition.config = {
      conditions: [
        { field: 'message.channel', operator: 'equals', value: 'instagram' },
        { field: 'contact.source', operator: 'equals', value: 'website-form' },
      ],
      combinator: 'and',
    }
    const matching = simulateWorkflow(graph, {
      ...DEFAULT_WORKFLOW_SIMULATION_INPUT,
      messageChannel: 'instagram',
    })
    expect(matching.steps[1]).toMatchObject({ result: 'branch', route: 'Verdadero' })

    const andMismatch = simulateWorkflow(graph, {
      ...DEFAULT_WORKFLOW_SIMULATION_INPUT,
      messageChannel: 'messenger',
    })
    expect(andMismatch.steps[1]).toMatchObject({ result: 'branch', route: 'Falso' })

    condition.config = { ...condition.config, combinator: 'or' }
    const orMatch = simulateWorkflow(graph, {
      ...DEFAULT_WORKFLOW_SIMULATION_INPUT,
      messageChannel: 'messenger',
    })
    expect(orMatch.steps[1]).toMatchObject({ result: 'branch', route: 'Verdadero' })
  })

  it('blocks invalid graphs before simulating any executor', () => {
    const invalid = conditionalWorkflow()
    invalid.edges = invalid.edges.filter((edge) => edge.sourcePort !== 'false')
    const result = simulateWorkflow(invalid, DEFAULT_WORKFLOW_SIMULATION_INPUT)
    expect(result.status).toBe('blocked')
    expect(result.steps).toEqual([])
    expect(result.issue).toContain('Conecta la salida Falso')
  })

  it('reports node, position, configuration, and connection changes between versions', () => {
    const published = conditionalWorkflow()
    const draft = conditionalWorkflow()
    draft.name = 'Canal social'
    const condition = draft.nodes[1]
    if (condition?.type === 'condition.if')
      draft.nodes[1] = {
        ...condition,
        position: { x: 330, y: 20 },
        config: { ...condition.config, value: 'messenger' },
      }
    draft.nodes.push({
      id: 'new-node',
      type: 'flow.end',
      position: { x: 900, y: 0 },
      config: { outcome: 'complete' },
    })
    draft.edges[1] = { ...draft.edges[1]!, target: 'new-node' }

    const diff = diffWorkflowDefinitions(draft, published)
    expect(diff.nameChanged).toBe(true)
    expect(diff.unchanged).toBe(false)
    expect(diff.nodeChanges).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: 'changed',
          label: 'Condición IF',
          details: expect.arrayContaining([
            'Cambió la configuración.',
            'Cambió la posición en el canvas.',
          ]),
        }),
        expect.objectContaining({ kind: 'added', label: 'Fin' }),
      ]),
    )
    expect(diff.edgeChanges).toEqual(
      expect.arrayContaining([expect.objectContaining({ kind: 'changed' })]),
    )
  })
})
