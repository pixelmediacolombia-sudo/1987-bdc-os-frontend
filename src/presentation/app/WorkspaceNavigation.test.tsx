// @vitest-environment jsdom
import { useState } from 'react'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it } from 'vitest'
import {
  WorkspaceNavigationProvider,
  useUnsavedWorkspaceChanges,
  useWorkspaceNavigation,
} from './WorkspaceNavigation'

afterEach(cleanup)

function Form({ busy = false }: { busy?: boolean }) {
  const [value, setValue] = useState(''),
    [destination, setDestination] = useState('Formulario')
  const { request } = useWorkspaceNavigation()
  useUnsavedWorkspaceChanges({
    dirty: Boolean(value),
    busy,
    label: 'SofIA',
    discard: () => setValue(''),
  })
  return (
    <>
      <p>{destination}</p>
      <label>
        Texto
        <input value={value} onChange={(event) => setValue(event.target.value)} />
      </label>
      <button onClick={() => request(() => setDestination('Políticas'))}>Navegar</button>
    </>
  )
}
it('keeps changes on cancel, traps focus, and discards only when confirmed', async () => {
  const user = userEvent.setup()
  render(
    <WorkspaceNavigationProvider>
      <Form />
    </WorkspaceNavigationProvider>,
  )
  await user.type(screen.getByLabelText('Texto'), 'Borrador QA')
  await user.click(screen.getByRole('button', { name: 'Navegar' }))
  const dialog = screen.getByRole('alertdialog', { name: 'Cambios sin guardar' })
  expect(document.activeElement).toBe(
    within(dialog).getByRole('button', { name: 'Permanecer aquí' }),
  )
  await user.tab({ shift: true })
  expect(document.activeElement).toBe(
    within(dialog).getByRole('button', { name: 'Descartar y continuar' }),
  )
  await user.keyboard('{Escape}')
  expect(screen.queryByRole('alertdialog')).toBeNull()
  expect(screen.getByLabelText('Texto')).toHaveProperty('value', 'Borrador QA')
  await user.click(screen.getByRole('button', { name: 'Navegar' }))
  await user.click(screen.getByRole('button', { name: 'Descartar y continuar' }))
  expect(screen.getByText('Políticas')).toBeTruthy()
  expect(screen.getByLabelText('Texto')).toHaveProperty('value', '')
})
it('blocks leaving during a request and registers beforeunload only for pending work', async () => {
  const user = userEvent.setup()
  const view = render(
    <WorkspaceNavigationProvider>
      <Form busy />
    </WorkspaceNavigationProvider>,
  )
  await user.click(screen.getByRole('button', { name: 'Navegar' }))
  expect(screen.getByRole('alertdialog', { name: 'Operación en curso' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Descartar y continuar' })).toBeNull()
  const blocked = new Event('beforeunload', { cancelable: true })
  window.dispatchEvent(blocked)
  expect(blocked.defaultPrevented).toBe(true)
  view.unmount()
  const clean = new Event('beforeunload', { cancelable: true })
  window.dispatchEvent(clean)
  expect(clean.defaultPrevented).toBe(false)
})
