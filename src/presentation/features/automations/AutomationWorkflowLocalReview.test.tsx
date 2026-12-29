import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import type { WorkflowDefinition } from '../../../domain/automation/workflow'
import AutomationWorkflowLocalReview from './AutomationWorkflowLocalReview'

afterEach(cleanup)

function workflowDefinition(channel: string): WorkflowDefinition {
  return {
    schemaVersion: 1,
    name: 'Mensaje por canal',
    nodes: [
      {
        id: 'trigger',
        type: 'trigger.event',
        position: { x: 0, y: 0 },
        config: { eventType: 'message.received' },
      },
      {
        id: 'if',
        type: 'condition.if',
        position: { x: 300, y: 0 },
        config: { field: 'message.channel', operator: 'equals', value: channel },
      },
      { id: 'true', type: 'flow.end', position: { x: 600, y: 0 }, config: { outcome: 'complete' } },
      { id: 'false', type: 'flow.end', position: { x: 600, y: 180 }, config: { outcome: 'stop' } },
    ],
    edges: [
      { id: 'trigger-if', source: 'trigger', sourcePort: 'next', target: 'if', targetPort: 'in' },
      { id: 'if-true', source: 'if', sourcePort: 'true', target: 'true', targetPort: 'in' },
      { id: 'if-false', source: 'if', sourcePort: 'false', target: 'false', targetPort: 'in' },
    ],
  }
}

describe('AutomationWorkflowLocalReview', () => {
  it('previews each synthetic step without calling the persisted QA run flow', async () => {
    const user = userEvent.setup()
    render(
      <AutomationWorkflowLocalReview
        draft={workflowDefinition('messenger')}
        draftRevision={2}
        published={null}
        assignees={[]}
      />,
    )

    await user.click(screen.getByRole('button', { name: 'Simular borrador' }))
    expect(screen.getByText(/Simulación en memoria/)).toBeTruthy()
    expect(screen.getByText(/modifica el CRM/)).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Iniciar recorrido' }))
    expect(screen.getByText('Evento')).toBeTruthy()
    expect(screen.getByText('Paso 1 de 3')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Siguiente paso' }))
    expect(screen.getByText('Condición IF')).toBeTruthy()
    expect(screen.getByText(/Ruta verdadera/)).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Siguiente paso' }))
    expect(screen.getByText(/Recorrido completado · sin cambios persistidos/)).toBeTruthy()
  })

  it('compares the draft with the published definition and names changed nodes', async () => {
    const user = userEvent.setup()
    const publishedDefinition = workflowDefinition('instagram')
    const draftDefinition = workflowDefinition('messenger')
    render(
      <AutomationWorkflowLocalReview
        draft={draftDefinition}
        draftRevision={3}
        published={{
          revision: 2,
          definition: publishedDefinition,
          publishedAt: '2026-12-02T12:00:00.000Z',
        }}
        assignees={[]}
      />,
    )

    await user.click(screen.getByRole('button', { name: 'Comparar publicado' }))
    expect(screen.getByRole('heading', { name: 'Borrador y publicación' })).toBeTruthy()
    expect(screen.getByText('Borrador v3 · Publicado v2')).toBeTruthy()
    expect(screen.getByText('Condición IF')).toBeTruthy()
    expect(screen.getByText('Cambió la configuración.')).toBeTruthy()
    expect(screen.getByText(/no guarda ni publica cambios/i)).toBeTruthy()
  })
})
