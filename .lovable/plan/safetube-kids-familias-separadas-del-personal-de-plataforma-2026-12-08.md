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

Esta fase no amplía ningún acceso. Funciones que hoy usan `requireSuperAdmin` y su nuevo nivel:
| Función | Nuevo nivel |
|---|---|
| manualAddWhitelistChannel | operations (consola) |
| refreshChannelVideos | operations (consola) |
| bulkUpdateChannel | operations (consola) |
| logBulkSyncRun | operations (consola) |
| upsertSyncSettings | operations (consola) |
| getApiUsageSummary / getApiUsageByChannel / listSyncRuns / setQuotaSettings | operations (consola) |
| isSuperAdmin | sustituida por `getPlatformMe` (solo consola) |
| searchUsers / startImpersonation / endImpersonation | owner de plataforma, solo vista previa de Lovable; se eliminan al terminar el acceso de soporte |

Comprobado en el código: el panel de padres ya oculta a los padres normales los botones de «Añadir manualmente», «Actualizar vídeos», la actualización masiva y la tarjeta de sincronización automática; solo los ve el superadmin. Ningún padre pierde algo que use hoy. Sigue disponible para todos los padres el alta normal de canales (con importación inicial), que no cambia.

Decidido: en la consola, estas cinco acciones se ejecutan sobre la familia elegida en «Familias» sin necesidad de concesión de soporte, con motivo obligatorio, registro en `platform_access_log` y tocando solo canales y vídeos (nunca perfiles ni historial).

## 3. Consola y panel de padres (commit 3)
- Sin registro público: el owner de plataforma da de alta a personal por email en «Personal»; el servidor crea la cuenta y envía una invitación para fijar contraseña. Primera entrada: `/plataforma/invitacion` (fijar contraseña) → `/plataforma/mfa` (alta TOTP obligatoria).
- `/plataforma/login` (email + contraseña) solo sirve para la consola: el registro con email queda desactivado en Lovable Cloud, y en servidor toda sesión iniciada con contraseña cuyo usuario no esté en `platform_staff` activo se rechaza y se cierra (padres solo con Google y QR de TV). Las funciones de padres rechazan sesiones de contraseña salvo `legacy_dual_identity`.
- Rutas: layout `/plataforma/_console` que exige personal activo + AAL2. Sesión de padre sin fila en `platform_staff` → rechazada. Sin modo TV.
- Pantallas: Resumen (support+), Familias (support+, sin nombres de niños ni historial; abrir detalle registra en el log), Soporte (concesiones activas y sesiones), Cuota YouTube (operations+), Personal (owner: alta por email, nivel, suspender/reactivar; nadie se cambia su propio nivel).
- Acceso de soporte: con concesión vigente, vista de solo lectura de los datos de la familia vía servidor, con aviso visible; inicio/fin en el log.
- Panel de padres: se quitan «Consumo API» e «Impersonar usuario»; «Cuentas vinculadas» → «Adultos de la familia» con rol; nueva tarjeta «Acceso de soporte» (conceder, revocar, ver quién entró). Aviso permanente si la cuenta tiene `legacy_dual_identity`.
- `/tv-simulator` solo en la vista previa de Lovable.
- Activar email y contraseña en Lovable Cloud con el registro público desactivado (solo alta por invitación).
- Textos en es/en/pt.

## 4. Pruebas
- Vitest con funciones puras: matriz de permisos owner/adult, frontera plataforma/familia, último owner (familia y plataforma), orden de niveles, caducidad y máximo 72 h de concesiones, máximo 3 adultos.
- Migración: comprobación de huella antes/después dentro de la propia migración y consulta posterior; tu cuenta sigue siendo owner de plataforma y titular de su familia.

## Procedimiento manual: retirar la doble identidad
1. Con tu cuenta actual (owner, legacy), en «Personal», dar de alta un email dedicado (p. ej. plataforma@mediaatlastv.com) como `owner`.
2. Abrir la invitación recibida, fijar contraseña y activar TOTP.
3. Entrar en `/plataforma` con la cuenta nueva y comprobar todas las pantallas.
4. Con la cuenta nueva, suspender la fila de plataforma de la cuenta antigua (se permite porque ya hay otro owner activo).
5. Con la cuenta nueva, retirar `legacy_dual_identity`. La cuenta antigua queda solo como titular de su familia y desaparece el aviso.

## Adultos con sesión propia: pruebas antes de publicar
Hoy un adulto vinculado entra con su Google y la app le abre la cuenta del titular (magic link). Tras el cambio entra con su propia cuenta y el servidor le da acceso a la familia como `adult`.
Pruebas en la vista previa, antes de publicar:
1. Web, titular: Google → ve sus perfiles, canales e historial; puede cambiar PIN, invitar y conceder soporte.
2. Web, adulto: Google con el email vinculado → ve los mismos perfiles, canales e historial; puede editarlos; el servidor rechaza PIN, invitar/quitar, borrar cuenta, transferir y soporte (prueba llamando a cada función).
3. TV/Android con QR: código aprobado desde el móvil del titular y luego desde el móvil del adulto → ambos ven la familia en la TV.
4. Comparar la huella de datos de ambos antes y después.
Sesiones antiguas: al publicar se cierran las sesiones de adultos que hoy usan la sesión del titular, para que vuelvan a entrar con su propia cuenta.
- Cómo: esas sesiones se crearon con un enlace mágico (método «magiclink/otp» en el token), mientras que el titular entra con Google (método «oauth»). Se guarda una fecha de corte (la de publicación). El servidor rechaza, en cuentas titulares con adultos vinculados, los tokens de enlace mágico emitidos antes del corte, y la app cierra la sesión solo en ese dispositivo y muestra «Vuelve a entrar con tu cuenta».
- El titular no pierde su sesión: sus sesiones de Google y las de su TV aprobadas por QR desde su propio móvil siguen activas. No se borra nada en las tablas internas de inicio de sesión.
- Caso límite: si el titular entró con un enlace mágico propio (recuperación de PIN) antes del corte, esa sesión también se cierra y basta con volver a entrar con Google.
- Las sesiones de TV por QR de un adulto que hoy abren la cuenta del titular también son de enlace mágico, así que se cierran igual; el adulto vuelve a vincular la TV con QR desde su móvil.

## Riesgos
- Cambiar `parent_user_id = auth.uid()` por familia en RLS y servidor: es el mayor riesgo; se mitiga con la huella y aplicándolo primero en servidor (las RLS añaden acceso de miembros, no lo quitan).
- MFA: si se pierde el dispositivo TOTP del único owner, no hay recuperación automática; por eso conviene crear pronto una segunda cuenta owner.
- La app TV/Android usa el panel de padres publicado: hay que publicar tras el commit 3.
- Adultos con sesión propia: ver la sección de pruebas; el cierre de sesiones antiguas se prueba con una sesión de enlace mágico anterior al corte.
- Bloqueo de contraseña para padres: si falla, un padre podría acabar con una cuenta de contraseña; se prueba intentando entrar como padre con contraseña.

## Cómo comprobar y revertir
- Comprobar: consulta de huella por usuario (la dejo guardada), entrar como titular y como adulto y ver los mismos perfiles/canales/historial, y entrar en `/plataforma` con TOTP.
- Revertir: las tablas antiguas (`user_roles`, `linked_accounts`) no se borran; revertir el código a un commit anterior devuelve el comportamiento previo, y una migración inversa restaura `has_role` original.

## Fuera de alcance
Planes, suscripciones, cobro, límite de pantallas, Google Play Billing, renombrar la app, panel de padres en TV.
