import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { chromium } from '@playwright/test'

const output = resolve(
  'output/pdf/HGS-CRM-diagnostico-integrado-seguridad-rendimiento-2026-12-16.pdf',
)
await mkdir(resolve('output/pdf'), { recursive: true })

const html = `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><style>
@page { size: A4; margin: 0; }
* { box-sizing: border-box; }
body { margin: 0; color: #183148; font: 10.5pt/1.45 Arial, Helvetica, sans-serif; background: white; }
.page { position: relative; width: 210mm; height: 297mm; padding: 19mm 18mm 18mm; break-after: page; overflow: hidden; }
.page:last-child { break-after: auto; }
.eyebrow { color: #247b83; font-size: 9pt; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; }
h1 { margin: 6mm 0 3mm; font-size: 24pt; line-height: 1.12; color: #10283f; }
h2 { margin: 7mm 0 2.5mm; font-size: 15pt; line-height: 1.15; color: #10283f; }
h3 { margin: 4.2mm 0 1.4mm; font-size: 11pt; line-height: 1.2; color: #17616b; }
p { margin: 0 0 3mm; }
.lead { font-size: 11.5pt; color: #3b5263; max-width: 165mm; }
.status { display: inline-block; padding: 2mm 3.5mm; border-radius: 1.5mm; color: #7f3d15; background: #fff0db; font-size: 9pt; font-weight: 700; }
.bar { width: 23mm; height: 1.2mm; background: #2b8b8e; margin: 5mm 0 6mm; }
.box { padding: 4mm 4.5mm; border-left: 1.3mm solid #2b8b8e; background: #eef7f7; margin: 4mm 0; }
.warn { border-color: #d99a3a; background: #fff7ea; }
table { border-collapse: collapse; width: 100%; margin: 3mm 0 5mm; font-size: 9.1pt; }
th { background: #153a51; color: white; text-align: left; padding: 2.5mm 2.2mm; font-weight: 700; }
td { border-bottom: 1px solid #d9e3e8; padding: 2.4mm 2.2mm; vertical-align: top; }
tr:nth-child(even) td { background: #f5f8fa; }
.small { font-size: 8.8pt; color: #5b6f7c; }
.kpirow { display: flex; gap: 3mm; margin: 5mm 0; }
.kpi { flex: 1; border: 1px solid #d9e3e8; border-radius: 2mm; padding: 3mm; }
.kpi strong { display: block; color: #17616b; font-size: 17pt; line-height: 1.1; }
.kpi span { font-size: 8.6pt; color: #566a78; }
ul,ol { margin: 2mm 0 4mm; padding-left: 5mm; }
li { margin: 1.5mm 0; }
.two { display: grid; grid-template-columns: 1fr 1fr; gap: 6mm; }
.two > div { min-width: 0; }
.footer { position: absolute; left: 18mm; right: 18mm; bottom: 10mm; padding-top: 2mm; border-top: 1px solid #d9e3e8; color: #7c8b95; font-size: 8pt; display: flex; justify-content: space-between; }
</style></head><body>
<section class="page">
  <div class="eyebrow">HGS CRM / informe de QA / 16 dic 2026</div>
  <h1>Seguridad y rendimiento<br>deben aprobar juntos</h1>
  <div class="status">ESTADO GENERAL: PENDIENTE</div>
  <div class="bar"></div>
  <p class="lead">Los controles de seguridad local ejecutados pasaron. Las dos corridas largas con el backend nuevo fallaron; la corrida larga con el anterior pasó. Una mejora de un área no aprueba el conjunto.</p>
  <div class="kpirow">
    <div class="kpi"><strong>7/7</strong><span>matriz RLS sintética</span></div>
    <div class="kpi"><strong>50/50</strong><span>E2E frontend ordinario</span></div>
    <div class="kpi"><strong>2/2</strong><span>corridas largas fallidas con backend nuevo</span></div>
  </div>
  <h2>Resultados medidos</h2>
  <table><thead><tr><th>Prueba</th><th>p95 global</th><th>Errores</th><th>Descartes</th><th>Decisión</th></tr></thead><tbody>
    <tr><td>15 dic - host reservado</td><td>336 ms</td><td>0</td><td>0</td><td>Pasó con imágenes y datos de ese día</td></tr>
    <tr><td>16 dic - nueva combinación, primera</td><td>953 ms</td><td>0</td><td>13</td><td>Falló</td></tr>
    <tr><td>16 dic - digest final, repetición</td><td>747 ms</td><td>0</td><td>0</td><td>Falló 9 rutas interactivas</td></tr>
    <tr><td>16 dic - backend anterior, misma PostgreSQL</td><td>225 ms</td><td>0</td><td>0</td><td>Pasó todos los umbrales</td></tr>
  </tbody></table>
  <div class="box warn"><strong>Interpretación:</strong> el p95 global no es el único criterio. Cada ruta interactiva debe quedar por debajo de 500 ms; la segunda corrida excedió ese límite en nueve rutas. El estado de seguridad también sigue pendiente por alertas y pruebas sin cerrar.</div>
  <h2>Recomendación de QA</h2>
  <p>Conservar la protección de descarga de medios en el código. No promover las imágenes nuevas ni declarar aprobada la ciberseguridad. Priorizar la diferencia entre backend anterior y nuevo durante tres minutos: con la misma PostgreSQL parcheada, el anterior pasó y el nuevo falló. Después ejecutar seguridad y carga sobre el mismo digest corregido.</p>
  <div class="footer"><span>Solo entorno local con datos sintéticos. Producción no probada.</span><span>1 / 3</span></div>
</section>
<section class="page">
  <div class="eyebrow">Diagnóstico / evidencia y límites</div>
  <h1>Qué sabemos hoy</h1>
  <div class="bar"></div>
  <h2>La prueba corta ocultó el fallo sostenido</h2>
  <p>Con la misma base PostgreSQL parcheada y el host reservado, tres ensayos A-B-A de 30 s a 35 iteraciones/s dieron estos resultados. Todos tuvieron cero errores y cero descartes.</p>
  <table><thead><tr><th>Backend</th><th>Respuestas</th><th>p95 global</th></tr></thead><tbody>
    <tr><td>Nuevo - primera</td><td>1.151</td><td>154 ms</td></tr>
    <tr><td>Anterior</td><td>1.150</td><td>282 ms</td></tr>
    <tr><td>Nuevo - segunda</td><td>1.151</td><td>159 ms</td></tr>
  </tbody></table>
  <p>La descarga de medios está deshabilitada en esta pila. Los 30 s no prueban sostenibilidad. En tres minutos el backend anterior pasó con p95 global de <strong>225 ms</strong> y todos los umbrales de ruta; el nuevo falló dos veces. Una corrida nueva presentó p95 por ventanas de 30 s de <strong>383, 285, 576, 1.049, 519 y 1.079 ms</strong>. Hay ráfagas tardías. La base creció entre ensayos, así que falta una comparación con instantánea fija.</p>
  <div class="two">
    <div><h3>Seguridad: lo que pasó</h3><ul><li>10 modificaciones entre dealers bloqueadas; 2 búsquedas SQL literales confinadas.</li><li>RLS 7/7; HTTP de 7 rutas, sesiones, tokens, CSRF, login y webhooks aprobado.</li><li>5 pruebas de medios en Linux: URL segura, límites y FFmpeg sin acceso de red del archivo hostil.</li><li>Backend: 344/368 en Windows y 345/368 en Linux, sin fallas; omisiones aún por clasificar.</li></ul></div>
    <div><h3>Seguridad: lo abierto</h3><ul><li>Bookworm final: 6 críticas y 120 altas en Scout.</li><li>Trixie candidata: 0 críticas y 10 altas; Mbed Crypto requiere clasificación.</li><li>PostgreSQL parcheado: 4 críticas y 37 altas en Scout; govulncheck no halló símbolos vulnerables alcanzables en el gosu exacto.</li><li>Faltan matriz de permisos completa, logs, colas prolongadas y E2E contra la candidata.</li></ul></div>
  </div>
  <div class="box"><strong>Primera variable a aislar:</strong> imagen/backend nuevos. El binario Node y las versiones principales de libc, OpenSSL, FFmpeg y Mbed Crypto coinciden entre imágenes. Comparar artefactos compilados, configuración, procesos y workers. Medir también base y host durante las ráfagas; las estadísticas SQL actuales son acumuladas.</div>
  <div class="footer"><span>La candidata Trixie y PostgreSQL parcheado siguen limitados a la pila sintética.</span><span>2 / 3</span></div>
</section>
<section class="page">
  <div class="eyebrow">Plan de prueba / criterio 100%</div>
  <h1>Cómo cerrar ambos frentes</h1>
  <div class="bar"></div>
  <h2>Orden recomendado</h2>
  <ol>
    <li><strong>Fijar la línea base.</strong> Respaldar y restaurar la misma base sintética antes de comparar; fijar dealers, mezcla, credenciales, host, configuración y digests. No correr escáneres o E2E durante la carga.</li>
    <li><strong>Aislar el backend nuevo.</strong> Comparar anterior/nuevo tres minutos completos con la misma instantánea. Verificar artefactos, dependencias, entorno y workers; Node y paquetes principales ya coinciden.</li>
    <li><strong>Medir la ráfaga.</strong> Sincronizar k6 con CPU, memoria, event loop, espera del pool, pg_stat_statements, bloqueos y colas. Comparar PostgreSQL anterior/parcheado si la causa sigue ambigua. Corregir el cuello medido, no la métrica.</li>
    <li><strong>Cerrar seguridad.</strong> Clasificar alertas aplicables, ejecutar todos los permisos/métodos, logs, recuperación de colas, medios y pruebas omitidas. Ejecutar E2E sobre la candidata local.</li>
    <li><strong>Revalidar la misma versión.</strong> Reconstruir la imagen final y repetir suites, matrices y dos corridas de carga completas, con el host reservado y colas drenadas.</li>
  </ol>
  <h2>Puerta de aceptación sin rebajas</h2>
  <table><thead><tr><th>Seguridad</th><th>Rendimiento</th></tr></thead><tbody>
    <tr><td>100% de casos aplicables aprobados; cero omisiones aplicables, cruces entre dealers o secretos expuestos.</td><td>Dos corridas de 35 solicitudes/s por 3 min sobre el mismo digest; 100% checks y cero errores/descartes.</td></tr>
    <tr><td>Cero alertas críticas/altas aplicables sin corregir o descartar con evidencia del binario/ruta real.</td><td>p95 por ruta: &lt;500 ms interactivo, &lt;1.000 ms escrituras/webhooks, &lt;2.000 ms reportes; colas drenadas.</td></tr>
  </tbody></table>
  <div class="box warn"><strong>Decisión hasta entonces:</strong> pendiente. No reducir umbrales, no aprobar seguridad con pruebas parciales y no usar un digest para seguridad y otro para rendimiento.</div>
  <p class="small">Detalle reproducible: docs/resultados-ciberseguridad-local-hgs-crm-2026-12-16.md, docs/backlog-ciberseguridad-local-hgs-crm-2026-12-16.md, docs/backlog-rendimiento-local-hgs-crm-2026-12-16.md y docs/plan-integrado-seguridad-rendimiento-hgs-crm-2026-12-16.md. Reportes crudos en perf/results/ (fuera de Git).</p>
  <div class="footer"><span>Recomendación de QA - 16 de diciembre de 2026</span><span>3 / 3</span></div>
</section>
</body></html>`

const browser = await chromium.launch({ headless: true })
try {
  const page = await browser.newPage({
    viewport: { width: 794, height: 1123 },
    deviceScaleFactor: 1,
  })
  await page.setContent(html, { waitUntil: 'load' })
  await page.pdf({ path: output, format: 'A4', printBackground: true, preferCSSPageSize: true })
  console.log(output)
} finally {
  await browser.close()
}
