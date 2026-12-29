import { useCallback, useEffect, useRef, useState } from 'react'
import { appServices } from '../../../core/container'
import type { SofiaAssistanceContext } from '../../../domain/conversation-agent/conversation-agent'

export function useSofiaAssistance(dealerId: string, conversationId: string) {
  const [context, setContext] = useState<SofiaAssistanceContext | null>(null)
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const key = `${dealerId}:${conversationId}`
  const current = useRef(key)
  current.current = key
  const refresh = useCallback(async () => {
    if (!dealerId || !conversationId) return null
    const requested = `${dealerId}:${conversationId}`
    setLoading(true)
    setError('')
    try {
      const result = await appServices.conversationAgents.context(dealerId, conversationId)
      if (current.current !== requested) return null
      if (!result.context || result.context.conversationId !== conversationId)
        throw new Error('El contexto de SofIA no está disponible.')
      setContext((previous) =>
        previous?.conversationId === conversationId && previous.revision > result.context.revision
          ? previous
          : result.context,
      )
      return result.context
    } catch (cause) {
      if (current.current === requested) {
        setContext(null)
        setError(cause instanceof Error ? cause.message : 'No pudimos consultar SofIA.')
      }
      return null
    } finally {
      if (current.current === requested) setLoading(false)
    }
  }, [dealerId, conversationId])
  useEffect(() => {
    current.current = `${dealerId}:${conversationId}`
    setContext(null)
    setError('')
    setBusy(false)
    void refresh()
    return () => {
      current.current = ''
    }
  }, [refresh])
  const control = async (mode: 'assisted' | 'human') => {
    if (!context || busy) return
    const requested = key
    setBusy(true)
    setError('')
    try {
      const result = await appServices.conversationAgents.control(
        dealerId,
        conversationId,
        mode,
        context.revision,
      )
      if (current.current === requested) setContext(result.context)
    } catch (cause) {
      if (current.current === requested)
        setError(cause instanceof Error ? cause.message : 'No pudimos cambiar la atención.')
    } finally {
      if (current.current === requested) setBusy(false)
    }
  }
  return {
    context: context?.conversationId === conversationId ? context : null,
    loading,
    busy,
    error,
    refresh,
    control,
  }
}
