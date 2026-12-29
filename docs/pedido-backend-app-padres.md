# Respuestas al backend: app de padres

**Fecha:** 28/12/2026, actualizado el 29/12/2026 · **Revisado contra:** `Facelogic/backend`, commit `8239304` · **Para:** equipo de backend

Tres de los cuatro puntos del 23/12 están resueltos (`docs/cambios-qa-app-padres.md`) y la app ya usa las rutas nuevas: "Olvidé mi contraseña", las entradas en el historial y "Ya voy en camino". El 29/12 probamos la app con una cuenta real: ingresar, consultar, crear y anular un código de recojo y cambiar una autorización funcionan. Falta probar con datos reales "Olvidé mi contraseña", "Ya voy en camino" y un historial con registros (la cuenta no tiene ninguno en los últimos 30 días).

Aquí van las decisiones que faltaban para la app, dos problemas que encontramos al revisar el portal (puntos 4 y 5) y otro que vimos en esa prueba (punto 6). Las rutas y los nombres de campos son una propuesta: si prefieren otros, avísennos. Lo que toca al panel está en `Administrador/docs/pedido-backend-qa-panel-colegio.md`.

| Punto | Decisión | Qué necesitamos del backend |
|---|---|---|
| 1. Mensajes del colegio | Sí se hacen; los reciben solo los tutores | Rutas nuevas y Web Push |
| 2. "Ya voy en camino" y no llega | Los recordatorios se reanudan a los 30 minutos | Cambiar la regla que los detiene |
| 3. Vigencia del código de recojo | Se aplica la que configura el colegio | Usar `codeValidity` |
| 4. Reportar un recojo y luego reconocerlo | Problema: la alerta sigue abierta y la respuesta se rechaza | Aceptar la corrección del tutor |
| 5. Sesión de los padres | Problema: vence a las 12 horas | Sesión más larga |
| 6. Error 500 al abrir la app | Problema: `GET /me` falla a veces | Buscar la causa en los registros |

## 1. Mensajes del colegio a las familias

**¿Se hace?** Sí. El administrador del colegio escribe desde el panel, a todo el colegio o a un aula, y la familia lee en la pestaña "Mensajes".

- **Quién recibe:** solo los tutores. Los autorizados a recoger no los ven ni reciben la notificación.
- **Primera versión:** solo lectura. Sin respuestas, adjuntos, marca de "importante" ni confirmación de lectura.

Rutas propuestas:

| Ruta | Para qué |
|---|---|
| `GET /api/guardian-portal/messages` | Lista paginada, del más reciente al más antiguo, con el total sin leer |
| `POST /api/guardian-portal/messages/:id/read` | Marcar como leído. Repetirlo no da error |

Cada mensaje trae:

```json
{
  "id": "…",
  "title": "Reunión de padres",
  "body": "La reunión será el viernes a las 18:00.",
  "sentBy": "Ana Quispe",
  "audience": "Todo el colegio",
  "sentAt": "2026-12-28T15:00:00.000Z",
  "readAt": null
}
```

- `audience` es "Todo el colegio" o el nombre del aula. `body` es texto plano y conserva los saltos de línea.
- La lectura se guarda por tutor: que uno lo lea no lo marca como leído para el otro.
- Un tutor con dos hijos en el colegio recibe el mensaje una sola vez.
- Un mensaje eliminado por el colegio desaparece de la lista. La notificación que ya llegó al celular no se retira; si el padre la toca, la app le dice que el mensaje ya no está.
- Al enviarse, llega una notificación por Web Push con el título y el `id` del mensaje, para que la app lo abra. Esto depende de configurar las claves `WEB_PUSH_*`: hoy `push/public-key` responde `enabled: false` en el entorno de prueba.

## 2. Un tutor responde "Ya voy en camino" y no llega

**Qué pasa:** la primera respuesta detiene los recordatorios de todo el día, aunque el alumno siga en el colegio.

**Decisión:** la respuesta los pausa 30 minutos. Si después de ese tiempo el alumno sigue sin ser recogido, se reanudan.

- El máximo del día no cambia (`1 + reminderRepeats`). Si ya se envió el último, no sale ninguno más.
- Después de reanudarse, se mantiene el intervalo configurado (`reminderIntervalMin`).

Ejemplo con la configuración por defecto y salida a las 13:00:

| Hora | Qué pasa |
|---|---|
| 14:00 | Recordatorio 1/3 |
| 14:05 | Un tutor responde "Ya voy en camino" |
| 14:30 | No se envía: sigue la pausa |
| 14:35 | El alumno sigue en el colegio: recordatorio 2/3 |
| 15:05 | Recordatorio 3/3, si aún no lo recogieron |

