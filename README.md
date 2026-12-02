# Recojo Seguro: app de padres

PWA para celulares (React + Vite + TypeScript), con arquitectura hexagonal. Todos los datos son
simulados: no llama a ningún servidor.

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

## Cuentas de la demo

| Persona | DNI | Código | Rostro |
|---|---|---|---|
| Carlos | 41528736 | 482915 | Sin registrar: el primer ingreso lo pide |
| Ana | 40873315 | 730264 | Ya activo: el primer ingreso lo omite |

El botón **Demo** simula entradas, salidas, alertas y la revisión del rostro, y permite empezar de
cero. Se oculta con `VITE_SIMULATOR=false`. Con `VITE_DEMO_FACE=true` la captura usa un rostro
simulado, para recorrerla sin una persona.

## Estado

- Fase 1 (hecha): ingreso, PIN, instalación, avisos, registro de rostro, Hoy, salida, alerta,
  intento no autorizado y recordatorio.
- Fase 2 (pendiente): Código, Quién recoge, Mensajes, Historial y el resto de Cuenta.

## Para conectar el backend

- `src/application/ports/index.ts` define lo que la app necesita. `src/adapters/driven/demo`
  lo simula; hay que escribir los adaptadores HTTP y cambiarlos en `src/composition/app.ts`.
- Avisos con la app cerrada: el backend debe enviar Web Push (VAPID). `public/sw.js` ya recibe
  `{ title, body, url, tag }`; falta suscribir el celular en `browser-notifier.ts`.
- El PIN de la demo se guarda sin cifrar en el navegador. El real se comprueba en el servidor.
- El rostro: las fotos quedan en memoria y las huellas no se guardan. Las reglas de captura de la
  demo están en `demo-backend.ts`; la real debe leer los parámetros del proveedor.
- El teléfono del colegio es ficticio (000000000).

Las reglas de `src/domain/face` que dicen "Shared with Administrador" deben cambiarse en los dos.
