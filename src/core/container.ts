import { CreateDealerWithInvitation } from '../application/dealer/create-dealer'
import { ListDealers } from '../application/dealer/list-dealers'
import { InviteDealerMember } from '../application/dealer/invite-dealer-member'
import { DeleteDealer } from '../application/dealer/delete-dealer'
import { RenameDealer } from '../application/dealer/rename-dealer'
import { GetCurrentSession } from '../application/auth/get-current-session'
import { SignIn } from '../application/auth/sign-in'
import { SignOut } from '../application/auth/sign-out'
import { HttpAuthRepository } from '../infrastructure/auth/http-auth-repository'
import { HttpWorkflowMigrationRepository } from '../infrastructure/automations/http-workflow-migration-repository'
import { HttpClient } from '../infrastructure/http/http-client'
import { backendBasePath } from '../infrastructure/http/backend-url'
import { HttpOperationMigrationRepository } from '../infrastructure/dealer/http-operation-migration-repository'
import { HttpCaptureMigrationRepository } from '../infrastructure/dealer/http-capture-migration-repository'
import { HttpPilotRehearsalRepository } from '../infrastructure/dealer/http-pilot-rehearsal-repository'
import { HttpDealerRepository } from '../infrastructure/dealer/http-dealer-repository'
import { HttpAuditRepository } from '../infrastructure/admin-audit/http-audit-repository'
import { ListAuditEvents } from '../application/admin-audit/list-audit-events'
import { GetDealerConfiguration } from '../application/dealer/get-dealer-configuration'
import { HttpDealerConfigurationRepository } from '../infrastructure/dealer/http-dealer-configuration-repository'
import { HttpDealerProfileRepository } from '../infrastructure/dealer/http-dealer-profile-repository'
import { HttpDealerPolicyRepository } from '../infrastructure/dealer/http-dealer-policy-repository'
import { GetSystemHealth } from '../application/system-health/get-system-health'
import { HttpSystemHealthRepository } from '../infrastructure/system-health/http-system-health-repository'
import { HttpAdminUserRepository } from '../infrastructure/admin-users/http-admin-user-repository'
import { ListAdminUsers } from '../application/admin-users/list-admin-users'
import { HttpContactRepository } from '../infrastructure/contacts/http-contact-repository'
import { HttpOpportunityRepository } from '../infrastructure/opportunities/http-opportunity-repository'
import { HttpAppointmentRepository } from '../infrastructure/appointments/http-appointment-repository'
import { HttpAutomationWorkflowRepository } from '../infrastructure/automations/http-automation-workflow-repository'
import { HttpTaskRepository } from '../infrastructure/tasks/http-task-repository'
import { HttpNotificationRepository } from '../infrastructure/notifications/http-notification-repository'
import { HttpConversationAgentRepository } from '../infrastructure/conversation-agents/http-conversation-agent-repository'
import { HttpContactReportRepository } from '../infrastructure/reports/http-contact-report-repository'

const http = new HttpClient(backendBasePath())
const authRepository = new HttpAuthRepository(http)
const dealerRepository = new HttpDealerRepository(http)
const auditRepository = new HttpAuditRepository(http)
const configurationRepository = new HttpDealerConfigurationRepository(http)
const dealerProfileRepository = new HttpDealerProfileRepository(http)
const dealerPolicyRepository = new HttpDealerPolicyRepository(http)
const systemHealthRepository = new HttpSystemHealthRepository(http)
const adminUserRepository = new HttpAdminUserRepository(http)
const contactRepository = new HttpContactRepository(http)
const opportunityRepository = new HttpOpportunityRepository(http)
const appointmentRepository = new HttpAppointmentRepository(http)
const automationWorkflowRepository = new HttpAutomationWorkflowRepository(http)
const taskRepository = new HttpTaskRepository(http)
const notificationRepository = new HttpNotificationRepository(http)
const conversationAgentRepository = new HttpConversationAgentRepository(http)
const contactReportRepository = new HttpContactReportRepository(http)

