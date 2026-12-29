// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ApiTokensPanel from './ApiTokensPanel'

const response = (payload: unknown, status = 200) => ({
  ok: status < 400,
  status,
  json: async () => payload,
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  Reflect.deleteProperty(navigator, 'clipboard')
})

describe('gestión de tokens API del asesor', () => {
  it('guía la creación, explica los scopes, permite copiar una vez y elimina al revocar', async () => {
    const user = userEvent.setup()
    let tokens: Array<Record<string, unknown>> = []
    let issuedScopes: unknown[] = []
    const secret = 'hgs_synthetic_secret_that_is_only_shown_once'
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.includes('/auth/api-tokens?')) return response({ tokens })
      if (url.endsWith('/auth/api-tokens') && init?.method === 'POST') {
        const body = JSON.parse(String(init.body)) as { name: string; scopes: unknown[] }
        issuedScopes = body.scopes
        tokens = [
          {
            id: 'token-1',
            name: body.name,
            prefix: secret.slice(0, 12),
            scopes: body.scopes,
            createdAt: new Date().toISOString(),
            lastUsedAt: null,
            expiresAt: new Date(Date.now() + 86400000).toISOString(),
            status: 'active',
          },
        ]
        return response(
          {
            token: {
              id: 'token-1',
              name: body.name,
              prefix: secret.slice(0, 12),
              scopes: body.scopes,
              expiresAt: new Date().toISOString(),
            },
            secret,
            warning: 'one time',
          },
          201,
        )
      }
      if (url.includes('/auth/api-tokens/token-1') && init?.method === 'DELETE') {
        tokens = tokens.filter((token) => token.id !== 'token-1')
        return { ok: true, status: 204, json: async () => ({}) }
      }
      return response({ error: `Unexpected request ${url}` }, 404)
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<ApiTokensPanel dealerId="dealer-1" language="es" />)

    await screen.findByText('Aún no has creado tokens API.')
    await user.click(screen.getByRole('button', { name: 'Crear token' }))
    expect(screen.getByRole('heading', { name: 'Ponle nombre al token' })).toBeTruthy()
    await user.type(screen.getByLabelText('Nombre del token'), 'Integración de reportes')
    await user.click(screen.getByRole('button', { name: 'Continuar' }))
    expect(
      (screen.getByRole('checkbox', { name: /Leer contactos/ }) as HTMLInputElement).checked,
    ).toBe(false)
    expect(screen.getByText('Consulta métricas e informes de contactos del dealer.')).toBeTruthy()
    await user.click(screen.getByRole('checkbox', { name: /Leer contactos/ }))
    await user.click(screen.getByRole('checkbox', { name: /Leer reportes/ }))
    await user.click(screen.getByRole('button', { name: 'Crear token' }))

    expect(await screen.findByText(secret)).toBeTruthy()
    expect(issuedScopes).toEqual(['contacts:read', 'reports:read'])
    expect(await screen.findByText('Integración de reportes')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Copiar token' }))
    expect(writeText).toHaveBeenCalledWith(secret)
    expect(await screen.findByText('Token copiado al portapapeles.')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Cerrar' }))
    expect(screen.queryByText(secret)).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Revocar' }))
    expect(screen.getByRole('alertdialog')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Revocar y eliminar' }))
    expect(await screen.findByText('Aún no has creado tokens API.')).toBeTruthy()
    expect(screen.queryByText('Integración de reportes')).toBeNull()
    expect(fetchMock).toHaveBeenCalledWith(
      '/backend/auth/api-tokens/token-1?dealerId=dealer-1',
      expect.objectContaining({ method: 'DELETE' }),
    )
  })

  it('exige seleccionar un scope antes de emitir', async () => {
    const user = userEvent.setup()
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => response({ tokens: [] })),
    )
    render(<ApiTokensPanel dealerId="dealer-1" language="en" />)
    await screen.findByText('No API tokens have been created.')
    await user.click(screen.getByRole('button', { name: 'Create token' }))
    await user.type(screen.getByLabelText('Token name'), 'No permission')
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    await user.click(screen.getByRole('button', { name: 'Create token' }))
    expect((await screen.findByRole('alert')).textContent).toContain('Select at least one scope')
  })

  it('explica que contacts:write solo crea y actualiza contactos', async () => {
    const user = userEvent.setup()
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => response({ tokens: [] })),
    )
    render(<ApiTokensPanel dealerId="dealer-1" language="en" />)
    await screen.findByText('No API tokens have been created.')
    await user.click(screen.getByRole('button', { name: 'Create token' }))
    await user.type(screen.getByLabelText('Token name'), 'Contact sync')
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    expect(screen.getByRole('checkbox', { name: /Create and update contacts/ })).toBeTruthy()
    expect(
      screen.getByText(
        'Create and update name, phone, email, and preferred language. It cannot delete contacts or change consent.',
      ),
    ).toBeTruthy()
    expect(screen.getByText(/cannot delete records, change consent, or send messages/)).toBeTruthy()
  })

  it('confirma la rotación, reemplaza el token y muestra el secreto nuevo una sola vez', async () => {
    const user = userEvent.setup()
    const rotatedSecret = 'hgs_rotated_synthetic_secret'
    const oldToken = {
      id: 'token-1',
      name: 'Contact sync',
      prefix: 'hgs_oldtoken',
      scopes: ['contacts:read'],
      createdAt: new Date().toISOString(),
      lastUsedAt: null,
      expiresAt: new Date(Date.now() + 86400000).toISOString(),
      status: 'active',
    }
    let tokens: Array<Record<string, unknown>> = [oldToken]
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.includes('/auth/api-tokens?')) return response({ tokens })
      if (url.endsWith('/token-1/rotate?dealerId=dealer-1') && init?.method === 'POST') {
        const replacement = { ...oldToken, id: 'token-2', prefix: rotatedSecret.slice(0, 12) }
        tokens = [replacement]
        return response(
          {
            token: {
              id: replacement.id,
              name: replacement.name,
              prefix: replacement.prefix,
              scopes: replacement.scopes,
              expiresAt: replacement.expiresAt,
            },
            secret: rotatedSecret,
            warning: 'one time',
          },
          201,
        )
      }
      return response({ error: `Unexpected request ${url}` }, 404)
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<ApiTokensPanel dealerId="dealer-1" language="es" />)

    await screen.findByText('Contact sync')
    await user.click(screen.getByRole('button', { name: 'Rotar' }))
    expect(screen.getByRole('alertdialog')).toBeTruthy()
    expect(screen.getByText(/dejará de funcionar de inmediato/)).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Reemplazar token' }))

    expect(await screen.findByRole('heading', { name: 'Copia ahora tu token nuevo' })).toBeTruthy()
    expect(await screen.findByText(rotatedSecret)).toBeTruthy()
    expect(await screen.findByText('Contact sync')).toBeTruthy()
    expect(fetchMock).toHaveBeenCalledWith(
      '/backend/auth/api-tokens/token-1/rotate?dealerId=dealer-1',
      expect.objectContaining({ method: 'POST' }),
    )
  })
})
