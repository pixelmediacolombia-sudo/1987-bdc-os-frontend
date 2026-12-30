// @vitest-environment jsdom
import { act, cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { appServices } from '../../../core/container'
import type {
  CaptureDetails,
  CaptureInventory,
  CapturePreview,
} from '../../../domain/dealer/capture-migration'
import CaptureMigrationPanel from './CaptureMigrationPanel'

vi.mock('../../app/WorkspaceNavigation', () => ({ useUnsavedWorkspaceChanges: vi.fn() }))

const bundle: CaptureInventory = {
  schema: 'hgs_capture_qa_v1',
  scope: 'qa_only',
  tenantId: 'qa',
  locationId: 'qa-g09-unit',
  locationName: 'APX-G09 QA local',
  assets: [
    {
      id: 'form-1',
      name: 'Formulario QA',
      kind: 'form',
      inUse: true,
      sourceUrl: 'https://ghl-qa.invalid/form',
      alternativeUrl: 'https://hgs-qa.invalid/form',
      formId: null,
      fields: [
        {
          key: 'name',
          target: 'fullName',
          label: 'Nombre QA',
          required: true,
          alternativeRequired: true,
        },
        {
          key: 'email',
          target: 'email',
          label: 'Correo QA',
          required: true,
          alternativeRequired: true,
        },
      ],
      consent: {
        processingText: 'Acepto tratamiento QA',
        marketingText: 'Acepto marketing QA opcional',
        policyUrl: 'https://qa.invalid/privacy',
        alternativeProcessingText: 'Acepto tratamiento QA',
        alternativeMarketingText: 'Acepto marketing QA opcional',
        alternativePolicyUrl: 'https://qa.invalid/privacy',
      },
    },
  ],
}
const preview: CapturePreview = {
  bundle,
  checksum: 'a'.repeat(64),
  canRegister: true,
  issues: [],
  forms: 1,
  pages: 0,
  activeAssets: 1,
  previousId: null,
  externalActions: 0,
}
const details: CaptureDetails = {
  ...preview,
  id: 'batch-1',
  locationId: bundle.locationId,
  locationName: bundle.locationName,
  owner: 'ghl',
  version: 0,
  createdAt: '2026-12-30T17:00:00Z',
  deliveryEnabled: false,
  scope: 'qa_only',
  bundle,
  captures: [],
  history: [],
  missingAssets: ['form-1'],
  recentLimit: 50,
}

beforeAll(() => {
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    configurable: true,
    value() {},
  })
  Object.defineProperty(HTMLDialogElement.prototype, 'close', { configurable: true, value() {} })
})