export const appServices = {
  pilotRehearsals: new HttpPilotRehearsalRepository(http),
  captureMigrations: new HttpCaptureMigrationRepository(http),
  operationMigrations: new HttpOperationMigrationRepository(http),
  workflowMigrations: new HttpWorkflowMigrationRepository(http),
  ghlImports: {
    list: (dealerId: string) =>
      http.get<{ batches: import('../domain/dealer/ghl-import').ImportBatch[] }>(
        `/auth/dealer/ghl-backups/imports?dealerId=${encodeURIComponent(dealerId)}`,
      ),
    preview: (dealerId: string, id: string) =>
      http.post<import('../domain/dealer/ghl-import').ImportPreview>(
        `/auth/dealer/ghl-backups/${encodeURIComponent(id)}/import-preview?dealerId=${encodeURIComponent(dealerId)}`,
        {},
      ),
    execute: (dealerId: string, id: string, checksum: string) =>
      http.post<import('../domain/dealer/ghl-import').ImportDetails>(
        `/auth/dealer/ghl-backups/${encodeURIComponent(id)}/import?dealerId=${encodeURIComponent(dealerId)}`,
        { confirm: true, checksum },
      ),
    details: (dealerId: string, id: string) =>
      http.get<import('../domain/dealer/ghl-import').ImportDetails>(
        `/auth/dealer/ghl-backups/imports/${encodeURIComponent(id)}?dealerId=${encodeURIComponent(dealerId)}`,
      ),
    rollback: (dealerId: string, id: string) =>
      http.post<import('../domain/dealer/ghl-import').ImportBatch>(
        `/auth/dealer/ghl-backups/imports/${encodeURIComponent(id)}/rollback?dealerId=${encodeURIComponent(dealerId)}`,
        { confirm: true },
      ),
  },
  ghlBackups: {
    list: (dealerId: string) =>
      http.get<{ backups: import('../domain/dealer/ghl-backup').GhlBackup[] }>(
        `/auth/dealer/ghl-backups?dealerId=${encodeURIComponent(dealerId)}`,
      ),
    save: (dealerId: string, bundle: unknown) =>
      http.post<{ backup: import('../domain/dealer/ghl-backup').GhlBackup; reused: boolean }>(
        `/auth/dealer/ghl-backups?dealerId=${encodeURIComponent(dealerId)}`,
        bundle,
      ),
    download: (dealerId: string, id: string) =>
      http.get<{
        collections: Record<string, { records: { id: string; data: Record<string, unknown> }[] }>
      }>(
        `/auth/dealer/ghl-backups/${encodeURIComponent(id)}/download?dealerId=${encodeURIComponent(dealerId)}`,
      ),
    restore: (dealerId: string, id: string) =>
      http.post<import('../domain/dealer/ghl-backup').GhlRestoreCheck>(
        `/auth/dealer/ghl-backups/${encodeURIComponent(id)}/restore-check?dealerId=${encodeURIComponent(dealerId)}`,
        { confirm: true },
      ),
  },
  auth: {
    getCurrentSession: new GetCurrentSession(authRepository),
    signIn: new SignIn(authRepository),
    signOut: new SignOut(authRepository),
    setUnauthorizedHandler: (handler: (() => void) | null) => http.setUnauthorizedHandler(handler),
  },
  dealers: {
    list: new ListDealers(dealerRepository),
    createWithInvitation: new CreateDealerWithInvitation(dealerRepository),
    inviteMember: new InviteDealerMember(dealerRepository),
    inviteAdvisor: (input: import('../domain/dealer/dealer').InviteDealerMemberInput) =>
      dealerRepository.inviteAdvisor(input),
    delete: new DeleteDealer(dealerRepository),
    rename: new RenameDealer(dealerRepository),
  },
  audit: { list: new ListAuditEvents(auditRepository) },
  configuration: {
    getDealer: new GetDealerConfiguration(configurationRepository),
    setMetaConnectionState: (dealerId: string, state: 'simulated' | 'disabled') =>
      configurationRepository.setMetaConnectionState(dealerId, state),
  },
  attributionReviews: {
    list: (dealerId: string) =>
      http.get<{ reviews: import('../domain/dealer/attribution-review').AttributionReview[] }>(
        `/auth/dealers/${encodeURIComponent(dealerId)}/attribution/reviews`,
      ),
    resolve: (
      dealerId: string,
      eventId: string,
      decision: import('../domain/dealer/attribution-review').AttributionReviewDecision,
    ) =>
      http.post<{ status: string }>(
        `/auth/dealers/${encodeURIComponent(dealerId)}/attribution/reviews/${encodeURIComponent(eventId)}`,
        decision,
      ),
  },
  commercialSignalRoutes: {
    list: (dealerId: string) =>
      http.get<{
        routes: import('../domain/dealer/commercial-signal-route').CommercialSignalRoute[]
        deliveryEnabled: boolean
      }>(`/auth/commercial-signal-routes?dealerId=${encodeURIComponent(dealerId)}`),
    preview: (
      choice: import('../domain/dealer/commercial-signal-route').CommercialSignalRouteChoice,
    ) =>
      http.post<import('../domain/dealer/commercial-signal-route').CommercialSignalRoutePreview>(
        '/auth/commercial-signal-routes/preview',
        choice,
      ),
    stage: (
      choice: import('../domain/dealer/commercial-signal-route').CommercialSignalRouteChoice,
    ) =>
      http.put<{
        route: import('../domain/dealer/commercial-signal-route').CommercialSignalRoute
        replayed: boolean
      }>('/auth/commercial-signal-routes', choice),
  },
  commercialSignalOperations: {
    reviews: (dealerId: string, channel: string, offset = 0) =>
      http.get<import('../domain/dealer/commercial-signal-operations').SignalReviewPage>(
        `/auth/commercial-signal-routes/reconciliation?${new URLSearchParams({ dealerId, channel, offset: String(offset) })}`,
      ),
    review: (
      command: import('../domain/dealer/commercial-signal-operations').SignalReviewCommand,
    ) =>
      http.post<{ id: string; replayed: boolean }>(
        '/auth/commercial-signal-routes/reconciliation',
        command,
      ),
    history: (dealerId: string, channel: string) =>
      http.get<import('../domain/dealer/commercial-signal-operations').SignalRouteHistory>(
        `/auth/commercial-signal-routes/history?${new URLSearchParams({ dealerId, channel })}`,
      ),
    rollback: (command: {
      dealerId: string
      channel: string
      historyId: string
      expectedVersion: number
      note: string
      confirm: true
    }) => {
      const { historyId, ...body } = command
      return http.post<{
        route: import('../domain/dealer/commercial-signal-route').CommercialSignalRoute | null
        replayed: boolean
      }>(`/auth/commercial-signal-routes/history/${encodeURIComponent(historyId)}/rollback`, body)
    },
  },
  metaSignals: {
    get: (filters: import('../domain/reports/meta-signals').MetaSignalFilters) => {
      const query = new URLSearchParams({
        dealerId: filters.dealerId,
        channel: filters.channel ?? '',
        status: filters.status ?? '',
        offset: String(filters.offset ?? 0),
      })
      return http.get<import('../domain/reports/meta-signals').MetaSignalsReport>(
        `/auth/reports/meta-signals?${query}`,
      )
    },
  },
  inventory: {
    available: (dealerId: string) =>
      http.get<import('../domain/inventory/inventory').AvailableInventoryResponse>(
        `/auth/inventory/available?dealerId=${encodeURIComponent(dealerId)}`,
      ),
    demand: (dealerId: string) =>
      http.get<import('../domain/inventory/inventory').InventoryDemandResponse>(
        `/auth/inventory/demand?dealerId=${encodeURIComponent(dealerId)}`,
      ),
    recordDemand: (input: import('../domain/inventory/inventory').InventoryDemandInput) =>
      http.post<{ kind: 'matched' | 'recorded'; id?: string }>('/auth/inventory/demand', input),
    createDemandTask: (dealerId: string, demandId: string) =>
      http.post<{ taskId: string }>(
        `/auth/inventory/demand/${encodeURIComponent(demandId)}/task?dealerId=${encodeURIComponent(dealerId)}`,
        {},
      ),
    revalidate: (
      dealerId: string,
      proof: import('../domain/inventory/inventory').InventoryOfferProof,
    ) =>
      http.post<{ check: { valid: boolean; reasonCode: string } }>(
        `/auth/inventory/revalidate?dealerId=${encodeURIComponent(dealerId)}`,
        proof,
      ),
    importFile: (dealerId: string, feed: unknown) =>
      http.post<{ result: import('../domain/inventory/inventory').InventoryImportResult }>(
        `/auth/inventory/import?dealerId=${encodeURIComponent(dealerId)}`,
        feed,
      ),
    interruptSource: (dealerId: string, sourceId: string) =>
      http.post<{ result: import('../domain/inventory/inventory').InventoryImportResult }>(
        `/auth/inventory/sources/${encodeURIComponent(sourceId)}/interrupt?dealerId=${encodeURIComponent(dealerId)}`,
        {},
      ),
  },
  dealerProfile: {
    getPreferences: (dealerId: string) => dealerProfileRepository.getPreferences(dealerId),
    get: (dealerId: string) => dealerProfileRepository.get(dealerId),
    save: (
      dealerId: string,
      profile: import('../domain/dealer/dealer-profile').DealerProfileUpdate,
    ) => dealerProfileRepository.save(dealerId, profile),
  },
  apiTokens: {
    list: (dealerId: string) =>
      http.get<{ tokens: import('../domain/api-token/access-token').ApiAccessToken[] }>(
        `/auth/api-tokens?dealerId=${encodeURIComponent(dealerId)}`,
      ),
    create: (input: {
      dealerId: string
      name: string
      scopes: import('../domain/api-token/access-token').ApiTokenScope[]
      expiresInDays: 30 | 90 | 365
    }) =>
      http.post<import('../domain/api-token/access-token').ApiAccessTokenCreated>(
        '/auth/api-tokens',
        input,
      ),
    rotate: (dealerId: string, tokenId: string) =>
      http.post<import('../domain/api-token/access-token').ApiAccessTokenCreated>(
        `/auth/api-tokens/${encodeURIComponent(tokenId)}/rotate?dealerId=${encodeURIComponent(dealerId)}`,
        {},
      ),
    revoke: (dealerId: string, tokenId: string) =>
      http.delete<void>(
        `/auth/api-tokens/${encodeURIComponent(tokenId)}?dealerId=${encodeURIComponent(dealerId)}`,
      ),
  },
  dealerPolicy: {
    get: (dealerId: string, access: 'admin' | 'dealer' = 'admin') =>
      dealerPolicyRepository.get(dealerId, access),
    preview: (
      dealerId: string,
      overrides: import('../domain/dealer/dealer-policy').DealerPolicyOverrides,
      access: 'admin' | 'dealer' = 'admin',
    ) => dealerPolicyRepository.preview(dealerId, overrides, access),
    save: (dealerId: string, previewId: string, access: 'admin' | 'dealer' = 'admin') =>
      dealerPolicyRepository.save(dealerId, previewId, access),
  },
  systemHealth: { get: new GetSystemHealth(systemHealthRepository) },
  adminControls: {
    get: () =>
      http.get<import('../presentation/features/admin/AdminControls').AdminControlsResponse>(
        '/auth/admin/platform/controls',
      ),
    preview: (rules: import('../presentation/features/admin/AdminControls').ControlRules) =>
      http.post<import('../presentation/features/admin/AdminControls').ControlPreview>(
        '/auth/admin/platform/controls/preview',
        { rules },
      ),
    save: (rules: import('../presentation/features/admin/AdminControls').ControlRules) =>
      http.put<{ version: number }>('/auth/admin/platform/controls/rules', { rules }),
    rollback: () => http.post<{ version: number }>('/auth/admin/platform/controls/rollback'),
  },
  adminMetaSimulator: {
    get: () =>
      http.get<
        import('../presentation/features/admin/AdminMetaSimulatorPanel').MetaSimulatorResponse
      >('/auth/admin/configuration/meta-simulator'),
    save: (
      settings: import('../presentation/features/admin/AdminMetaSimulatorPanel').MetaSimulatorSettings,
    ) =>
      http.put<
        import('../presentation/features/admin/AdminMetaSimulatorPanel').MetaSimulatorResponse
      >('/auth/admin/configuration/meta-simulator', settings),
    run: () =>
      http.post<import('../presentation/features/admin/AdminMetaSimulatorPanel').MetaSimulatorRun>(
        '/auth/admin/configuration/meta-simulator/test',
      ),
  },
  adminUsers: { list: new ListAdminUsers(adminUserRepository) },
  contacts: {
    listDealers: () => contactRepository.listDealers(),
    list: (
      dealerId: string,
      filters: import('../infrastructure/contacts/http-contact-repository').ContactFilters,
    ) => contactRepository.list(dealerId, filters),
    get: (dealerId: string, contactId: string) => contactRepository.get(dealerId, contactId),
    listConversations: (
      dealerId: string,
      filters: {
        search: string
        channel: string
        unreadOnly: boolean
        offset: number
        conversationId?: string
      },
    ) => contactRepository.listConversations(dealerId, filters),
    listConversationAssignees: (dealerId: string) =>
      contactRepository.listConversationAssignees(dealerId),
    updateConversation: (
      dealerId: string,
      conversationId: string,
      input: { assignedUserId?: string | null; isRead?: boolean },
    ) => contactRepository.updateConversation(dealerId, conversationId, input),
    uploadConversationAttachment: (
      dealerId: string,
      conversationId: string,
      uploadId: string,
      file: File,
    ) => contactRepository.uploadConversationAttachment(dealerId, conversationId, uploadId, file),
    sendConversationMessage: (
      dealerId: string,
      conversationId: string,
      input: {
        clientMessageId: string
        content: string
        attachmentId?: string
        inventoryProof?: import('../domain/inventory/inventory').InventoryOfferProof
      },
    ) => contactRepository.sendConversationMessage(dealerId, conversationId, input),
    getCommercialQualification: (dealerId: string, conversationId: string) =>
      contactRepository.getCommercialQualification(dealerId, conversationId),
    updateCommercialQualification: (
      dealerId: string,
      conversationId: string,
      input: import('../domain/contact/contact').CommercialQualificationInput,
    ) => contactRepository.updateCommercialQualification(dealerId, conversationId, input),
    compareCommercialSignal: (dealerId: string, conversationId: string, opportunityId: string) =>
      contactRepository.compareCommercialSignal(dealerId, conversationId, opportunityId),
    listCommercialSignals: (dealerId: string, conversationId: string) =>
      contactRepository.listCommercialSignals(dealerId, conversationId),
    create: (input: import('../domain/contact/contact').ContactInput) =>
      contactRepository.create(input),
    update: (
      dealerId: string,
      contactId: string,
      input: Omit<import('../domain/contact/contact').ContactInput, 'dealerId'>,
    ) => contactRepository.update(dealerId, contactId, input),
  },
  reports: {
    listContactDealers: () => contactRepository.listDealers(),
    contacts: (filters: import('../domain/reports/contact-report').ContactReportFilters) =>
      contactReportRepository.get(filters),
    cohorts: (filters: import('../domain/reports/contact-report').ContactReportFilters) => {
      const query = new URLSearchParams({
        dealerId: filters.dealerId,
        from: filters.from,
        to: filters.to,
      })
      if (filters.channel) query.set('channel', filters.channel)
      if (filters.assignedUserId) query.set('assignedUserId', filters.assignedUserId)
      return http.get<import('../domain/reports/cohort-report').CohortReport>(
        `/auth/reports/cohorts?${query}`,
      )
    },
  },
  opportunities: {
    listDealers: () => opportunityRepository.listDealers(),
    dashboard: (dealerId: string) => opportunityRepository.dashboard(dealerId),
    list: (
      dealerId: string,
      includeArchived?: boolean,
      filters?: import('../domain/contact/record-scope').RecordFilters,
    ) => opportunityRepository.list(dealerId, includeArchived, filters),
    stages: (dealerId: string) => opportunityRepository.stages(dealerId),
    saveStages: (
      dealerId: string,
      stages: import('../domain/opportunity/opportunity').OpportunityStageConfig[],
    ) => opportunityRepository.saveStages(dealerId, stages),
    activity: (dealerId: string, id: string) => opportunityRepository.activity(dealerId, id),
    create: (input: import('../domain/opportunity/opportunity').OpportunityInput) =>
      opportunityRepository.create(input),
    update: (
      dealerId: string,
      id: string,
      input: {
        stage?: import('../domain/opportunity/opportunity').OpportunityStage
        assignedUserId?: string | null
        nextAction?: string | null
        nextActionAt?: string | null
        notes?: string | null
        archived?: boolean
      },
    ) => opportunityRepository.update(dealerId, id, input),
  },
  appointments: {
    availability: (dealerId: string) => appointmentRepository.availability(dealerId),
    saveAvailability: (
      dealerId: string,
      availability: import('../domain/appointment/appointment').AvailabilityEntry[],
    ) => appointmentRepository.saveAvailability(dealerId, availability),
    list: (dealerId: string, from: Date, to: Date) =>
      appointmentRepository.list(dealerId, from, to),
    create: (input: import('../domain/appointment/appointment').AppointmentInput) =>
      appointmentRepository.create(input),
    update: (
      dealerId: string,
      id: string,
      input: Parameters<typeof appointmentRepository.update>[2],
    ) => appointmentRepository.update(dealerId, id, input),
    recordEvidence: (dealerId: string, id: string, kind: 'arrival' | 'sale', reference: string) =>
      appointmentRepository.recordEvidence(dealerId, id, kind, reference),
  },
  automationWorkflows: {
    list: (dealerId: string) => automationWorkflowRepository.list(dealerId),
    listFolders: (dealerId: string) => automationWorkflowRepository.listFolders(dealerId),
    createFolder: (dealerId: string, name: string) =>
      automationWorkflowRepository.createFolder(dealerId, name),
    moveToFolder: (dealerId: string, workflowId: string, folderId: string | null) =>
      automationWorkflowRepository.moveToFolder(dealerId, workflowId, folderId),
    get: (dealerId: string, id: string) => automationWorkflowRepository.get(dealerId, id),
    create: (
      dealerId: string,
      name: string,
      definition?: import('../domain/automation/workflow').WorkflowDefinition,
    ) => automationWorkflowRepository.create(dealerId, name, definition),
    generateWorkflow: (dealerId: string, prompt: string, confirmExternalProcessing: boolean) =>
      automationWorkflowRepository.generateWorkflow(dealerId, prompt, confirmExternalProcessing),
    saveDraft: (
      dealerId: string,
      workflow: import('../domain/automation/workflow').WorkflowRecord,
      name: string,
      definition: import('../domain/automation/workflow').WorkflowDefinition,
    ) => automationWorkflowRepository.saveDraft(dealerId, workflow, name, definition),
    publish: (dealerId: string, workflow: import('../domain/automation/workflow').WorkflowRecord) =>
      automationWorkflowRepository.publish(dealerId, workflow),
    listRuns: (dealerId: string, workflowId: string) =>
      automationWorkflowRepository.listRuns(dealerId, workflowId),
    listWebhookDeliveries: (dealerId: string) =>
      automationWorkflowRepository.listWebhookDeliveries(dealerId),
    getWebhookSettings: (dealerId: string) =>
      automationWorkflowRepository.getWebhookSettings(dealerId),
    saveWebhookSettings: (
      dealerId: string,
      settings: import('../domain/automation/workflow').AutomationWebhookSettingsUpdate,
    ) => automationWorkflowRepository.saveWebhookSettings(dealerId, settings),
    getCrmInboundWebhookSettings: (dealerId: string) =>
      automationWorkflowRepository.getCrmInboundWebhookSettings(dealerId),
    saveCrmInboundWebhookSettings: (
      dealerId: string,
      settings: import('../domain/automation/workflow').CrmInboundWebhookSettingsUpdate,
    ) => automationWorkflowRepository.saveCrmInboundWebhookSettings(dealerId, settings),
    runLocalTest: (
      dealerId: string,
      workflowId: string,
      eventType: import('../domain/automation/workflow').AutomationLocalTestEvent,
      requestKey: string,
    ) => automationWorkflowRepository.runLocalTest(dealerId, workflowId, eventType, requestKey),
    cancelRun: (dealerId: string, runId: string) =>
      automationWorkflowRepository.cancelRun(dealerId, runId),
    retryRun: (dealerId: string, runId: string) =>
      automationWorkflowRepository.retryRun(dealerId, runId),
    replayRun: (dealerId: string, runId: string, requestKey: string) =>
      automationWorkflowRepository.replayRun(dealerId, runId, requestKey),
    retryDelivery: (dealerId: string, deliveryId: string) =>
      automationWorkflowRepository.retryDelivery(dealerId, deliveryId),
    resolveDelivery: (dealerId: string, deliveryId: string) =>
      automationWorkflowRepository.resolveDelivery(dealerId, deliveryId),
  },
  tasks: {
    list: (
      dealerId: string,
      status: import('../domain/task/task').TaskStatus | 'all' = 'all',
      filters?: import('../domain/contact/record-scope').RecordFilters,
    ) => taskRepository.list(dealerId, status, filters),
    updateStatus: (
      dealerId: string,
      taskId: string,
      status: import('../domain/task/task').TaskStatus,
    ) => taskRepository.updateStatus(dealerId, taskId, status),
  },
  notifications: {
    list: () => notificationRepository.list(),
    markRead: (notification: import('../domain/notification/notification').NotificationRecord) =>
      notificationRepository.markRead(notification),
  },
  conversationAgents: {
    context: (dealerId: string, conversationId: string) =>
      conversationAgentRepository.context(dealerId, conversationId),
    control: (
      dealerId: string,
      conversationId: string,
      mode: 'assisted' | 'human',
      revision: number,
    ) => conversationAgentRepository.control(dealerId, conversationId, mode, revision),
    models: (dealerId: string) => conversationAgentRepository.models(dealerId),
    list: (dealerId: string) => conversationAgentRepository.list(dealerId),
    save: (
      input: import('../domain/conversation-agent/conversation-agent').ConversationAgentInput,
      agentId?: string,
    ) => conversationAgentRepository.save(input, agentId),
    draft: (dealerId: string, agentId: string, conversationId: string) =>
      conversationAgentRepository.draft(dealerId, agentId, conversationId),
    inventoryProposal: (
      dealerId: string,
      agentId: string,
      conversationId: string,
      criteria: import('../infrastructure/conversation-agents/http-conversation-agent-repository').InventoryProposalCriteria,
    ) => conversationAgentRepository.inventoryProposal(dealerId, agentId, conversationId, criteria),
  },
}
