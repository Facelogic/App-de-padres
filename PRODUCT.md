# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Tutores legales** (papá, mamá u otro tutor) de alumnos de colegios en Perú. Reciben una
  invitación del colegio y gestionan la seguridad del recojo: quién puede recoger, códigos de un
  solo uso para otra persona, su propio rostro y sus consentimientos.
- **Adultos autorizados** (abuela, tío, etc.) que el tutor agrega desde la app. Reciben su propia
  invitación por correo y tienen cuenta, pero no gestionan quién recoge ni generan códigos.

Su trabajo con la app: saber al momento cuándo su hijo entró y salió del colegio, y con quién
salió; reaccionar si algo no está bien.

## Product Purpose

La app de padres de **Recojo Seguro** (parte del sistema FACELOGIC) lleva al celular de la familia
la entrada y la salida de cada alumno: la hora, la puerta, quién lo recogió, cómo se validó
(rostro, código, DNI o manual) y la foto del momento. Permite marcar «No reconozco a esta persona»,
que envía una alerta urgente al colegio.

Éxito: ninguna salida pasa sin que la familia lo sepa, y una salida dudosa llega al colegio en
segundos.

## Positioning

La validación ocurre en la puerta del colegio con reconocimiento facial (la estación,
`station_app`), y la familia recibe la prueba de esa validación al instante. La app no es un canal
de mensajería escolar: es la confirmación de cada recojo.

## Operating Context

- Se instala como PWA desde el navegador, sin tienda de apps (Android con Chrome, iPhone con Safari
  desde iOS 16.4).
- Los padres la abren con prisa: al recibir el aviso, de pie o en el trabajo, y la revisan en
  segundos. Lo importante debe leerse de un vistazo.
- Celulares modestos: Android de gama baja, datos móviles limitados, señal irregular. La app debe
  cargar rápido, pesar poco y avisar cuando no hay conexión.
- Primer ingreso: documento + código de invitación (8 caracteres, llega por correo, vence a las
  72 h), luego una contraseña. Después, correo y contraseña; la sesión se mantiene con cookie.
- En el primer ingreso se ofrecen, en orden: instalar la app, activar avisos y registrar el rostro
  (se puede omitir con «Ahora no»).
- Sistema completo: `Administrador` (panel del colegio), `station_app` (puerta), backend
  `Facelogic/backend` (`docs/portal-padres.md`, API `/api/guardian-portal`).

## Capabilities and Constraints

- Fase 1 hecha: invitación y cuenta, ingreso, instalación, avisos locales, registro del rostro, Hoy,
  detalle de salida y rectificación, intento no autorizado y recordatorio (estos dos, solo en la
  demo).
- Fase 2 hecha: Código de recojo, Quién puede recoger (agregar y quitar adultos), Mensajes,
  Historial y Cuenta completa (datos, lo que guarda el colegio, autorizaciones).
- Con el backend (desde su commit 51a0e17): historial (solo salidas), intentos no autorizados,
  recordatorios, avisos Web Push, la respuesta a «¿lo reconoces?» desde cualquier celular, y la
  lista y anulación de códigos. Mensajes del colegio sigue solo en la demo.
- El backend aún no ofrece: mensajes del colegio a las familias, entradas en el historial,
  respuesta «Ya voy en camino», ni teléfono del colegio.
- Recuperar contraseña: enlace por correo (`/recuperar#token=…`, vence en 1 hora); al guardar la
  nueva, entra con ella y se cierran las demás sesiones.
- Los adultos que agrega un tutor reciben invitación por correo; el backend dice que no reciben
  avisos de salida.
- El rostro del tutor queda activo al registrarlo (sin revisión del colegio). Las fotos de la
  captura no salen del celular; se envía solo la huella facial.
- Datos personales bajo la Ley 29733 (Perú). Horas en hora de Lima. Solo español.
- Funciona como demo (datos en el navegador) sin `VITE_API_URL`.

## Brand Commitments

- Nombre visible: «Recojo Seguro», logo «RS». El nombre del colegio aparece en las pantallas.
- **Pendiente de decidir:** si la marca es única para todos los colegios, marca blanca por colegio
  o con FACELOGIC visible.
- Voz: frases cortas y concretas, tuteo, sin tecnicismos; dice qué pasó y qué hacer.

## Evidence on Hand

- Wireframes: `../App de padres · Recojo Seguro.pdf` (20 páginas). Cubren todas las pantallas de
  las fases 1 y 2.
- Datos de la demo ficticios (Colegio A, familia Rojas). No hay colegios, testimonios ni cifras
  reales: no inventarlos.

## Product Principles

1. **La salida primero.** Qué pasó, a qué hora y con quién, antes que cualquier otra cosa.
2. **Se entiende en segundos.** Cada pantalla se lee con prisa y con una mano.
3. **Liviana y tolerante a mala señal.** Nada que pese o dependa de una conexión perfecta.
4. **Datos mínimos y transparentes.** Decir qué se guarda, para qué y cómo borrarlo.
5. **Una alerta nunca se pierde.** Lo urgente es inconfundible y siempre tiene una acción clara.
