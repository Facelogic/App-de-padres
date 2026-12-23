# Pedido al backend: pendientes de la app de padres

**Fecha:** 23/12/2026 · **Revisado contra:** el backend de prueba desplegado y `Facelogic/backend`, commit `8641545` · **Para:** equipo de backend

Probamos la app de padres (`parents_app`) contra el backend de prueba con una cuenta de padre. El portal (`/guardian-portal/*`) cubre el ingreso, la invitación, los hijos, el estado del día, los códigos de recojo, el rostro y los avisos. Quedan estos puntos, ordenados por prioridad.

## 1. "Olvidé mi contraseña" responde 500 (prioridad alta)

**Qué pasa:** el 23/12/2026, `POST /guardian-portal/password/forgot` respondió `500` con el correo de una cuenta de padre activa. El padre no puede recuperar su contraseña. La app solo puede decirle que algo falló en el servidor.

**Causa probable:** en `guardian-portal.service.ts`, `forgotPassword()` llama a `buildResetUrl()`. Esa función lanza un `Error` común si falta `GUARDIAN_PORTAL_URL`, porque en producción `config.guardianPortal.url` queda vacío. Como no es un `HttpError`, sale como `500`. Ocurre antes de guardar el `PasswordReset` y de enviar el correo, así que no se envió nada. Si el correo fallara, la respuesta sería `502`.

**Pedido:**

- Configurar `GUARDIAN_PORTAL_URL` en el despliegue con la dirección de la app de padres. El enlace queda `<GUARDIAN_PORTAL_URL>/recuperar#token=...`, la ruta que la app ya atiende.
- Comprobar que el envío de correos funciona en ese entorno.
- Opcional: validar esa configuración al arrancar, o responder con un error claro, en vez de un `500` genérico.

## 2. El historial no trae las entradas (prioridad media)

**Qué pasa:** `GET /guardian-portal/students/:studentId/history` lista solo los retiros (`findPickups` en `guardian-portal-messages.service.ts`). La app muestra por día la entrada y la salida, pero con estos datos solo puede mostrar la salida. Un día que el alumno vino y nadie registró su salida tampoco aparece.

La entrada del día ya existe: `GET /students/:studentId/status` la devuelve hoy, y el backend registra notificaciones `ARRIVAL`.

**Pedido:** incluir las entradas en el historial, o crear una ruta aparte. Por cada día de los últimos 30 haría falta:

- la hora de entrada y quién lo dejó, si se sabe;
- la salida, como ahora: hora, quién recogió, parentesco, método y foto.

Con `dateFrom`, `dateTo` y paginación por días, como el historial actual.

## 3. "Ya voy en camino" no tiene ruta (prioridad baja)

**Qué pasa:** cuando llega un recordatorio de recojo (`GET /students/:studentId/reminders`), el padre puede responder "Ya voy en camino". No hay ruta para enviarlo, así que la app solo lo recuerda en ese celular. Ni el colegio ni los otros tutores se enteran, y el backend sigue enviando los recordatorios siguientes.

**Pedido:** una ruta para responder al recordatorio del día, por ejemplo `POST /guardian-portal/students/:studentId/reminders/on-my-way`. Que el backend:

- guarde quién respondió y a qué hora;
- deje de enviar los recordatorios siguientes de ese día;
- lo devuelva en `GET /reminders`, para que los otros tutores lo vean.

## 4. Mensajes del colegio a las familias (para decidir)

**Qué pasa:** la pestaña "Mensajes" de la app dice "Pronto". `GET /guardian-portal/notifications` solo trae los avisos automáticos de la app (`ARRIVAL`, `EXIT`, `UNAUTHORIZED_ALERT`, `REMINDER`). No hay forma de que el colegio escriba a las familias.

**Pedido:** decidir si el colegio podrá enviar comunicados desde el panel. Si se hace, la app necesita:

- una lista de mensajes con título, texto, fecha, remitente y si se leyó;
- marcarlos como leídos;
- un aviso por Web Push cuando llega uno.

Lo podemos revisar juntos cuando lo planifiquen.
