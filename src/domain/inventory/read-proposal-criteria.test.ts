import { expect, it } from 'vitest'
import { readProposalCriteria } from './read-proposal-criteria'

it('keeps the total budget separate from a declared down payment in Spanish', () => {
  expect(
    readProposalCriteria([
      {
        direction: 'inbound',
        content:
          'Busco Toyota RAV4; acepto Mazda CX-5 y Honda CR-V; presupuesto total USD 22000; usado; inicial USD 2000',
      },
    ]),
  ).toEqual({
    requested: 'Toyota RAV4',
    alternatives: 'Mazda CX-5, Honda CR-V',
    budget: '22000',
    condition: 'used',
  })
})
it('reads explicit English preferences without treating staff offers as buyer consent', () => {
  expect(
    readProposalCriteria([
      { direction: 'outbound', content: 'I want Ferrari; total budget USD 90000' },
      {
        direction: 'inbound',
        content:
          'I am looking for a Toyota RAV4; I also accept Mazda CX-5 or Honda CR-V; my total budget is USD 22,000; used; down payment USD 2,000',
      },
    ]),
  ).toEqual({
    requested: 'Toyota RAV4',
    alternatives: 'Mazda CX-5, Honda CR-V',
    budget: '22000',
    condition: 'used',
  })
})
it('does not invent a total budget from the down payment or fill absent preferences', () => {
  expect(
    readProposalCriteria([{ direction: 'inbound', content: 'I have $2,000 for the down payment' }]),
  ).toEqual({ requested: '', alternatives: '', budget: '', condition: '' })
})
