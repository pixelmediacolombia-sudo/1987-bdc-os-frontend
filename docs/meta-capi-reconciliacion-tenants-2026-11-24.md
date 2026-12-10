# Reconciliación de tenants, ubicaciones GHL y alias Meta CAPI

**Fecha:** 24 de noviembre de 2026  
**Entorno:** producción, Render / PostgreSQL  
**Alcance:** lectura solamente. No se cambiaron tenants, variables, credenciales, invitaciones ni el worker; no se enviaron eventos CAPI.

## Resultado

La consulta actual de producción coincide exactamente con las diez ubicaciones comerciales del mapa corregido. De los once tenants actuales, diez corresponden a los diez dealers documentados y uno conserva una ruta legacy sin dealer activo confirmado.

Todos los tenants siguen con `dealer_name` vacío, estado `active`, cero miembros y cero invitaciones. La correspondencia de abajo es un cruce de auditoría; no significa que esos nombres ya estén grabados en la base ni que los alias de Render estén siendo consumidos por el backend.

| Tenant UUID | `ghl_location_id` actual | Dealer según el mapa corregido | Alias CAPI histórico | Estado del cruce |
|---|---|---|---|---|
| `2d091b05-b018-4a91-9b86-05c09c31247a` | `ZxadcudjvBz7KFCB1od4` | Action Pre-Owned Cars | `ACTION` | Exacto |
| `38bf6f0b-7d40-4ddd-a388-3ec865c58dc0` | `MyxWNKacThim798E8KC6` | Off Lease Motors, segunda ubicación (Fredericksburg en el informe CAPI) | `OFFLEASE` | Exacto |
| `61c80873-abff-4904-a680-04935707ab80` | `xN2LSSl62okzv9GnOJPU` | Easterns, tercera ubicación; ciudad no confirmada | `EASTERNS_ES` | Exacto por ID; ciudad sin confirmar |
| `a07f6a40-973e-4e6a-9b91-94b00f346baa` | `113zMWQlhKKBUu5wOYtR` | Easterns / Millersville, según identificación del usuario | `EASTERNS_ES` | Exacto por ID; GHL mostró Glen Burnie |
| `a0fb651a-dd35-47c9-a05b-91d0ae8548b1` | `LiaoSID3nvAhad49ZpNJ` | Off Lease Motors, Stafford | `OFFLEASE` | Exacto |
| `ccb0422c-fbc1-4133-9e0a-d374089920bb` | `MRHcOwdTqaN5cug3eSWW` | Easterns Automotive Group, ubicación existente (Frederick en el informe CAPI) | `EASTERNS_ES` | Exacto por ID |
| `d5ea58ce-8bd2-4794-9407-a0778ad29493` | `k9DePpsNBu9qWT1C6pW0` | Country Club DMV | `COUNTRY_CLUB` | Exacto |
| `e5325f49-176c-494f-83c5-31fd70ced796` | `9v8zH9Y5eLiiJwZTZDci` | Arlington Motors of Woodbridge | `ARLINGTON` | Exacto |
| `e779b993-df11-4b6c-a62a-0d2978378bef` | `bTNJHpNZ8FaS1PUHkuUq` | Koons Automotive of Culpeper | `KOONS_CULPEPER` | Exacto |
| `f87694b6-23e8-4db6-a72f-64258fcfd28c` | `xuHo0opTO2g5edIuPJRl` | Koons de Fredericksburg | `KOONS_FBURG_ES` | Exacto |
| `2a1f29e2-6a4f-4f1e-9086-34dd42e01f4a` | `C89276AhU942sfwFMQ9m` | Ruta legacy; dealer no confirmado | — | Sin correspondencia comercial confirmada |

## Diferencia entre los informes históricos

El informe de CAPI del 25 de agosto contiene siete IDs anteriores que fueron corregidos después. El informe específico de corrección registra que se reemplazaron siete IDs en rutas y tenants y que el cambio se publicó en el commit `1b9afae`. El informe OAuth/webhooks posterior lista los IDs corregidos y sus nombres. El cotejo de producción del 24 de noviembre devolvió diez coincidencias exactas con ese mapa corregido; la única ubicación fuera del mapa es la ruta legacy `C89276AhU942sfwFMQ9m`.

Por tanto, no se deben copiar los siete IDs antiguos del informe CAPI ni asociar la ruta legacy a uno de los aliases. Los aliases CAPI de la tabla se asignan por dealer/grupo según los nombres históricos; `EASTERNS_ES` cubre tres ubicaciones y `OFFLEASE` cubre dos.

## Estado de configuración CAPI en producción

- Los diez dealers identificados tienen `meta_capi_enabled=false`, sin dataset ni token cifrado en el tenant y sin código de prueba configurado.
- Las siete parejas históricas de variables de Render siguen siendo variables por nombre, pero `META_CAPI_DEALERS_JSON` no está configurada y el backend no consume esas variables individuales.
- `QUALIFICATION_SIGNAL_ENABLED=false`; el worker permanece apagado. No se enviaron eventos.
- La ruta legacy aparece activa en la fila de tenant, pero el informe de corrección histórica la describe como obsoleta/no asociada a un dealer activo. No se borró ni se modificó.

## Evidencia consultada

- Consulta de solo lectura en Render Shell el 24-11-2026: para cada UUID se abrió una transacción, se estableció `app.tenant_id`, se leyó `dealer_id` y `ghl_location_id`, y se hizo `ROLLBACK`. Resultado del cotejo: 11 filas, 10 coincidencias con IDs del mapa corregido y una ruta legacy.
- `C:\dev\1987-bdc-os-backend\output\pdf\informe-correccion-location-ids-produccion-juan-2026-08-25.pdf`, páginas 2–5: siete reemplazos, decisión de conservar la ruta legacy y estado de CAPI/worker.
- `C:\dev\1987-bdc-os-backend\output\pdf\1987-bdc-os-oauth-webhooks-report.pdf`, páginas 1–3: nombres y GHL location IDs posteriores a la corrección; incluye la salvedad Glen Burnie/Millersville.
- `C:\dev\1987-bdc-os-backend\output\pdf\informe-meta-capi-produccion-juan-2026-08-25.pdf`, páginas 4–6: grupos y aliases históricos por dealer. Sus IDs de la página 6 son anteriores a la corrección.

## Próximo paso operativo

Usar este mapa para preparar un cambio administrativo revisable: registrar nombres oficiales en los diez tenants identificados y resolver por separado el nombre/estado de la ruta legacy. Mantener CAPI apagado hasta que la configuración segura por tenant tenga credenciales verificadas y se valide en un dataset de prueba. La publicación de nombres o cambios CAPI en producción no se hizo como parte de esta reconciliación.
