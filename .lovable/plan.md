# SafeTube Kids: familias separadas del personal de plataforma

## Orden de trabajo (3 commits)
1. Base de datos y migración de datos
2. Funciones de servidor y permisos
3. Consola `/plataforma` y cambios en el panel de padres

## 1. Base de datos (commit 1)
- `family_members(family_id, user_id, role in ('owner','adult'), status in ('active','invited','removed'), invited_email, created_at)`. `family_id` = `parent_user_id` actual; los datos (perfiles, canales, categorías, historial) no se mueven.
- Índice único parcial: un solo `owner` activo por familia; un usuario activo en una sola familia.
- Migración: cada cuenta de `profiles` → `owner` de su propia familia; cada `linked_accounts` con `linked_user_id` → `adult` activo; sin `linked_user_id` → `invited` con `invited_email`. `linked_accounts` se marca DEPRECATED (no se borra).
- `platform_staff(user_id, email, level in ('support','operations','owner'), status, legacy_dual_identity default false, created_by, created_at, notes)`. RLS: cada uno lee solo su fila; escrituras solo por RPC/servidor.
- Copia de la fila superadmin de `user_roles` → `platform_staff` nivel `owner`, `legacy_dual_identity = true`.
- `has_role(uid,'superadmin')` se redefine como «personal de plataforma activo». Nueva `has_platform_level(uid, min_level)` (support < operations < owner).
- Triggers de frontera: insertar en `family_members` a un usuario de plataforma (o al revés) falla, salvo `legacy_dual_identity`.
- Trigger «último owner»: no se puede suspender/bajar al último owner activo de plataforma ni dejar una familia sin owner.
- `platform_access_log` append-only (sin grants UPDATE/DELETE + trigger que lo rechaza): actor, nivel, acción, familia, motivo, fecha.
- `support_grants(family_id, granted_by, reason, starts_at, expires_at ≤ 72 h, revoked_at)`, validación por trigger.
- Función auxiliar `effective_family_id(uid)` usada por el servidor para que un adulto opere sobre los datos de su familia.
- Comprobación de huella: antes y después, por usuario, recuento + hash de ids de perfiles, canales e historial visibles; la migración aborta si no coinciden.

## 2. Permisos en servidor (commit 2)
- Middleware `requireFamilyMember` (owner o adult, resuelve `familyId`) y `requireFamilyOwner`. Las funciones de padres pasan a usar `familyId` en vez de `userId`.
- `adult`: perfiles, canales, categorías, límites, historial, avisos de tiempo.
- Solo `owner`: invitar/quitar adultos (máx. 3), cambiar PIN, borrar cuenta, transferir titularidad (atómica, RPC), conceder/revocar soporte, suscripción futura.
- Middleware `requirePlatform(minLevel)` + exige sesión con AAL2 (TOTP) leída del token.

Funciones que hoy usan `requireSuperAdmin` y su nuevo nivel:
| Función | Nuevo nivel |
|---|---|
| manualAddWhitelistChannel | operations (se mantiene la alta manual, desde consola) |
| refreshChannelVideos | owner de familia/adult (sincronización manual propia) + operations en consola |
| bulkUpdateChannel | adult+ de familia (deja de ser de plataforma) |
| logBulkSyncRun | adult+ de familia |
| upsertSyncSettings | operations |
| getApiUsageSummary / getApiUsageByChannel / listSyncRuns | operations |
| setQuotaSettings | operations |
| isSuperAdmin | sustituida por `getPlatformMe` |
| searchUsers / startImpersonation / endImpersonation | owner de plataforma, solo vista previa de Lovable; se eliminan al terminar el acceso de soporte |

(Revisaré cada uno al implementar; si alguno resulta ser una acción de familia, lo indicaré.)

## 3. Consola y panel de padres (commit 3)
- Rutas `/plataforma/login` (email + contraseña, sin Google), `/plataforma/mfa` (alta y verificación TOTP obligatoria), layout `/plataforma/_console` que exige personal activo + AAL2. Sesión de padre sin fila en `platform_staff` → rechazada. Sin modo TV.
- Pantallas: Resumen (support+), Familias (support+, sin nombres de niños ni historial; abrir detalle registra en el log), Soporte (concesiones activas y sesiones), Cuota YouTube (operations+), Personal (owner: alta por email, nivel, suspender/reactivar; nadie se cambia su propio nivel).
- Acceso de soporte: con concesión vigente, vista de solo lectura de los datos de la familia vía servidor, con aviso visible; inicio/fin en el log.
- Panel de padres: se quitan «Consumo API» e «Impersonar usuario»; «Cuentas vinculadas» → «Adultos de la familia» con rol; nueva tarjeta «Acceso de soporte» (conceder, revocar, ver quién entró). Aviso permanente si la cuenta tiene `legacy_dual_identity`.
- `/tv-simulator` solo en la vista previa de Lovable.
- Hay que activar el inicio de sesión con email y contraseña en Lovable Cloud.
- Textos en es/en/pt.

## 4. Pruebas
- Vitest con funciones puras: matriz de permisos owner/adult, frontera plataforma/familia, último owner (familia y plataforma), orden de niveles, caducidad y máximo 72 h de concesiones, máximo 3 adultos.
- Migración: comprobación de huella antes/después dentro de la propia migración y consulta posterior; tu cuenta sigue siendo owner de plataforma y titular de su familia.

## Procedimiento manual: retirar la doble identidad
1. Crear una cuenta nueva con email dedicado (p. ej. plataforma@mediaatlastv.com) desde `/plataforma/login` (registro) y activar TOTP.
2. Desde Personal (con tu cuenta actual), dar de alta ese email como `owner`.
3. Entrar con la cuenta nueva y verificar todas las pantallas.
4. Con la cuenta nueva, suspender la fila de plataforma de la cuenta antigua (el trigger permite porque ya hay otro owner).
5. Quitar el flag `legacy_dual_identity` (acción de owner en Personal). La cuenta antigua queda solo como titular de familia.

## Riesgos
- Cambiar `parent_user_id = auth.uid()` por familia en RLS y servidor: es el mayor riesgo; se mitiga con la huella y aplicándolo primero en servidor (las RLS añaden acceso de miembros, no lo quitan).
- MFA: si se pierde el dispositivo TOTP del único owner, no hay recuperación automática; por eso conviene crear pronto una segunda cuenta owner.
- La app TV/Android usa el panel de padres publicado: hay que publicar tras el commit 3.
- Adultos vinculados hoy entran por magic link al primario; pasan a tener sesión propia con acceso de familia — hay que probar su login.

## Cómo comprobar y revertir
- Comprobar: consulta de huella por usuario (la dejo guardada), entrar como titular y como adulto y ver los mismos perfiles/canales/historial, y entrar en `/plataforma` con TOTP.
- Revertir: las tablas antiguas (`user_roles`, `linked_accounts`) no se borran; revertir el código a un commit anterior devuelve el comportamiento previo, y una migración inversa restaura `has_role` original.

## Fuera de alcance
Planes, suscripciones, cobro, límite de pantallas, Google Play Billing, renombrar la app, panel de padres en TV.
