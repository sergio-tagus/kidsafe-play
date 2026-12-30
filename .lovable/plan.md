# App móvil nativa de SafeTube Kids (iPhone primero, Android preparado)

Una app nativa nueva en la carpeta `expo/`, con los mismos usuarios, datos y servidor que la web. No se tocan `android/`, `capacitor.config.ts`, `scripts/build-capacitor.mjs`, `build-android.yml`, `/plataforma` ni el modo TV. Una vez añadida, Lovable no permite quitar la app del proyecto.

## Lo que debes decidir al aprobar

Si apruebas sin comentar, aplico la opción recomendada.

1. **Acceso nativo.** Con el tipo de cuentas de este proyecto, Google y Apple se abren en la ventana segura del sistema y vuelven a la app, no en la hoja nativa de Apple. La hoja nativa exige pasar a las cuentas nuevas de Lovable, lo que obligaría a rehacer el acceso de web, TV y consola. **Recomendado:** ventana del sistema.
2. **Adulto que quiere irse.** Apple exige que quien crea una cuenta pueda borrarla. Si solo puede el titular, hay riesgo de rechazo. **Recomendado:** el adulto borra solo su propio acceso; los datos de la familia, solo el titular.
3. **Apple en la web.** Quien se registre con Apple no podría entrar en la web, que hoy solo tiene Google. Al guardar tus credenciales, Lovable puede enviar un mensaje que añade el botón a la web. **Recomendado:** aceptarlo; si prefieres la web intacta, descártalo.
4. **Nombre.** YouTube prohíbe usar variantes de su nombre en el de una app y «SafeTube» puede interpretarse así. Decide el nombre antes de crear la ficha en Apple. El Bundle ID `com.safetube.kids` no se podrá cambiar después.

## Fases y créditos

Referencia: la fase de familias y consola gastó unos 36 créditos (unas 2.700 líneas). Son estimaciones, no un precio cerrado. Tu saldo hoy es de 171,6.

| Fase | Resultado | Créditos |
|---|---|---|
| 1. Base | App creada, idiomas, acceso con Google, API y selector de perfil | 20-35 |
| 2. Niños | Inicio, canales, categorías, búsqueda, favoritos, historial y reproductor | 35-50 |
| 3. Padres | PIN, perfiles, canales, categorías, límites, avisos, historial, adultos y vincular TV | 30-45 |
| 4. Cuenta | Borrado en app y web, privacidad y Apple | 12-20 |
| 5. Tienda | iPad, pruebas, ficha y TestFlight | 15-25 |
| **Total** | | **112-175** |

Lovable devuelve hasta 20 créditos por el mensaje que añade la app, hasta el 31 de diciembre a las 23:59 (hora española), una vez por cuenta y con condiciones. Por eso la fase 1 empieza creando la app. Compilar y subir a TestFlight no gasta créditos; el simulador que abras tú, sí.

## Pantallas

- **Acceso:** Google y Apple, idioma y privacidad, tras una comprobación sencilla de adulto, porque aún no hay PIN. Si alguien entra con el correo oculto de Apple y no tiene familia, la app le explica cómo volver con su cuenta o invitación original.
- **Primer uso:** el titular crea el PIN antes de abrir la zona infantil. Hoy el servidor deja pasar cuando no existe PIN. Un adulto sin PIN creado verá que debe hacerlo el titular.
- **Niños:** cinco pestañas nativas: Inicio, Explorar (canales y categorías), Buscar, Favoritos e Historial.
- **Padres:** lista de secciones, sin panel de gráficas. Se cierra al salir o al pasar a segundo plano. Invitar, quitar, transferir, cambiar PIN y soporte solo aparecen al titular.
- **Vincular TV:** escribir el código o escanear el QR actual. La cámara se pide tras el PIN.
- **iPad:** diseño propio con varias columnas y giro libre. En iPhone gira solo el reproductor.
- **Nombre visible:** en un único sitio, `expo/app.json`; las pantallas lo leen de ahí.

## Reproductor

- Reproductor oficial en WebView con `baseUrl` `https://com.safetube.kids`, el formato que pide YouTube para evitar el error 153.
- Antes de cada vídeo, el servidor confirma canal activo y tiempo disponible. Si no, no hay reproducción.
- Play, ±10 s, favorito y siguiente quedan debajo del vídeo o a los lados en horizontal. Nada lo tapa: al terminar o agotarse el tiempo, el reproductor se retira y aparece otra pantalla.
- Si YouTube intenta cargar otro vídeo dentro del reproductor, la app lo para y pide permiso al servidor.
- Los enlaces de YouTube piden el PIN. Sin AirPlay ni imagen flotante.
- Registro cada 15 s con respuesta de «permitido» y tiempo restante. En segundo plano se para. La ampliación de 1 hora se detecta en unos 15 s.

## Borrado de cuenta (app y web)

- **Titular:** aviso de lo que se pierde, PIN y palabra de confirmación. Se borran perfiles, historial, favoritos, tiempos, avisos, canales, vídeos, categorías propias, PIN, invitaciones y su usuario. Los adultos pierden el acceso, pero conservan su cuenta vacía.
- **Personal de plataforma:** el servidor impide borrar la cuenta. Tu cuenta actual está en este caso hasta retirar la doble identidad.
- **Con Apple:** después se abre la página de Lovable que desconecta la app de su cuenta Apple.
- Se conserva el registro de accesos del equipo, sin nombres de niños, y se explica en la política de privacidad.

## Qué configuras tú

