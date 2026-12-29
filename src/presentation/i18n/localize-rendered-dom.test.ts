// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { localizeRenderedDom } from './localize-rendered-dom'

describe('localización de vistas del CRM', () => {
  it('preserves user content and textarea values when matching a UI translation', () => {
    const root = document.createElement('main')
    root.innerHTML =
      '<h1>Inventario</h1><span translate="no">Nuevo</span><p data-ui-content>Guardar</p><textarea>Cancelar</textarea><button>Actualizar resultados</button>'
    localizeRenderedDom(root, 'en', new WeakMap(), new WeakMap())
    expect(root.querySelector('h1')?.textContent).toBe('Inventory')
    expect(root.querySelector('[translate=no]')?.textContent).toBe('Nuevo')
    expect(root.querySelector('[data-ui-content]')?.textContent).toBe('Guardar')
    expect(root.querySelector('textarea')?.value).toBe('Cancelar')
    expect(root.querySelector('button')?.textContent).toBe('Refresh results')
  })
  it('never translates incoming messages, outgoing messages or drafts in either direction', () => {
    const root = document.createElement('main')
    root.innerHTML =
      '<h1>Inventario</h1><article class="inbound"><p translate="no">Nuevo</p></article><article class="outbound"><p translate="no">Cancelar</p></article><textarea>Guardar</textarea>'
    const texts = new WeakMap<Text, { source: string; output: string }>()
    const attributes = new WeakMap<Element, Map<string, { source: string; output: string }>>()
    for (const language of ['en', 'es', 'en'] as const) {
      localizeRenderedDom(root, language, texts, attributes)
      expect(root.querySelector('.inbound p')?.textContent).toBe('Nuevo')
      expect(root.querySelector('.outbound p')?.textContent).toBe('Cancelar')
      expect(root.querySelector('textarea')?.value).toBe('Guardar')
      expect(root.querySelector('h1')?.textContent).toBe(
        language === 'en' ? 'Inventory' : 'Inventario',
      )
    }
  })
  it('traduce texto, atributos y contenido añadido, y restaura el español', () => {
    const root = document.createElement('main')
    root.innerHTML =
      '<h1>Contactos</h1><input aria-label="Buscar contactos" placeholder="Buscar contactos">'
    const textSources = new WeakMap<Text, { source: string; output: string }>()
    const attributeSources = new WeakMap<Element, Map<string, { source: string; output: string }>>()

    localizeRenderedDom(root, 'en', textSources, attributeSources)
    expect(root.querySelector('h1')?.textContent).toBe('Contacts')
    expect(root.querySelector('input')?.getAttribute('aria-label')).toBe('Search contacts')
    expect(root.querySelector('input')?.getAttribute('placeholder')).toBe('Search contacts')

    const heading = document.createElement('h2')
    heading.textContent = 'Nueva oportunidad'
    root.append(heading)
    localizeRenderedDom(root, 'en', textSources, attributeSources)
    expect(heading.textContent).toBe('New opportunity')

    localizeRenderedDom(root, 'es', textSources, attributeSources)
    expect(root.querySelector('h1')?.textContent).toBe('Contactos')
    expect(root.querySelector('input')?.getAttribute('placeholder')).toBe('Buscar contactos')
    expect(heading.textContent).toBe('Nueva oportunidad')
  })

  it('traduce el nuevo panel global del simulador Meta al inglés', () => {
    const root = document.createElement('main')
    root.innerHTML =
      '<h2>Meta API · Simulador</h2><p>Sin conexión externa</p><button>Ejecutar prueba local</button>'
    localizeRenderedDom(root, 'en', new WeakMap(), new WeakMap())
    expect(root.textContent).toContain('Meta API · Simulator')
    expect(root.textContent).toContain('No external connection')
    expect(root.textContent).toContain('Run local test')
  })

  it('mantiene explícitas en inglés las fuentes y etapas de APX-06', () => {
    const root = document.createElement('main')
    root.innerHTML =
      '<h1>Visitas</h1><p>Citas, llegadas y ventas son hechos distintos.</p><button>Reprogramar</button><span>Venta sin folio DMS</span><small>Fuentes vigentes</small>'
    localizeRenderedDom(root, 'en', new WeakMap(), new WeakMap())
    expect(root.textContent).toContain('Visits')
    expect(root.textContent).toContain('Appointments, arrivals, and sales are separate facts.')
    expect(root.textContent).toContain('Reschedule')
    expect(root.textContent).toContain('Sale has no DMS record')
    expect(root.textContent).toContain('Current sources')
  })
})
