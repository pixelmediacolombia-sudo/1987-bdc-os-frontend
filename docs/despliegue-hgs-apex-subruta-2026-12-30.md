# HGS Apex bajo el dominio del backend

Fecha: 30 de diciembre de 2026. Objetivo público:
`https://bdc.1987marketing.com/hgs-apex/`.

Estado: ambos repositorios publicados y ambos servicios activos en Render. La URL
`https://bdc.1987marketing.com/hgs-apex/` está disponible y su pantalla de acceso se
verificó en Chrome. La verificación inicial devolvía 404 en `/hgs-apex`; después del
despliegue devuelve la redirección 308 y la aplicación responde 200.

## Comportamiento preparado

- El dominio continúa asociado al backend. No se cambia DNS ni se traslada el certificado.
- El backend redirige `/hgs-apex` a `/hgs-apex/`, conservando los parámetros, y sirve desde
  allí los recursos públicos del servicio frontend. La ruta queda deshabilitada si no se
  configura `HGS_APEX_FRONTEND_ORIGIN`.
- El frontend compila JavaScript, CSS, favicon y logos con base `/hgs-apex/`.
- Desde esa entrada, sesión, API, OAuth y adjuntos privados usan `/auth/...` en el mismo
  origen. Se conserva la entrada local anterior con `/backend/...`.
- El proxy de recursos públicos no transmite cookies de sesión ni Authorization al servicio
  frontend y no acepta operaciones de escritura ni redirecciones arbitrarias del upstream.
- Se conservan `/health`, `/auth`, `/api/v1`, `/webhooks`, `/oauth` y `/mi-dia` del backend.
- La aceptación de invitaciones permanece en la API. Su retorno al login conserva la ruta
  completa de `BDC_APP_URL`, incluyendo `/hgs-apex/`.
- Nginx obtiene el DNS del contenedor para resolver el backend tanto en Docker local como
  en Render. Los recursos inexistentes de `/hgs-apex/assets/` devuelven 404.

## Configuración de producción

Servicios observados mediante la conexión Render:

