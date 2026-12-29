import type {
  AutomationLocalTestEvent,
  AutomationLocalTestResult,
  AutomationRun,
  AutomationRunActionResult,
  AutomationWebhookDelivery,
  AutomationWebhookSettingsResult,
  AutomationWebhookSettingsUpdate,
  AutomationWorkflowGenerationResult,
  CrmInboundWebhookSettingsResult,
  CrmInboundWebhookSettingsUpdate,
  WorkflowDefinition,
  WorkflowFolder,
  WorkflowIssue,
  WorkflowRecord,
} from '../../domain/automation/workflow'
import { HttpClient } from '../http/http-client'

type ListItem = {
  id: string
  name: string
  folderId: string | null
  draftRevision: number
  publishedRevision: number | null
  updatedAt: string
}

export class HttpAutomationWorkflowRepository {
  private readonly http: HttpClient

  constructor(http: HttpClient) {
    this.http = http
  }

  async list(dealerId: string): Promise<ListItem[]> {
    const result = await this.http.get<{ workflows: ListItem[] }>(
      `/auth/automation/workflows?dealerId=${encodeURIComponent(dealerId)}`,
    )
    return result.workflows
  }

  async listFolders(dealerId: string): Promise<WorkflowFolder[]> {
    const result = await this.http.get<{ folders: WorkflowFolder[] }>(
      `/auth/automation/workflow-folders?dealerId=${encodeURIComponent(dealerId)}`,
    )
    return result.folders
  }

  async createFolder(dealerId: string, name: string): Promise<WorkflowFolder> {
    const result = await this.http.post<{ folder: WorkflowFolder }>(
      '/auth/automation/workflow-folders',
      { dealerId, name },
    )
    return result.folder
  }

  async moveToFolder(dealerId: string, workflowId: string, folderId: string | null): Promise<void> {
    await this.http.put(`/auth/automation/workflows/${encodeURIComponent(workflowId)}/folder`, {
      dealerId,
      folderId,
    })
  }

  async get(
    dealerId: string,
    id: string,
  ): Promise<{ workflow: WorkflowRecord; validationIssues: WorkflowIssue[] }> {
    return this.http.get(
      `/auth/automation/workflows/${encodeURIComponent(id)}?dealerId=${encodeURIComponent(dealerId)}`,
    )
  }

  async create(
    dealerId: string,
    name: string,
    definition?: WorkflowDefinition,
  ): Promise<{ workflow: WorkflowRecord; validationIssues: WorkflowIssue[] }> {
    return this.http.post('/auth/automation/workflows', {
      dealerId,
      name,
      ...(definition ? { definition } : {}),
    })
  }

  async generateWorkflow(
    dealerId: string,
    prompt: string,
    confirmExternalProcessing: boolean,
  ): Promise<AutomationWorkflowGenerationResult> {
    return this.http.post('/auth/automation/workflows/generate', {
      dealerId,
      prompt,
      confirmExternalProcessing,
    })
  }

  async saveDraft(
    dealerId: string,
    workflow: WorkflowRecord,
    name: string,
    definition: WorkflowDefinition,
  ): Promise<{ workflow: WorkflowRecord; validationIssues: WorkflowIssue[] }> {
    return this.http.put(
      `/auth/automation/workflows/${encodeURIComponent(workflow.id)}/draft?dealerId=${encodeURIComponent(dealerId)}`,
      {
        dealerId,
        name,
        definition,
        expectedRevision: workflow.draft.revision,
      },
    )
  }

  async publish(
    dealerId: string,
    workflow: WorkflowRecord,
  ): Promise<{ workflow: WorkflowRecord; validationIssues: WorkflowIssue[] }> {
    return this.http.post(`/auth/automation/workflows/${encodeURIComponent(workflow.id)}/publish`, {
      dealerId,
      expectedRevision: workflow.draft.revision,
    })
  }

  async listRuns(dealerId: string, workflowId: string): Promise<AutomationRun[]> {
    const result = await this.http.get<{ runs: AutomationRun[] }>(
      `/auth/automation/workflows/${encodeURIComponent(workflowId)}/runs?dealerId=${encodeURIComponent(dealerId)}&limit=50`,
    )
    return result.runs
  }

  async listWebhookDeliveries(dealerId: string): Promise<AutomationWebhookDelivery[]> {
    const result = await this.http.get<{ deliveries: AutomationWebhookDelivery[] }>(
      `/auth/automation/webhook-deliveries?dealerId=${encodeURIComponent(dealerId)}&limit=50`,
    )
    return result.deliveries
  }

  async getWebhookSettings(dealerId: string): Promise<AutomationWebhookSettingsResult> {
    return this.http.get(
      `/auth/automation/webhook-settings?dealerId=${encodeURIComponent(dealerId)}`,
    )
  }

  async saveWebhookSettings(
    dealerId: string,
    settings: AutomationWebhookSettingsUpdate,
  ): Promise<AutomationWebhookSettingsResult> {
    return this.http.put('/auth/automation/webhook-settings', { dealerId, ...settings })
  }

  async getCrmInboundWebhookSettings(dealerId: string): Promise<CrmInboundWebhookSettingsResult> {
    return this.http.get(
      `/auth/automation/inbound-webhook-settings?dealerId=${encodeURIComponent(dealerId)}`,
    )
  }

  async saveCrmInboundWebhookSettings(
    dealerId: string,
    settings: CrmInboundWebhookSettingsUpdate,
  ): Promise<CrmInboundWebhookSettingsResult> {
    return this.http.put('/auth/automation/inbound-webhook-settings', { dealerId, ...settings })
  }

  async runLocalTest(
    dealerId: string,
    workflowId: string,
    eventType: AutomationLocalTestEvent,
    requestKey: string,
  ): Promise<AutomationLocalTestResult> {
    return this.http.post(
      `/auth/automation/workflows/${encodeURIComponent(workflowId)}/test-runs`,
      { dealerId, eventType, requestKey },
    )
  }

  async cancelRun(dealerId: string, runId: string): Promise<AutomationRunActionResult> {
    return this.http.post(`/auth/automation/runs/${encodeURIComponent(runId)}/cancel`, { dealerId })
  }

  async retryRun(dealerId: string, runId: string): Promise<AutomationRunActionResult> {
    return this.http.post(`/auth/automation/runs/${encodeURIComponent(runId)}/retry`, { dealerId })
  }

  async replayRun(
    dealerId: string,
    runId: string,
    requestKey: string,
  ): Promise<AutomationRunActionResult> {
    return this.http.post(`/auth/automation/runs/${encodeURIComponent(runId)}/replay`, {
      dealerId,
      requestKey,
    })
  }

  async retryDelivery(
    dealerId: string,
    deliveryId: string,
  ): Promise<{ delivery: { id: string; status: string; attempts: number } }> {
    return this.http.post(`/auth/automation/deliveries/${encodeURIComponent(deliveryId)}/retry`, {
      dealerId,
    })
  }

  async resolveDelivery(
    dealerId: string,
    deliveryId: string,
  ): Promise<{ delivery: { id: string; status: string; attempts: number } }> {
    return this.http.post(`/auth/automation/deliveries/${encodeURIComponent(deliveryId)}/resolve`, {
      dealerId,
      resolution: 'close_failed',
    })
  }
}
