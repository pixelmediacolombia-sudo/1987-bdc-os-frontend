export type ProposalCriteria = { requested: string; alternatives: string; budget: string; condition: string }

// Extract explicit buyer statements only. Missing criteria remain editable in review.
export function readProposalCriteria(messages: readonly { direction: string; content: string }[]): ProposalCriteria {
  const result = { requested: '', alternatives: '', budget: '', condition: '' }
  for (const message of messages) {
    if (message.direction !== 'inbound') continue
    for (const part of message.content.split(/[;\n!?]+|\.(?!\d)|,(?=\s*(?:presupuesto|acepto|alternativas|condición|inicial))/i)) {
      const phrase = part.trim()
      const vehicle = /^(?:busco|estoy buscando|modelo solicitado\s*:)\s*(?:(?:un|una)\s+)?([\p{L}\d -]{2,60})$/iu.exec(phrase)
      if (vehicle) result.requested = vehicle[1].trim()
      const alternatives = /^(?:también acepto|acepto|alternativas\s*:)\s+([\p{L}\d, -]{2,120})$/iu.exec(phrase)
      if (alternatives) result.alternatives = alternatives[1].replace(/\s+(?:o|y)\s+/gi, ', ')
      const budget = /^(?:mi\s+)?presupuesto total\s*(?:es de|es|de|:)?\s*(?:hasta\s+)?(?:USD\s*|\$\s*)?(\d{1,3}(?:,\d{3})+|\d+)\s*(?:USD|dólares)?$/iu.exec(phrase)
      if (budget) result.budget = budget[1].replaceAll(',', '')
      if (/^(?:condición:\s*)?(usado|nuevo)$/i.test(phrase)) result.condition = /usado/i.test(phrase) ? 'used' : 'new'
    }
  }
  return result
}
