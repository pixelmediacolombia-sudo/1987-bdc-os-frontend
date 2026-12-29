# Reglas de trabajo del frontend

## Código legible y estilo original

- Respeta el estilo original del proyecto y del archivo que estés editando. No inventes una
  convención distinta para cada entrega.
- No escribas código fuente minificado, comprimido ni con funciones, métodos o varias instrucciones
  acumuladas en una sola línea. Esto aplica a componentes, repositorios, tipos, pruebas, scripts y
  CSS.
- Usa dos espacios de indentación, espacios normales en imports, objetos, tipos y operadores, y
  saltos de línea para los bloques y las propiedades que lo necesiten.
- Conserva las comillas simples y la convención sin punto y coma del frontend. Separa los imports
  del resto del archivo y los métodos o funciones extensos entre sí con una línea en blanco.
- Mantén los componentes JSX y las reglas CSS legibles: propiedades, controles, condiciones y
  declaraciones en líneas e indentación claras. No compactes el código para ahorrar líneas, tiempo o
  tokens.
- Usa la configuración local de Prettier. Ejecuta `npm run format` y `npm run format:check` antes de
  dar por terminados cambios de código.
- El formato no debe cambiar reglas de negocio, mensajes, valores de cadenas, datos QA ni
  comportamiento visual. Los archivos generados de `dist`, dependencias y evidencia temporal quedan
  fuera del formato del código fuente.

## Continuidad del proyecto

- Conserva las cuentas QA existentes, sus credenciales, sesiones anteriores, pertenencia al dealer y
  casos permanentes. Limpia únicamente datos temporales propios de las pruebas.
- Mantén el estilo Raster/HGS de la aplicación. Una corrección de formato del código no autoriza un
  rediseño de la interfaz.
- Reconstruye y recrea los contenedores locales afectados antes de la validación final de los
  cambios de aplicación. Ejecuta las comprobaciones pertinentes y revisa la app en Chrome.
- Entrega links a los archivos modificados. No hagas staging, commit ni push salvo que el usuario lo
  solicite expresamente.
