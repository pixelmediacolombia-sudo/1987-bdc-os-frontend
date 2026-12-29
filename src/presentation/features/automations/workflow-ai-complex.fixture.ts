import type { WorkflowDefinition } from '../../../domain/automation/workflow'

export const complexAiWorkflowProposal: WorkflowDefinition = {
  schemaVersion: 1,
  name: 'Seguimiento ramificado por origen',
  nodes: [
    {
      id: '10000000-0000-4000-8000-000000000001',
      type: 'trigger.event',
      position: { x: 80, y: 380 },
      config: { eventType: 'contact.created' },
    },
    {
      id: '10000000-0000-4000-8000-000000000002',
      type: 'condition.if',
      position: { x: 400, y: 380 },
      config: { field: 'contact.source', operator: 'equals', value: 'meta' },
    },
    {
      id: '10000000-0000-4000-8000-000000000003',
      type: 'condition.switch',
      position: { x: 720, y: 620 },
      config: {
        field: 'contact.source',
        cases: [
          { id: '20000000-0000-4000-8000-000000000001', value: 'sitio_web' },
          { id: '20000000-0000-4000-8000-000000000002', value: 'referido' },
        ],
      },
    },
    {
      id: '10000000-0000-4000-8000-000000000004',
      type: 'task.create',
      position: { x: 720, y: 80 },
      config: { title: 'Contactar lead de Meta', assignedUserId: null, dueInHours: 4 },
    },
    {
      id: '10000000-0000-4000-8000-000000000005',
      type: 'flow.end',
      position: { x: 1060, y: 80 },
      config: { outcome: 'complete' },
    },
    {
      id: '10000000-0000-4000-8000-000000000006',
      type: 'task.create',
      position: { x: 1060, y: 350 },
      config: { title: 'Contactar lead web', assignedUserId: null, dueInHours: 24 },
    },
    {
      id: '10000000-0000-4000-8000-000000000007',
      type: 'flow.end',
      position: { x: 1400, y: 350 },
      config: { outcome: 'complete' },
    },
    {
      id: '10000000-0000-4000-8000-000000000008',
      type: 'task.create',
      position: { x: 1060, y: 620 },
      config: { title: 'Contactar lead referido', assignedUserId: null, dueInHours: 8 },
    },
    {
      id: '10000000-0000-4000-8000-000000000009',
      type: 'flow.end',
      position: { x: 1400, y: 620 },
      config: { outcome: 'complete' },
    },
    {
      id: '10000000-0000-4000-8000-000000000010',
      type: 'flow.end',
      position: { x: 1060, y: 890 },
      config: { outcome: 'complete' },
    },
  ],
  edges: [
    {
      id: '30000000-0000-4000-8000-000000000001',
      source: '10000000-0000-4000-8000-000000000001',
      sourcePort: 'next',
      target: '10000000-0000-4000-8000-000000000002',
      targetPort: 'in',
    },
    {
      id: '30000000-0000-4000-8000-000000000002',
      source: '10000000-0000-4000-8000-000000000002',
      sourcePort: 'true',
      target: '10000000-0000-4000-8000-000000000004',
      targetPort: 'in',
    },
    {
      id: '30000000-0000-4000-8000-000000000003',
      source: '10000000-0000-4000-8000-000000000002',
      sourcePort: 'false',
      target: '10000000-0000-4000-8000-000000000003',
      targetPort: 'in',
    },
    {
      id: '30000000-0000-4000-8000-000000000004',
      source: '10000000-0000-4000-8000-000000000004',
      sourcePort: 'next',
      target: '10000000-0000-4000-8000-000000000005',
      targetPort: 'in',
    },
    {
      id: '30000000-0000-4000-8000-000000000005',
      source: '10000000-0000-4000-8000-000000000003',
      sourcePort: 'case:20000000-0000-4000-8000-000000000001',
      target: '10000000-0000-4000-8000-000000000006',
      targetPort: 'in',
    },
    {
      id: '30000000-0000-4000-8000-000000000006',
      source: '10000000-0000-4000-8000-000000000006',
      sourcePort: 'next',
      target: '10000000-0000-4000-8000-000000000007',
      targetPort: 'in',
    },
    {
      id: '30000000-0000-4000-8000-000000000007',
      source: '10000000-0000-4000-8000-000000000003',
      sourcePort: 'case:20000000-0000-4000-8000-000000000002',
      target: '10000000-0000-4000-8000-000000000008',
      targetPort: 'in',
    },
    {
      id: '30000000-0000-4000-8000-000000000008',
      source: '10000000-0000-4000-8000-000000000008',
      sourcePort: 'next',
      target: '10000000-0000-4000-8000-000000000009',
      targetPort: 'in',
    },
    {
      id: '30000000-0000-4000-8000-000000000009',
      source: '10000000-0000-4000-8000-000000000003',
      sourcePort: 'default',
      target: '10000000-0000-4000-8000-000000000010',
      targetPort: 'in',
    },
  ],
}