beforeEach(() => {
  vi.spyOn(HTMLDialogElement.prototype, 'showModal').mockImplementation(function (
    this: HTMLDialogElement,
  ) {
    this.setAttribute('open', '')
  })
  vi.spyOn(HTMLDialogElement.prototype, 'close').mockImplementation(function (
    this: HTMLDialogElement,
  ) {
    this.removeAttribute('open')
  })
  vi.spyOn(appServices.captureMigrations, 'list').mockResolvedValue({
    items: [details],
    canManage: false,
  })
  vi.spyOn(appServices.captureMigrations, 'details').mockResolvedValue(details)
  vi.spyOn(appServices.captureMigrations, 'demo').mockResolvedValue({ bundle })
  vi.spyOn(appServices.captureMigrations, 'preview').mockResolvedValue(preview)
  vi.spyOn(appServices.captureMigrations, 'register').mockResolvedValue({
    id: details.id,
    reused: false,
  })
  vi.spyOn(appServices.captureMigrations, 'rehearse').mockResolvedValue({
    id: 'capture-1',
    contactId: 'contact-1',
    reused: false,
  })
  vi.spyOn(appServices.captureMigrations, 'select').mockResolvedValue({
    id: 'history-1',
    version: 1,
    reused: false,
  })
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

it('lets the manager inspect inventory and consent without any write controls', async () => {
  const user = userEvent.setup()
  render(<CaptureMigrationPanel dealerId="qa" />)
  await user.click(await screen.findByRole('button', { name: 'Ver inventario' }))
  expect(await screen.findByText('fullName', { exact: false })).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Preparar ejemplo QA' })).toBeNull()
  expect(screen.queryByRole('form', { name: 'Ensayo de captura QA' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Preparar alternativa QA' })).toBeNull()
})
it('requires preview and explicit confirmation before registering, and preserves error context for retry', async () => {
  vi.mocked(appServices.captureMigrations.list).mockResolvedValue({ items: [], canManage: true })
  vi.mocked(appServices.captureMigrations.register).mockRejectedValueOnce(
    new Error('Inventario cambiado; revisar.'),
  )
  const user = userEvent.setup()
  render(<CaptureMigrationPanel dealerId="qa" />)
  await user.click(await screen.findByRole('button', { name: 'Preparar ejemplo QA' }))
  await user.click(screen.getByRole('button', { name: 'Validar inventario' }))
  await user.click(await screen.findByRole('button', { name: 'Revisar registro QA' }))
  const dialog = screen.getByRole('dialog')
  const confirm = within(dialog).getByRole('button', { name: 'Confirmar operación QA' })
  expect((confirm as HTMLButtonElement).disabled).toBe(true)
  expect(appServices.captureMigrations.register).not.toHaveBeenCalled()
  await user.click(within(dialog).getByRole('checkbox'))
  await user.click(confirm)
  expect((await within(dialog).findByRole('alert')).textContent).toContain('Inventario cambiado')
  await user.click(confirm)
  expect(await screen.findByText(/Operación QA registrada/)).toBeTruthy()
  expect(appServices.captureMigrations.register).toHaveBeenCalledTimes(2)
})
it('blocks preparation for missing assets and does not turn optional marketing on during a capture', async () => {
  vi.mocked(appServices.captureMigrations.list).mockResolvedValue({
    items: [details],
    canManage: true,
  })
  const user = userEvent.setup()
  render(<CaptureMigrationPanel dealerId="qa" />)
  await user.click(await screen.findByRole('button', { name: 'Ver inventario' }))
  const form = await screen.findByRole('form', { name: 'Ensayo de captura QA' })
  expect(
    (screen.getByRole('button', { name: 'Preparar alternativa QA' }) as HTMLButtonElement).disabled,
  ).toBe(true)
  await user.type(within(form).getByLabelText('Nombre QA'), 'Comprador QA')
  await user.type(within(form).getByLabelText('Correo QA'), 'buyer@example.test')
  await user.click(within(form).getByLabelText('Acepto tratamiento QA'))
  expect(
    (within(form).getByLabelText('Acepto marketing QA opcional') as HTMLInputElement).checked,
  ).toBe(false)
  await user.click(within(form).getByRole('button', { name: 'Registrar ensayo QA' }))
  expect(appServices.captureMigrations.rehearse).toHaveBeenCalledWith(
    'qa',
    details,
    expect.objectContaining({
      processingAccepted: true,
      marketingAccepted: false,
      values: { name: 'Comprador QA', email: 'buyer@example.test' },
    }),
  )
})
it('refreshes a stale selection without losing the draft and retries with the new version', async () => {
  vi.mocked(appServices.captureMigrations.list).mockResolvedValue({
    items: [details],
    canManage: true,
  })
  vi.mocked(appServices.captureMigrations.rehearse).mockRejectedValueOnce(
    new Error('La selección cambió.'),
  )
  const user = userEvent.setup()
  render(<CaptureMigrationPanel dealerId="qa" />)
  await user.click(await screen.findByRole('button', { name: 'Ver inventario' }))
  const form = await screen.findByRole('form', { name: 'Ensayo de captura QA' })
  await user.type(within(form).getByLabelText('Nombre QA'), 'Conservar borrador')
  await user.type(within(form).getByLabelText('Correo QA'), 'buyer@example.test')
  await user.click(within(form).getByLabelText('Acepto tratamiento QA'))
  await user.click(within(form).getByRole('button', { name: 'Registrar ensayo QA' }))
  expect((await screen.findByRole('alert')).textContent).toContain('selección cambió')
  expect((within(form).getByLabelText('Nombre QA') as HTMLInputElement).value).toBe(
    'Conservar borrador',
  )
  vi.mocked(appServices.captureMigrations.details).mockResolvedValue({ ...details, version: 1 })
  await user.click(screen.getByRole('button', { name: 'Actualizar inventario' }))
  expect((within(form).getByLabelText('Nombre QA') as HTMLInputElement).value).toBe(
    'Conservar borrador',
  )
  await user.click(within(form).getByRole('button', { name: 'Registrar ensayo QA' }))
  expect(appServices.captureMigrations.rehearse).toHaveBeenLastCalledWith(
    'qa',
    expect.objectContaining({ version: 1 }),
    expect.objectContaining({
      values: { name: 'Conservar borrador', email: 'buyer@example.test' },
    }),
  )
  await user.click(within(form).getByRole('button', { name: 'Limpiar borrador de captura' }))
  expect((within(form).getByLabelText('Nombre QA') as HTMLInputElement).value).toBe('')
  expect(appServices.captureMigrations.rehearse).toHaveBeenCalledTimes(2)
})
it('reports a recoverable load failure and ignores a late response from a previous dealer', async () => {
  let resolve: (value: { items: (typeof details)[]; canManage: boolean }) => void = () => {}
  vi.mocked(appServices.captureMigrations.list).mockReturnValueOnce(
    new Promise((done) => {
      resolve = done
    }),
  )
  const view = render(<CaptureMigrationPanel dealerId="qa" language="en" />)
  vi.mocked(appServices.captureMigrations.list).mockRejectedValueOnce(new Error('offline'))
  view.rerender(<CaptureMigrationPanel dealerId="other" language="en" />)
  expect((await screen.findByRole('alert')).textContent).toContain('Could not load')
  await act(async () => {
    resolve({ items: [details], canManage: true })
  })
  expect(screen.queryByRole('button', { name: 'Prepare QA sample' })).toBeNull()
  vi.mocked(appServices.captureMigrations.list).mockResolvedValue({ items: [], canManage: false })
  await userEvent.click(screen.getByRole('button', { name: 'Refresh inventory' }))
  expect(await screen.findByText('No forms or pages inventories yet.')).toBeTruthy()
})