**Falta un caso:** que alguien responda otra vez después de la pausa. Proponemos que cada respuesta nueva empiece otra pausa de 30 minutos y que `POST …/reminders/on-my-way` la acepte aunque ese tutor ya haya respondido ese día.

**Qué cambia en la app:** hoy trata la primera respuesta como definitiva. La adaptaremos cuando esté lista la regla; avísennos antes de desplegarla.

Los otros dos problemas de los recordatorios (alumnos ausentes y ejecución en Vercel) están en el punto 6 del documento del panel.

## 3. Vigencia del código de recojo

**Decisión:** el código vence según lo que configura el colegio (`codeValidity`) y ya no siempre a las 12 horas. Las reglas están en el punto 3 del documento del panel.

- La app ya muestra el vencimiento que llega en `expiresAt`; ese campo no cambia.
- La pantalla para crear un código dice "durante 12 horas". Para mostrar la vigencia correcta antes de crearlo, necesitamos que el portal devuelva el `codeValidity` del colegio, por ejemplo junto a los datos del colegio en el perfil.
- Si el código no se puede crear porque ya pasaron las 18:00, adaptaremos la app para mostrar el mensaje del `422` propuesto. El `409` ya lo usa para el límite diario de códigos por alumno.

## 4. Reportar un recojo y luego reconocer a la persona (prioridad alta)

**Qué pasa:** un tutor reporta un recojo ("No conozco a esta persona") y se crea la alerta del colegio. Si después se da cuenta de que sí la conoce y responde `authorized: true`, el backend responde `409` porque la alerta sigue abierta. El colegio nunca se entera de la corrección.

**Parte nuestra:** la app ignoraba ese `409` y mostraba la respuesta como confirmada. Ya está corregido: ahora muestra lo que devuelve `recognition` y, si la alerta sigue abierta, le pide al padre que llame al colegio. Cuando `canAnswer` llegue en `true`, la app volverá a ofrecer "Sí conozco a esta persona" sin más cambios.

**Pedido:** aceptar `authorized: true` aunque la alerta esté abierta. Proponemos que el backend:

- guarde la nueva respuesta del tutor y la hora, sin perder el vínculo con la alerta (`alertId`);
- la muestre en la alerta (`GET /api/alerts`), por ejemplo: "Ana Quispe indicó después que sí conoce a la persona";
- **no cierre la alerta**: la cierra el colegio, después de revisarla;
- devuelva `recognition.canAnswer: true` al tutor que reportó mientras la alerta siga abierta (hoy llega en `false`).

**Relacionado:** si el reporte lo hizo otro tutor, `recognition.canAnswer` llega en `true`, pero al responder se recibe `409`. Con el cambio anterior, su respuesta también se guardaría y la alerta seguiría abierta.

## 5. La sesión de los padres vence a las 12 horas (prioridad media)

**Qué pasa:** la sesión del portal dura 12 horas fijas (`SESSION_TTL_HOURS`), aunque el padre use la app. En la práctica tiene que ingresar con correo y contraseña casi todos los días, también cuando abre un aviso de recojo.

**Pedido:** que la sesión del portal dure 30 días y se renueve con el uso. Hoy no hay un valor propio para el portal, así que haría falta uno aparte: la sesión del panel no necesita cambiar.

Cerrar sesión y cambiar la contraseña con "Olvidé mi contraseña" deben seguir cerrando las sesiones como hoy.

## 6. Error 500 esporádico en el perfil (prioridad alta)

**Qué pasa:** `GET /api/guardian-portal/me` respondió `500` dos veces durante la prueba del 29/12, con la sesión vigente. Es la primera consulta de la app: si falla, el padre no ve nada.

| Hora aproximada (UTC) | Hora de Lima |
|---|---|
| 29/12/2026 16:36:34 | 11:36:34 |
| 29/12/2026 16:40:27 | 11:40:27 |

No pudimos reproducirlo: después hicimos 30 consultas a la misma ruta (15 seguidas, 12 a la vez y 3 tras pausas de 15 a 35 segundos) y todas respondieron `200`. No conocemos la causa ni guardamos el cuerpo de la respuesta.

**Parte nuestra:** la app ahora reintenta una vez las consultas (`GET`) que reciben un `5xx`. Los guardados no se reintentan, para no duplicarlos. Esto reduce el efecto, pero no corrige el error.

**Pedido:** revisar los registros del servidor a esas horas (`error-handler.ts` escribe ahí el error original) y corregir la causa.
