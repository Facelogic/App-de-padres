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
no autorizados y recordatorios, y permite empezar de cero. Se oculta con `VITE_SIMULATOR=false`.
Con `VITE_DEMO_FACE=true` la captura usa un rostro simulado, para recorrerla sin una persona.

## Endpoints usados (`/api/guardian-portal`)

| Pantalla | Endpoint |
|---|---|
| Invitación | `POST /invitation/validate`, `POST /account` |
| Ingreso y salida | `POST /login`, `POST /logout`, `GET /me` |
| Cuenta y consentimientos | `PUT /me` (retirar el biométrico borra el rostro) |
| Hoy | `GET /students`, `GET /students/:id/status`, `GET /students/:id/status/detail` |
| Salida: "No lo reconozco" | `POST /students/:id/pickups/:pickupId/rectify` |
| Registrar rostro | `GET /api/face-parameters`, `PUT /me/enrollment` |
| Quién recoge | `GET/POST/DELETE /students/:id/guardians`, `GET /students/:id/status` (rostro), `GET /api/document-types` |
| Código de recojo | `POST /students/:id/pickup-codes` (el código se guarda en el celular hasta que vence) |
| Cuenta: mis datos | `PUT /me` (nombre, correo, celular) |

Listo en `guardian-portal-api.ts` pero sin pantalla: `PUT /students/:id/guardians/:gid/enrollment`
(el tutor registra el rostro de un adulto sin cuenta).

## Lo que falta en el backend

- `GET /api/face-parameters` no figura como permitido para padres. Si responde 403, la app pide
  registrar el rostro en la secretaría.
- Intentos no autorizados, recordatorios, mensajes, historial y "quién lo dejó": no hay endpoints.
  Mensajes e Historial funcionan en la demo; con el backend dicen que llegarán pronto.
- Códigos: no hay endpoint para listarlos ni anularlos. La app muestra los generados en ese celular.
- La respuesta a "¿lo reconoces?" no vuelve en el estado: la app la recuerda en el celular.
- Avisos con la app cerrada: falta un endpoint para guardar la suscripción Web Push (VAPID).
  `public/sw.js` ya recibe `{ title, body, url, tag }`.
- No hay teléfono del colegio ni recuperación de contraseña.
- El rostro del padre queda activo sin revisión del colegio.

Las reglas de `src/domain/face` que dicen "Shared with Administrador" deben cambiarse en los dos.
