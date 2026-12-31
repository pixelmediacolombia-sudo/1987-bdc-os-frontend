# Espaciado del administrador global — 30 de diciembre de 2026

## Ajuste

Se amplían los márgenes internos de los encabezados y filtros de Usuarios y accesos
y Actividad administrativa. Los campos tienen 16 px de separación, las etiquetas
se separan 8 px de sus controles y los paneles usan 24 px de margen interior en escritorio.
En móvil se usan 16 px y los filtros y el botón Buscar se distribuyen en una columna.

En Configuración > Meta API se elimina el separador duplicado y se ordenan los espacios
entre el encabezado, la explicación y el panel del simulador. La etiqueta SIMULADO
se ajusta a otra línea cuando el ancho no es suficiente.

Se conservan los colores y controles Raster/HGS, el menú superior, los textos, los
permisos y el comportamiento de los filtros. No se modifican backend ni datos QA.

## Validación local

- Frontend compilado con TypeScript/Vite, reconstruido y recreado en Docker.
- Los seis contenedores locales permanecen saludables; `nginx -t` correcto.
- `npm run format` y `npm run format:check` correctos. Lint sin errores, con las
  advertencias React existentes; Vite conserva su advertencia de tamaño del bundle.
- Regresión unitaria completa aprobada: 259 pruebas en 58 archivos, sin omisiones,
  en 92,73 segundos con el pool de procesos aislados.
- Dos recorridos de Chrome aprobados: administrador existente en español e inglés.
  Cubren 72 comprobaciones de módulos y configuración en 1440, 1024, 390 y 320 px,
  sin controles fuera del área visible ni errores de ejecución.
- Revisión visual de las capturas de Usuarios, Actividad y Meta API en escritorio y móvil.
- La prueba navega en lectura; solo crea y retira su propia sesión administrativa.
  No se ejecuta la simulación Meta ni se guardan configuraciones.

Dos intentos unitarios sin selección explícita del pool quedaron sin avanzar y se
interrumpieron. La regresión se repitió con procesos aislados mediante
`npm test -- --pool=forks --maxWorkers=2 --reporter=verbose`, sin modificar la configuración
del proyecto ni las aserciones de las pruebas.

Las capturas y reportes se conservan localmente en
`output/evidence/apex-layout-audit-local-2026-12-30/`; no forman parte de la publicación.

## Archivos y publicación

- [workspace-layout.css](../src/presentation/styles/workspace-layout.css): único archivo de
  aplicación modificado.
- Este Markdown: alcance y comprobaciones de la entrega.

El recorrido local existente `e2e/apex-layout-audit.spec.ts` incorpora capturas de los
subapartados de Configuración para la revisión visual. Ese archivo de pruebas se mantiene
local junto con las evidencias y temporales. El usuario autorizó publicar el CSS y este
Markdown en GitHub después de revisar el resultado local.