**Apple** (Apple Developer Program, 99 USD al año)
1. Alta en el programa y comprobación de que `com.safetube.kids` está libre.
2. Clave de App Store Connect con acceso Admin, para conectarla en Publicar.
3. App ID, Services ID y clave `.p8` de Sign in with Apple, con las direcciones que muestra Lovable en Usuarios → Ajustes → Apple. **Caduca cada 6 meses** y hay que renovarla.
4. Ficha de la app: categoría Niños y franja de edad, privacidad, derechos de contenido, precio, contacto y capturas de iPad.
5. Cuenta de prueba para el revisor, con una familia de ejemplo.

**Google**
1. Nada para el acceso: se mantiene el actual.
2. Declarar la app como dirigida a niños con la herramienta que enlazan las normas de la API de YouTube.

**Lovable:** publicar la web antes de subir a TestFlight; la app instalada usa el servidor publicado.

## Android: qué haría falta para sustituir la actual

- **Firma:** copiar a los secretos de Lovable tu keystore, contraseña y alias, que hoy usa GitHub.
- **versionCode:** superior al más alto subido a Google Play; hoy sale del número de ejecución de GitHub.
- **Google TV:** misma ficha y mismo paquete, con dos versiones. La nueva iría a móviles y la actual al canal exclusivo de Android TV. Habría que marcar la actual como solo TV, un cambio en `android/` que no haré ahora.
- Los usuarios de móvil tendrán que entrar de nuevo. En un mismo teléfono no pueden convivir ambas.

## Riesgos

| Riesgo | Respuesta |
|---|---|
| Apple rechaza YouTube en una app infantil: el reproductor envía datos a Google y puede mostrar anuncios que no controlamos | Es el riesgo principal. TestFlight pronto, explicación al revisor y ningún anuncio ni analítica nuestros. No puedo garantizar la aprobación |
| Un titular entra con Apple y crea otra familia vacía | Pantalla de ayuda y prueba con correo oculto |
| El correo para recuperar el PIN no llega a direcciones ocultas de Apple | Registrar el remitente en Apple y probarlo |
| El revisor no puede entrar por la verificación de Google | Cuenta preparada y alternativa con Apple |
| Las versiones instaladas siguen usando servidor antiguo durante meses | API con contrato y versiones; cambios solo aditivos |
| Hay una sola base de datos para prueba y producción | Borrado probado solo con familias de prueba, nunca con la tuya |

## Pruebas

- **Titular:** ve lo mismo que en la web y puede hacer todo.
- **Adulto:** gestiona perfiles y canales; el servidor rechaza invitar, cambiar PIN, transferir y borrar la familia.
- **Límite agotado:** no arranca, se para durante el vídeo, crea el aviso y se reanuda al ampliar.
- **Canal no aprobado o desactivado:** no aparece y el servidor rechaza abrirlo aunque se conozca el vídeo.
- **Borrado:** titular, adulto, titularidad transferida, personal de plataforma y reintento tras un fallo. Se comprueba que no quedan filas y que otras familias no cambian.
- **PIN y sesión:** sin PIN, caducado y sin sesión.
- Vista rápida, simulador de iPhone y iPad, y por último un iPhone real: acceso, vídeo, segundo plano y QR. Además, pruebas actuales de la web y repaso de web y TV.

## Detalles técnicos

**Servidor.** La app no puede llamar de forma estable a las funciones de la web, así que se añade una API en `src/routes/api/public/app/` que invoca esas mismas funciones con el token del usuario. Pasan por `requireFamily`, `requireFamilyOwner` y `requireParentUnlocked` sin copiar reglas. Lo primero será probar esta llamada con respuestas 200, 401 y 403; si falla, la lógica común irá a un módulo compartido, sin cambiar la web.

Grupos: `me`, `pin`, `children`, `videos`, `playback`, `favorites`, `history`, `channels`, `categories`, `alerts`, `family`, `tv-link`, `account`. Vincular TV desde la app exigirá además el PIN. Las acciones de cuota siguen solo en la consola.

**Archivos nuevos**
- `expo/`: `app/` (rutas), `components/`, `lib/` (acceso, idiomas, API generada, reproductor), `assets/`, `app.json`, `store.config.json`.
- `src/lib/api-route.ts`, `api-auth.server.ts`, `supabase-auth-api.server.ts`, `api-schemas/`, `family-api.server.ts`, `account.functions.ts`, `account-rules.ts` y sus pruebas.
- `scripts/gen-api.ts`, `scripts/api-contract.ts`, `src/routes/api/public/version.ts`.

**Archivos que cambian:** `kids.functions.ts` (nueva autorización de reproducción), `parent/family.tsx` (borrar cuenta), `privacy.tsx`, `i18n.tsx`, `vite.config.ts`, `package.json` y `AGENTS.md`.

**Base de datos:** una migración aditiva con funciones de borrado transaccionales, solo para el servidor. No se eliminan tablas ni columnas. Casos encontrados al revisar el esquema:
- El uso de YouTube se borra antes que los canales: su trigger reinsertaría filas y bloquearía el borrado.
- Las categorías se borran expresamente; si no, quedarían sin dueño.
- Tras una transferencia, el usuario que da identidad a la familia puede ser un adulto. Borrarlo eliminaría los datos en cascada; en ese caso se anonimiza y bloquea.

## Ideas opcionales, no incluidas

- Bloqueo temporal tras varios PIN incorrectos; hoy no existe.
- Guardar si cada vídeo está marcado como «Creado para niños», que YouTube pide consultar.
- Límite diario según la hora local; hoy cambia de día en hora UTC.
