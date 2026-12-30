# Pedido al backend: app de padres

**Fecha:** 30/12/2026 · **Revisado contra:** `Facelogic/backend`, commit `e860b2e` · **Para:** equipo de backend

Queda un punto pendiente. Los demás pedidos de este documento ya están resueltos (`docs/cambios-app-padres-diciembre.md` del backend) y la app los usa. Lo que toca al panel está en `Administrador/docs/pedido-backend-qa-panel-colegio.md`.

## 1. Error 500 esporádico (prioridad alta)

Es el punto 6 de la versión anterior. El commit `e860b2e` descarta las conexiones a la base de datos que quedaron sin uso, que era la causa encontrada. El 30/12, probando la app contra el entorno de prueba, volvió a salir un `500`:

- **Ruta:** `GET /api/guardian-portal/students/:id/unauthorized-attempts?dateFrom=2026-12-30&dateTo=2026-12-30&pageSize=20`
- **Hora aproximada:** 21:54 UTC (16:54 de Lima), en medio de varias consultas seguidas, no tras un rato sin tráfico.
- **Respuesta:** `{"error":"Error interno del servidor"}`

**Antecedente:** el 29/12 pasó dos veces en `GET /api/guardian-portal/me`, a las 16:36:34 y 16:40:27 UTC (11:36:34 y 11:40:27 de Lima). El mismo 30/12, cerca de las 21:15 UTC (16:15 de Lima), pasó una vez en `GET /api/students/:id/guardians`, desde el panel (punto 7 de su documento). Puede ser la misma causa.

**Efecto:** la app reintenta una vez las consultas (`GET`) que reciben un `5xx`, así que esta vez el padre no lo habría notado. Si también falla el reintento, le falta información en la pantalla. Los guardados no se reintentan, para no duplicarlos.

**Pedido:** revisar los registros del servidor a esa hora (`error-handler.ts` escribe ahí el error original), confirmar si el cambio de `e860b2e` ya estaba desplegado y corregir la causa.
