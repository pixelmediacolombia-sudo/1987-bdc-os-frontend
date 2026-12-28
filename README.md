# HGS CRM Frontend

Aplicación CRM de 1987 Marketing & Films en React + TypeScript + Vite. El objetivo es construir, por etapas y según los requerimientos, la experiencia comercial propia de HGS CRM: bandeja, contactos, oportunidades, pipelines, automatizaciones, calendario y reportes.

## Desarrollo local

El stack Compose levanta frontend, backend, PostgreSQL 18 y Redis 7. La base y Redis viven en una red privada del proyecto; frontend y API se enlazan solo a `127.0.0.1`.

1. En este directorio, crea la credencial local una sola vez:

       npm run bootstrap:admin

   El comando crea `.env` con el correo de prueba `admin@bdc-os.local`, guarda solo un hash scrypt y muestra una contraseña temporal una vez. Conserva esa contraseña fuera del repositorio.
2. Desde este directorio, levanta los servicios:

       docker compose up -d --build
       docker compose ps

La etapa de compilación del frontend usa Node.js `24.22.1` mediante la imagen `node:24.22.1-alpine` fijada en `Dockerfile`. Si Docker Engine no estaba disponible al actualizarla, vuelve a ejecutar los comandos anteriores para reconstruir el servicio.

3. Abre <http://localhost:4173>. API: <http://localhost:3000/health>.

La imagen del backend se construye desde el repositorio hermano `../1987-bdc-os-backend`. El arranque local aplica el esquema y, solo con `NODE_ENV=development`, crea el único admin a partir del hash del `.env`. El login usa una cookie HttpOnly y sesiones revocables.

HGS CRM administra los dealers, contactos, conversaciones, mensajes y calificación de leads. Facebook Messenger, Instagram y WhatsApp se conectan mediante la API de Meta; Meta CAPI conserva su configuración independiente por dealer. Para pruebas locales, los endpoints de Meta pueden apuntarse a simuladores HTTP y el stack Compose no usa credenciales de producción.

## Identidad de usuarios y empresas

`public.app_users` representa cuentas humanas (`admin` o `user`). Un índice único permite como máximo un `admin` global. Los dealers/empresas siguen siendo `public.tenants`; `public.user_tenant_memberships` vincula cada cuenta normal con un único dealer y PostgreSQL impide una segunda membresía. Las contraseñas se almacenan como hashes.

El rol `admin` entra al panel global para revisar el directorio, el estado y los usuarios asociados a todos los dealers. El rol `user` entra a la plantilla comercial del dealer con atención de contactos, oportunidades y pipeline. El admin ya puede crear un dealer desde el directorio: HGS CRM registra la empresa e invita al responsable por correo para que defina su contraseña.

Las invitaciones son de un solo uso y vencen en 72 horas. En Compose local, el correo queda capturado por Mailpit en <http://localhost:8025>; no sale a una dirección externa. En despliegues, configura `BDC_APP_URL`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM_EMAIL` y `SMTP_FROM_NAME` en el backend. Sin SMTP configurado, el panel presenta un enlace copiable de respaldo.

## Arquitectura del frontend

El código de `src` sigue Onion Architecture. Las dependencias apuntan hacia el dominio; el dominio no importa React, HTTP ni infraestructura.

- `domain/`: entidades, tipos, reglas puras y puertos de repositorio.
- `application/`: casos de uso que coordinan los puertos del dominio.
- `infrastructure/`: adaptadores HTTP, DTOs del backend y datos de demostración.
- `presentation/`: aplicación React, pantallas, formularios y estilos.
- `core/`: composición de dependencias que conecta adaptadores con casos de uso.

La presentación accede al backend mediante los casos de uso exportados por `core/container.ts`. Los contratos HTTP y la conversión de DTOs a modelos de dominio quedan dentro de infraestructura.

## Verificación

Para QA de gestor y asesor, reutilizar siempre las cuentas permanentes `qa.meta.gestor@hgs.test` y `qa.meta.asesor@hgs.test`, dentro de **HGS Apex · DEMO QA permanente**. No crear cuentas sustitutas, borrarlas, regenerarlas ni cambiar sus contraseñas. Los textos, planes y entregables Markdown deben identificar estas mismas cuentas. Credenciales locales en `.env.qa.local`, excluido de Git y Docker; nunca copiar contraseñas a documentación. Consultar la [regla permanente de QA](docs/qa-cuentas-permanentes.md) antes de preparar pruebas o fixtures.

    npm run lint
    npm run test
    npm run test:e2e
    npm run build

Las pruebas e2e requieren que `docker compose up -d` esté activo y Chromium de Playwright instalado (`npx playwright install chromium`). Los datos visibles en los paneles son ficticios y las oportunidades creadas en la plantilla dealer se guardan únicamente en memoria del navegador.

## Plan de trabajo inicial

Ver [`docs/plan-desarrollo.md`](docs/plan-desarrollo.md) para las etapas del frontend.

## Seguimiento interno de Meta CAPI

La auditoría de configuración del backend de producción, sus resultados y el siguiente paso están en [`docs/meta-capi-produccion.md`](docs/meta-capi-produccion.md). Esta nota es operativa e interna; no implica que Meta CAPI esté habilitado ni que se hayan cambiado credenciales.

## Backlog REA para distribuir

Las tareas Admin/CAPI y las historias derivadas de la ingeniería inversa, con prioridades, equipos sugeridos, dependencias y criterios de aceptación, están en [`docs/backlog-rea-distribucion.md`](docs/backlog-rea-distribucion.md). Separa hallazgos verificados de análisis estático y de tareas propuestas.
