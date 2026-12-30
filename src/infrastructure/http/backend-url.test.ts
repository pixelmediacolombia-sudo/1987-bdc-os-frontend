import { afterEach, expect, it, vi } from 'vitest'
import { backendBasePath, backendUrl } from './backend-url'
import { HttpClient } from './http-client'

afterEach(() => {
  window.history.replaceState(null, '', '/')
})

it('sends the public subpath login to the API root with the session cookie enabled', async () => {
  window.history.replaceState(null, '', '/hgs-apex/?invite=example')
  const request = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ authenticated: true }),
  })
  await new HttpClient(backendBasePath(), request).post('/auth/login', {
    email: 'qa@example.test',
    password: 'synthetic',
  })
  expect(request).toHaveBeenCalledWith(
    '/auth/login',
    expect.objectContaining({ credentials: 'include', method: 'POST' }),
  )
})

it('retains the legacy local entry point without matching similarly named paths', () => {
  expect(backendBasePath('/')).toBe('/backend')
  expect(backendBasePath('/hgs-apex-other')).toBe('/backend')
  expect(backendBasePath('/hgs-apex')).toBe('')
})

it('keeps private media and Meta authorization on the public API origin', () => {
  window.history.replaceState(null, '', '/hgs-apex/')
  expect(backendUrl('/backend/auth/contacts/aaa/messages/bbb/attachments/0?dealerId=ccc')).toBe(
    '/auth/contacts/aaa/messages/bbb/attachments/0?dealerId=ccc',
  )
  expect(backendUrl('/auth/admin/dealers/aaa/meta/connect')).toBe(
    '/auth/admin/dealers/aaa/meta/connect',
  )
  window.history.replaceState(null, '', '/')
  expect(backendUrl('/backend/auth/session')).toBe('/backend/auth/session')
})
