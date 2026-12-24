# HGS Apex: primera pasada de marca local, 24 de diciembre de 2026

La interfaz y sus flujos conservan la estructura actual. Por indicación del usuario, esta entrega cambia el logo y los colores: navegación y cabecera negras, lienzo y cuadros emergentes blancos, acciones y selección naranjas. La referencia visual es `docs/referencias-po/HGS-APEX-CRM-Dealer-2026-12-19.pdf`, en especial las páginas 1, 2 y 9. Sus datos de ejemplo no se trasladaron a la aplicación.

Se creó una reconstrucción vectorial nítida del símbolo de tres trazos y el nombre HGS Apex en variantes clara y oscura, más el favicon. Sustituye la marca anterior en el menú lateral, inicio de sesión, pantalla de verificación de acceso tras recargar y metadatos. Antes de declararla arte maestro definitivo, falta comparar el vector con el archivo de marca original si el PO lo entrega.

La paleta Apex se aplica al shell, login, acciones primarias, selección, paneles y diálogos. Los botones primarios son negros con texto blanco y se invierten a blanco con texto negro al pasar el cursor. Las etiquetas de encabezado, como el dealer del directorio y el contador de conversaciones por responder, también son negras con texto blanco. El naranja permanece en el logo, los detalles de marca y los dos avatares con iniciales del usuario. Los colores de éxito, advertencia y error mantienen su significado. Se corrigió el contraste del menú de configuración móvil y del panel oscuro de login durante la inspección en Chrome. La revisión posterior añadió scroll fino: pulgar blanco en el menú oscuro y negro en las ventanas blancas, incluido el Calendario. La cursiva se reserva a títulos principales; mensajes, datos y formularios conservan la letra recta para lectura rápida.

## Verificación local

- `npm run build`: aprobado.
- Vitest: 138/138 pruebas aprobadas en 32 archivos.
- Chrome con datos sintéticos sobre frontend Docker reconstruido: 6/6 recorridos aprobados. Cubren navegación de módulos sin desbordamiento, login, inicio, verificación de acceso tras recargar, cambio de rol/dealer, menú móvil y cuadro de cita.
- Se inspeccionaron las capturas `output/evidence/apx-marca-login-escritorio-qa-2026-12-24.png`, `apx-marca-inicio-escritorio-qa-2026-12-24.png`, `apx-marca-contactos-etiqueta-qa-2026-12-24.png`, `apx-marca-calendario-blanco-qa-2026-12-24.png`, `apx-marca-cita-escritorio-qa-2026-12-24.png`, `apx-marca-menu-movil-qa-2026-12-24.png` y `apx-marca-recarga-escritorio-qa-2026-12-24.png`. Chrome confirmó los colores calculados de los scrolls en áreas con desbordamiento real.

Esta es una validación visual local con respuestas sintéticas. La comprobación con identidad oficial y dealers reales queda para la fase autorizada de producción.