| Servicio | Configuración actual |
| --- | --- |
| [Frontend](https://dashboard.render.com/web/srv-dc2p456tlv9c738pagpg) | Repositorio frontend, rama `main`, Dockerfile, puerto 8080. |
| [Backend](https://dashboard.render.com/web/srv-da2e8vnqj5pc73fkdusg) | Repositorio backend, rama `master`, Dockerfile, puerto 3000. |

En el **backend**, agregar o actualizar exclusivamente estas variables públicas:

```dotenv
HGS_APEX_FRONTEND_ORIGIN=https://one987-bdc-os-frontend.onrender.com
BDC_APP_URL=https://bdc.1987marketing.com/hgs-apex/
```

`HGS_APEX_FRONTEND_ORIGIN` debe contener únicamente el origen, sin `/hgs-apex`, credenciales,
query ni fragmento. En producción se exige HTTPS. Debe apuntar al servicio frontend, nunca
al dominio del propio backend, para evitar un bucle.

En el **frontend**, configurar el nombre DNS completo del backend en la red privada de
este workspace de Render:

```dotenv
BACKEND_HOST=one987-bdc-os.own-d94ik1l7vvec73dlm410.svc.cluster.local
```

La dirección corta del Dashboard, `one987-bdc-os`, depende del sufijo de búsqueda del
contenedor. El resolver de Nginx requiere el nombre completo. Se comprobó desde el Shell
del frontend que ese nombre devuelve `200` y `{"ok":true}` en el puerto 3000, ruta `/health`.
No se fija una IP ni se cambia la API a una dirección pública. Este nombre corresponde al
workspace actual; si se migra el servicio, se debe revisar su dirección interna y DNS.

Conservar el resto de variables existentes, incluyendo las credenciales del administrador,
base de datos, Redis y proveedores. Este cambio no requiere borrar ni crear usuarios,
reasignar dealers, migrar números WhatsApp ni activar envíos.

## Orden de publicación

1. Publicar solo los archivos de aplicación y este Markdown enumerados más abajo.
   Las evidencias, `tmp`, `.env`, `.env.qa.local`, `dist` y dependencias no forman parte de la entrega.
2. Publicar primero el frontend y esperar a que el despliegue quede `live`. Comprobar el
   acceso a `/hgs-apex/`, logos y assets en su URL de Render.
3. Configurar `BACKEND_HOST` en el frontend y las dos variables del backend conservando las demás.
   Publicar el backend después de verificar el frontend.
   Aplicar un despliegue normal que incluya la nueva configuración, no únicamente un restart
   de una versión anterior.
4. Verificar `https://bdc.1987marketing.com/health` y la redirección de `/hgs-apex`.
5. Abrir `/hgs-apex/` en Chrome: HTML, CSS, JavaScript y logos deben cargar sin 404 ni
   contenido mixto. Sin sesión, `/auth/session` debe devolver 401; es el comportamiento esperado.
6. Iniciar sesión con la cuenta de producción existente, recargar y comprobar persistencia.
   No introducir credenciales en el repositorio ni en este documento.
7. Verificar el retorno al login de las invitaciones sin emitir correos de prueba a clientes.
   Probar Meta y adjuntos con casos autorizados, sin cambiar conexiones ni efectuar envíos.

Los pasos de publicación, configuración y verificación pública están completos. El login con
credenciales productivas, el retorno real de una invitación y los casos de Meta/adjuntos
requieren sus recorridos funcionales de producción; no se ejecutaron en esta publicación.
Las comprobaciones públicas no sustituyen esas pruebas.

## Publicación y verificación productiva realizadas

Comprobación del 30 de diciembre de 2026, aproximadamente a las 23:35 UTC:

| Servicio | Commit de aplicación | Despliegue activo |
| --- | --- | --- |
| Frontend, `main` | [868f83d655c8b220164951c2687bae5803823d49](https://github.com/pixelmediacolombia-sudo/1987-bdc-os-frontend/commit/868f83d655c8b220164951c2687bae5803823d49) | `dep-dcqp9h7b9u1s73dff1h0`, `live` desde 23:33:42 UTC. |
| Backend, `master` | [529c8f7a91cda8654bc7ed8b66b0b861af6a60d7](https://github.com/pixelmediacolombia-sudo/1987-bdc-os/commit/529c8f7a91cda8654bc7ed8b66b0b861af6a60d7) | `dep-dcqp9smc6qcc7380dk00`, `live` desde 23:35:01 UTC. |

Las tres variables descritas arriba quedaron aplicadas mediante actualización parcial,
conservando el resto. El frontend se desplegó tras corregir su DNS privado; el backend se
desplegó automáticamente por el push. No se cambiaron DNS, certificado ni credenciales.

| Comprobación pública | Resultado |
| --- | --- |
| `GET /health` | 200, JSON. |
| `GET /hgs-apex?from=deploy` | 308 hacia `/hgs-apex/?from=deploy`. |
| `GET` y `HEAD /hgs-apex/` | 200; HTML con título HGS Apex y CSP. |
| Logo `/hgs-apex/hgs-apex-mark.svg` | 200, `image/svg+xml`. |
| JavaScript `index-DmvXrFST.js` | 200, `application/javascript`. |
| CSS `index-BqwWKYUs.css` | 200, `text/css`. |
| `GET /auth/session` sin credenciales | 401, `{"authenticated":false}`, esperado. |
| Asset inexistente `/hgs-apex/assets/missing.js` | 404. |
| Chrome en la URL pública | Formulario de acceso, logos y estilo correctos; sin errores ni advertencias capturados en consola. |

El inventario publicado comprende 20 archivos de frontend, incluyendo este Markdown, y
7 archivos de backend enumerados más abajo. Las evidencias, temporales y otros cambios
previos permanecen fuera de los commits de esta entrega. La actualización final de este
Markdown se publica por separado con `[skip render]`, sin reconstruir la aplicación solo
por el registro documental.

## Validación local

La configuración de Compose usa el servicio frontend local como upstream del backend:
`HGS_APEX_FRONTEND_ORIGIN=http://frontend:8080`. El origen HTTP interno se admite en desarrollo.

Entradas locales para revisar:

- `http://127.0.0.1:3000/hgs-apex/`: mismo recorrido que tendrá el dominio productivo.
- `http://localhost:4173/hgs-apex/`: frontend directo con proxy local de API.
- `http://localhost:4173/`: compatibilidad de la entrada local anterior.

Resultados comprobados:

- Build de frontend y backend correcto.
- Frontend: 256 pruebas aprobadas en 57 archivos.
- Backend: 11 pruebas aprobadas, incluyendo proxy, cookies de producción, autenticación,
  invitaciones y regresión del webhook Meta.
- Formato: `npm run format` ejecutado y `npm run format:check` aprobado en ambos repositorios.
- Lint ejecutado sin errores; conserva advertencias de hooks React que no se modifican en
  esta entrega.
- Backend y frontend reconstruidos y recreados con sus imágenes finales. Los seis servicios
  locales están saludables y `nginx -t` aprueba la configuración.
- Chrome E2E: 4 recorridos aprobados. Verifican redirección, parámetros, assets, 404 de
  recurso inexistente, API original y acceso/recarga con administrador, gestor y asesor existentes.
- Chrome interactivo: login y logos comprobados visualmente desde el backend en
  `http://127.0.0.1:3000/hgs-apex/`; vista local disponible para revisión.
- Usuarios y pertenencias QA: huellas iguales antes de reconstruir, después de recrear y
  después de los recorridos Chrome. No se cambiaron cuentas, credenciales ni asignaciones.
- Durante la validación local no se ejecutaron envíos ni cambios de GHL/Meta ni modificaciones
  de producción. La publicación posterior fue autorizada expresamente por el usuario.

## Archivos de esta entrega

### Frontend

| Archivo | Cambio |
| --- | --- |
| [.gitattributes](/C:/dev/1987-bdc-os-frontend/.gitattributes) | Mantener LF en el script de arranque Linux. |
| [Dockerfile](/C:/dev/1987-bdc-os-frontend/Dockerfile) | Preparar el resolver DNS de Nginx. |
| [Dockerfile.core](/C:/dev/1987-bdc-os-frontend/Dockerfile.core) | Conservar la alternativa local core con la misma configuración de DNS. |
| [compose.yaml](/C:/dev/1987-bdc-os-frontend/compose.yaml) | Configurar el upstream local del frontend. |
| [index.html](/C:/dev/1987-bdc-os-frontend/index.html) | Favicon relativo a la base pública. |
| [vite.config.ts](/C:/dev/1987-bdc-os-frontend/vite.config.ts) | Base de compilación `/hgs-apex/`. |
| [nginx.conf.template](/C:/dev/1987-bdc-os-frontend/nginx.conf.template) | Servir la subruta, redirigir su entrada y conservar las rutas API anteriores. |
| [19-backend-resolver.envsh](/C:/dev/1987-bdc-os-frontend/docker/19-backend-resolver.envsh) | Resolver DNS del contenedor sin asumir el de Docker local. |
| [container.ts](/C:/dev/1987-bdc-os-frontend/src/core/container.ts) | Seleccionar la base API correspondiente a la entrada. |
| [backend-url.ts](/C:/dev/1987-bdc-os-frontend/src/infrastructure/http/backend-url.ts) | Resolver URLs API y conservar la entrada anterior. |
| [backend-url.test.ts](/C:/dev/1987-bdc-os-frontend/src/infrastructure/http/backend-url.test.ts) | Regresión de login, rutas privadas y OAuth. |
| [App.tsx](/C:/dev/1987-bdc-os-frontend/src/presentation/app/App.tsx) | Ruta del logo de comprobación de sesión. |
| [AppShell.tsx](/C:/dev/1987-bdc-os-frontend/src/presentation/layouts/AppShell.tsx) | Ruta del logo de navegación. |
| [LoginScreen.tsx](/C:/dev/1987-bdc-os-frontend/src/presentation/features/auth/LoginScreen.tsx) | Rutas de logos del login. |
| [DealerConfigurationPanel.tsx](/C:/dev/1987-bdc-os-frontend/src/presentation/features/admin/DealerConfigurationPanel.tsx) | Enlace OAuth Meta bajo el mismo origen. |
| [MessageAttachments.tsx](/C:/dev/1987-bdc-os-frontend/src/presentation/features/inbox/MessageAttachments.tsx) | Descarga privada con la base API correcta. |
| [AttachmentPreview.tsx](/C:/dev/1987-bdc-os-frontend/src/presentation/features/inbox/AttachmentPreview.tsx) | Vista previa privada con la misma base API. |
| [MessageAttachments.test.tsx](/C:/dev/1987-bdc-os-frontend/src/presentation/features/inbox/MessageAttachments.test.tsx) | Regresión de adjuntos desde la subruta. |
| [hgs-apex-public-path.spec.ts](/C:/dev/1987-bdc-os-frontend/e2e/hgs-apex-public-path.spec.ts) | Recorrido HTTP/Chrome y perfiles QA existentes. |
| [Este documento](/C:/dev/1987-bdc-os-frontend/docs/despliegue-hgs-apex-subruta-2026-12-30.md) | Configuración, validación y alcance de publicación. |

### Backend

| Archivo | Cambio |
| --- | --- |
| [apex-frontend.controller.ts](/C:/dev/1987-bdc-os-backend/src/features/apex-frontend/apex-frontend.controller.ts) | Proxy de recursos públicos, validación, streaming y límites. |
| [apex-frontend.routes.ts](/C:/dev/1987-bdc-os-backend/src/features/apex-frontend/apex-frontend.routes.ts) | Enlace entre la ruta y el controlador. |
| [apex-frontend.test.ts](/C:/dev/1987-bdc-os-backend/src/features/apex-frontend/apex-frontend.test.ts) | Proxy, aislamiento de credenciales, rutas originales y retorno de invitaciones. |
| [env.config.ts](/C:/dev/1987-bdc-os-backend/src/infrastructure/config/env.config.ts) | Variable opcional del upstream público. |
| [create-backend-runtime.ts](/C:/dev/1987-bdc-os-backend/src/infrastructure/startup/create-backend-runtime.ts) | Inyectar la configuración del frontend. |
| [create-http-app.ts](/C:/dev/1987-bdc-os-backend/src/presentation/http/create-http-app.ts) | Montar exclusivamente `/hgs-apex`. |
| [invitation.controller.ts](/C:/dev/1987-bdc-os-backend/src/features/identity/presentation/http/routes/controllers/invitation.controller.ts) | Conservar la subruta del login configurada. |

Referencias consultadas: [base pública de Vite](https://vite.dev/guide/build.html#public-base-path),
[despliegues Render](https://render.com/docs/deploys) y
[comprobaciones de salud](https://render.com/docs/health-checks).
