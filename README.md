# Recojo Seguro: app de padres

PWA para celulares (React + Vite + TypeScript), con arquitectura hexagonal. Por defecto funciona
como demo, con los datos dentro del navegador. Con `VITE_API_URL` usa el portal de padres del
backend (`docs/portal-padres.md` del repositorio `backend`).

## Uso

```
npm install
npm run dev        # http://localhost:5200
npm run build      # versión instalable, en dist/
npm run preview    # http://localhost:5201
npm test
npm run lint
```

La cámara, los avisos y la instalación necesitan HTTPS (o `localhost`). Para probar en un celular,
publica `dist/` en un sitio con HTTPS.

## Demo o backend

Copia `.env.example` a `.env`:

- `VITE_API_URL=` vacío: la demo.
- `VITE_API_URL=/api`: el backend real, a través del proxy de `vite.config.ts` (desarrollo) o
  de `vercel.json` (publicado). Así la cookie `guardian_session` es del mismo sitio.

## Cuentas de la demo

| Persona | Documento | Código de invitación | Correo | Rostro |
|---|---|---|---|---|
| Carlos | 41528736 | K7M2-QX9P | carlos.rojas@correo.com | Sin registrar: el primer ingreso lo pide |
| Ana | 40873315 | P4WN-8RT2 | ana.rojas@correo.com | Ya activo: el primer ingreso lo omite |

El primer ingreso valida documento y código, y crea la contraseña (mínimo 8 caracteres). Después se
entra con correo y contraseña. La demo sigue las reglas del backend: la invitación vence a las 72 h
y se anula tras 5 códigos errados; 5 contraseñas erradas bloquean 15 min.

El botón **Demo** simula entradas, salidas (con rostro, DNI o el último código generado), intentos
no autorizados y recordatorios, y permite empezar de cero. Como la demo no envía correos, tras
«Olvidé mi contraseña» ofrece abrir el enlace de recuperación. Se oculta con `VITE_SIMULATOR=false`.
Con `VITE_DEMO_FACE=true` la captura usa un rostro simulado, para recorrerla sin una persona.

## Endpoints usados (`/api/guardian-portal`)

| Pantalla | Endpoint |
|---|---|
| Invitación | `POST /invitation/validate`, `POST /account` |
| Ingreso y salida | `POST /login`, `POST /logout`, `GET /me` |
| Recuperar contraseña | «Olvidé mi contraseña» → `POST /password/forgot`; el enlace del correo (`/recuperar#token=…`) → `POST /password/validate` y `POST /password/reset`, y entra con la nueva |
| Cuenta y consentimientos | `PUT /me` (retirar el biométrico borra el rostro) |
| Hoy | `GET /students`, `GET /students/:id/status` (trae la respuesta a "¿lo reconoces?" en `pickup.recognition`), `GET /students/:id/status/detail`, `GET /students/:id/unauthorized-attempts?dateFrom=hoy` (solo tutores), `GET /students/:id/reminders` |
| Intento no autorizado | `GET /notifications?type=UNAUTHORIZED_ALERT` (si ya se leyó), `PUT /notifications/:id/read` al abrirlo |
| Recordatorio | El último recordatorio enviado del día; «Ya voy en camino» → `POST /students/:id/reminders/on-my-way` (lo ven el colegio y los demás tutores, y pausa los recordatorios hasta `pausedUntil`, 30 minutos; después se puede responder otra vez) y marca leído su aviso (`PUT /notifications/:id/read`) |
| Salida: "No lo reconozco" | `POST /students/:id/pickups/:pickupId/rectify`; con un reporte abierto responde 409 y la app dice que no se guardó |
| Historial | `GET /students/:id/history/days` (últimos 30 días; por día, la primera entrada y la última salida) |
| Registrar rostro | `GET /face-parameters`, `PUT /me/enrollment` |
| Quién recoge | `GET/POST/DELETE /students/:id/guardians`, `GET /students/:id/status` (rostro), `GET /api/document-types` |
| Código de recojo | `school.codeValidity` de `GET /me` (cuánto durará, y si por hoy ya cerró a las 18:00), `POST /students/:id/pickup-codes`, `GET /students/:id/pickup-codes?status=VALID`, `DELETE /students/:id/pickup-codes/:codeId` («Anular código») |
| Cuenta: mis datos | `PUT /me` (nombre, correo, celular) |
| Mensajes del colegio | `GET /messages` (los 100 más recientes, y `unread` para la pestaña), `POST /messages/:id/read` al abrirlo. Solo los reciben los tutores. «Importante» y «Enterado» existen solo en la demo |
| Avisos (Web Push) | `GET /push/public-key`, `POST /push/subscriptions` al activar los avisos y en cada ingreso, `DELETE /push/subscriptions` al salir |

Listo en `guardian-portal-api.ts` pero sin pantalla: `PUT /students/:id/guardians/:gid/enrollment`
(el tutor registra el rostro de un adulto sin cuenta).

`public/sw.js` abre el aviso push en su pantalla según `data.type`: `EXIT` → `/salida/:pickupId`,
`UNAUTHORIZED_ALERT` → `/intento/:pickupId`, `REMINDER` → `/recordatorio/:notificationId`,
`SCHOOL_MESSAGE` → `/mensajes/:schoolMessageId`; y avisa a la app abierta para que recargue lo que
muestra.

## Lo que falta en el backend

- Las entradas del historial dependen de que la estación use `POST /api/arrivals/station`.
- El recordatorio no dice a qué otros tutores llegó (sí quiénes respondieron).
- El texto de un código solo se ve en el celular que lo generó (el backend guarda su hash).
- El rostro del padre queda activo sin revisión del colegio.

Las reglas de `src/domain/face` que dicen "Shared with Administrador" deben cambiarse en los dos.
