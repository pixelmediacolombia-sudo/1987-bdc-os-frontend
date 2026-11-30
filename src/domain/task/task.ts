export type TaskStatus = 'open' | 'in_progress' | 'completed' | 'cancelled'
export type TaskRecord = {
  id: string
  dealerId: string
  contactId: string | null
  contactName: string | null
  sourceEntityType: 'contact' | 'conversation' | 'opportunity' | 'appointment'
  sourceEntityId: string
  title: string
  description: string | null
  status: TaskStatus
  assignedUserId: string | null
  assignedUserName: string | null
  dueAt: string | null
  createdAt: string
  updatedAt: string
  completedAt: string | null
}
