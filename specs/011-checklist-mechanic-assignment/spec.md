# Spec 011 — Asignación de mecánico por item del checklist

Estado: aprobada

## Contexto y objetivo

Hoy el checklist de trabajos de una orden es una lista de tareas sin dueño: cualquier
mecánico asignado a la orden ve todas las tareas como propias y el admin no puede
repartir el trabajo dentro de la orden. El objetivo es poder asignar, a cada item
del checklist, el mecánico (o varios) que lo va a ejecutar.

El checklist ya vive como JSON dentro de la orden y el front controla su esquema:
cada PATCH de orden envía el checklist completo y el backend lo persiste tal cual
(ya se verifica con `parts`, donde el backend conserva campos añadidos por el
front como `approvalStatus`). La decisión del usuario es aprovechar ese mismo
canal: la asignación viaja dentro del JSON del checklist y NO se toca el backend
ni se crean endpoints nuevos.

Asignación por item, varios mecánicos por tarea, editable desde el admin y desde
la recepción; el técnico solo consulta. El portal público del cliente NO muestra
la asignación interna, pero debe preservarla intacta al guardar.

## Usuarios

- **Admin**: edita órdenes desde el detalle de admin; asigna y quita mecánicos por
  tarea del checklist.
- **Usuario en recepción (rol admin o mechanic en el wizard de recepción)**: al
  crear la orden, asigna mecánicos a cada tarea del checklist.
- **Mecánico (técnico)**: ve en sus órdenes qué mecánico(s) trabajan cada tarea;
  no puede editar la asignación.
- **Cliente (portal público)**: ve el checklist de su orden sin información de
  asignación interna; sus acciones de guardado no alteran la asignación.

## Historias de usuario

- HU-1. Como admin, quiero asignar uno o varios mecánicos a cada tarea del
  checklist para saber quién ejecuta cada trabajo.
- HU-2. Como usuario en recepción (rol admin o mechanic), quiero elegir el mecánico
  de cada tarea al crear la orden para no tener que editar la orden después.
- HU-3. Como mecánico, quiero ver en cada tarea del checklist quién(es) la(ns)
  trabaja(n) para saber si es mi parte o de otro compañero.
- HU-4. Como admin, quiero quitar o cambiar la asignación de una tarea para
  reflejar cambios de personal.

## Definiciones

- **Item del checklist**: una tarea del checklist de la orden, con los campos
  actuales (`id`, `title`, `category`, `priority`, `completed`, `notes?`) más el
  campo nuevo de asignación.
- **Asignación del item**: lista de IDs de usuarios asignados a ESE item
  (propuesta de campo: `assigned_to?: number[]`). Vacía o ausente = "Sin asignar".
- **Orden bloqueada**: orden en estado entregado o cancelado; hoy todo el
  detalle es read-only. La asignación del checklist también queda read-only.
- **Usuario disponible**: usuario con rol `mechanic` y `active` (listado
  GET /users ya existente).
- **Usuario en sesión**: el usuario autenticado que opera la vista en ese momento.
- **Vistas escritoras del checklist**: admin (detalle de orden), técnico
  (completar/toggle de items), recepción (wizard de creación) y portal público
  del cliente (notas). Son las cuatro vistas que envían el checklist completo en
  un POST o PATCH de orden.
- **Normalización de lectura**: al leer `assigned_to` se acepta `number[]`,
  string tipo `"[3,5]"`, escalar (`3` o `"3"`) y `null`; el resultado canónico es
  `number[]`. Ausente o inválido → "Sin asignar". Misma tolerancia que el resto
  de la app aplica a este campo.

## Requisitos funcionales

- RF-1. CUANDO el admin abre el detalle de una orden, EL SISTEMA mostrará en cada
  item del checklist el (los) mecánico(s) asignado(s) a ESE item; cuando el item
  no tenga asignados, mostrará "Sin asignar".
- RF-2. CUANDO el admin asigna uno o varios mecánicos a un item del checklist, EL
  SISTEMA persistirá la asignación dentro del JSON del checklist mediante el
  mismo mecanismo actual de PATCH de orden (sin endpoint nuevo) y la reflejará
  en la vista sin recargar la página (patrón optimista existente).
- RF-3. CUANDO el admin quita todos los mecánicos de un item, EL SISTEMA dejará
  el item sin asignación y lo mostrará como "Sin asignar".
- RF-4. CUANDO un usuario en recepción (rol admin o mechanic) crea una orden, EL
  SISTEMA permitirá elegir el (los) mecánico(s) de cada tarea del checklist antes
  de enviarla; la asignación se guardará dentro del checklist de la orden creada
  (mismo payload actual de creación).
- RF-5. CUANDO se agrega una tarea nueva al checklist EN CUALQUIER vista
  (admin, técnico, recepción), EL SISTEMA la creará SIN asignación ("Sin
  asignar") en el acto de creación, sin proponer ningún mecánico por defecto; la
  asignación solo existirá si el usuario en recepción o el admin eligen mecánicos
  explícitamente para esa tarea. El técnico no tiene edición de asignación: sus
  items nuevos nacen "Sin asignar" y permanecen así hasta que admin o recepción
  los asignen.
- RF-6. MIENTRAS la recepción no ha enviado la orden, EL SISTEMA permitirá
  corregir la asignación de una tarea ya agregada (editar el item antes de
  enviar), igual que hoy se permite editar otros campos del item.
- RF-7. CUANDO el mecánico abre el detalle de una orden, EL SISTEMA mostrará en
  cada item del checklist el (los) mecánico(s) asignado(s) a ESE item como
  información de solo lectura (badge/etiqueta con el nombre); NO habrá control
  alguno para crear, editar ni quitar la asignación. La resolución ID→nombre usa
  el mismo mapa de usuarios existente (GET /users) que ya usa la app para mostrar
  el mecánico asignado a la orden.
- RF-8. MIENTRAS la orden esté bloqueada (entregado/cancelado), EL SISTEMA
  mostrará la asignación del checklist en solo lectura en todas las vistas (sin
  controles de edición), consistentemente con el resto de la orden.
- RF-9. CUANDO se asigna desde admin o recepción, EL SISTEMA ofrecerá para
  elegir usuarios con rol `mechanic` y `active`; LOS usuarios admin o inactivos
  NO se ofrecerán en el selector.
- RF-10. SI un item guardado contiene un ID de mecánico que ya no existe en el
  listado de usuarios (p. ej. usuario eliminado o inactivo), ENTONCES EL SISTEMA
  mostrará esa asignación como "Usuario no disponible" sin romper la
  renderización del resto del checklist.
- RF-11. SI el checklist contiene items previos SIN el campo de asignación
  (migración suave), ENTONCES EL SISTEMA los tratará como "Sin asignar" y
  permitirá asignar normalmente.
- RF-12. CUANDO el admin crea un item nuevo de checklist desde el detalle de la
  orden, EL SISTEMA permitirá asignar mecánico(s) en el mismo acto de creación
  (los campos del item nuevo incluyen la asignación).
- RF-13. CUANDO el admin edita un item existente del checklist, EL SISTEMA
  permitirá modificar su asignación además de los campos ya editables hoy.
- RF-14. CUANDO el cliente (portal público) guarda sus notas sobre items del
  checklist, EL SISTEMA preservará el campo `assigned_to` de todos los items en
  el payload de guardado; la asignación NO se muestra al cliente y NO se altera
  por su acción.
- RF-15. MIENTRAS una vista escritora (admin, técnico, recepción, portal)
  construye el checklist a guardar, EL SISTEMA preservará el valor de
  `assigned_to` de cada item en el payload enviado. Los items que la vista no
  puede editar o no toca conservan su `assigned_to` tal cual está guardado. Para
  el resto de campos de cada item rige el modelo actual de "último escrito gana"
  (sin merge entre sesiones concurrentes).
- RF-16. CUANDO se muestra el selector de mecánicos para asignar a un item (admin
  o recepción), EL SISTEMA excluirá del selector al usuario en sesión; ningún
  usuario puede asignarse a sí mismo.
- RF-17. CUANDO se lee el campo `assigned_to` de un item (cualquier vista), EL
  SISTEMA lo normalizará a `number[]` aceptando `number[]`, string tipo
  `"[3,5]"`, escalar (`3` o `"3"`) y `null`; el ausente o inválido se trata como
  "Sin asignar".

## Requisitos no funcionales

- RNF-1. Persistencia: la asignación viaja DENTRO del campo `checklist` de la
  orden en el PATCH/POST existente. No se añaden endpoints, tablas ni columnas.
- RNF-2. Respeto al bloqueo: la asignación hereda todas las reglas de solo
  lectura de la orden bloqueada que ya aplican al checklist (mismos sitios,
  mismos guardas).
- RNF-3. La visualización y edición de la asignación no empeora el
  comportamiento actual del checklist (toggles, notas, crear/editar/eliminar
  siguen funcionando igual).
- RNF-4. Compatibilidad: en las cuatro vistas escritoras del checklist (admin,
  técnico, recepción, portal), el payload de guardado reconstruye todos los
  items y, para cada uno de ellos, copia el campo `assigned_to` desde los datos
  de la orden en memoria (o desde la versión guardada del item cuando no está en
  memoria) incluso si la vista que guarda no edita esa asignación. NO se
  implementa merge de campos distintos de `assigned_to` entre versiones
  concurrentes del checklist: para el resto de campos rige el modelo actual de
  "último escrito gana". Un guardado desde una versión sin asignación (p. ej.
  cola offline antigua, que no contiene el campo) simplemente no aporta valor y
  el `assigned_to` guardado se mantiene; no hay corrupción de datos.

## Casos límite

- **Mecánico inactivo o inexistente** asignado previamente: se muestra "Usuario
  no disponible" (RF-10) y no bloquea la vista.
- **Item sin asignar**: badge "Sin asignar" en las vistas (admin, recepción,
  técnico).
- **Mismo mecánico en varios items**: permitido; no hay restricción de
  unicidad por ítem.
- **Quitar todos los mecánicos de un item**: el item vuelve a "Sin asignar"
  (RF-3). No se borra el item, solo su asignación.
- **Varios mecánicos en un mismo item**: permitido (array de IDs).
- **Usuario admin asignado a una tarea**: el selector solo ofrece mecánicos
  activos (RF-9), pero la spec NO prohibe que existan datos previos con un admin;
  se muestran por nombre como cualquier usuario (RF-10).
- **Orden bloqueada**: toda la interacción de asignación es solo lectura (RF-8).
- **Asignación en recepción cuyo `.includes(id)` compara número vs string**: la
  comparación debe normalizar IDs a número (igual que ya se hace con
  `assigned_user_id` de la orden) para que un checkbox aparezca marcado al
  editar.
- **Lectura con formatos heterogéneos de `assigned_to`** (`number[]`,
  `"[3,5]"`, escalar `3`/`"3"`, `null`): se normalizan igual que el resto de la
  app (RF-17); ausente → "Sin asignar".
- **El usuario en sesión es mecánico**: no aparece en su propio selector al
  asignarse items (RF-16).
- **Técnico crea items nuevos**: nacen SIN asignación (RF-5); no existe
  propuesta de asignación automática ni desde el mecánico de la orden.
- **Técnico elimina un item con asignación**: la asignación se pierde junto con
  el item, sin aviso especial (coherente con el borrado actual de items).
- **Selector vacío**: si no hay mecánicos activos o falla la carga de GET /users,
  el selector aparece vacío y la orden puede crearse/guardarse con items "Sin
  asignar" (sin bloqueo ni error fatal).
- **Orden creada offline**: la asignación elegida viaja en el payload encolado y
  se conserva hasta que la cola offline se sincroniza (mecanismo existente).
- **Concurrencia entre sesiones sobre el checklist completo**: sin merge (ver
  Fuera de alcance); cada guardado manda el checklist reconstruido en cliente.

## Fuera de alcance

- Cambios en el backend: endpoints, migraciones de BD, columnas, validaciones
  server-side.
- Asignación a nivel de orden completa: YA existe (`assigned_user_id`) y NO se
  toca en absoluto; no se usa como comodín ni valor propuesto para las tareas
  del checklist (RF-5).
- Notificaciones al mecánico asignado a una tarea.
- Reasignación masiva de varios items a la vez.
- Cambios visuales en el portal del cliente: la asignación NO se muestra al
  cliente; el único requisito del portal es preservar `assigned_to` en sus
  guardados (RF-14).
- Merge de checklist entre sesiones concurrentes: se mantiene el modelo actual
  de "último escrito gana" sobre el checklist completo, ahora con preservación
  explícita de `assigned_to` en las cuatro vistas escritoras (RNF-4).

## Criterios de finalización

- CF-1. `npm run typecheck` pasa.
- CF-2. `npm run build` pasa.
- CF-3. Verificación en las vistas:
   1. **Admin** (AdminOrderDetail): crear item con mecánico asignado, editar
      asignación, quitar asignación → "Sin asignar"; tras recargar la orden, la
      asignación persiste (viene del checklist guardado).
   2. **Recepción** (wizard): crear orden eligiendo mecánico(s) por tarea;
      verificar que la orden creada muestra la asignación en admin y en técnico.
   3. **Técnico** (TechnicianOrderDetail): ve los mecánicos de cada item y NO
      tiene controles para cambiarlos.
- CF-4. Comportamiento con mapa de usuarios: un ID asignado que no existe en
  GET /users se muestra como "Usuario no disponible" sin romper la lista.
- CF-5. Items legacy sin campo de asignación se muestran "Sin asignar" y son
  asignables.
- CF-6. Preservación en las cuatro vistas escritoras: guardar desde admin,
  técnico (toggle/notas), recepción y portal NO borra el `assigned_to` de los
  items que esa vista no edita.

## Dudas abiertas

No hay dudas pendientes: las decisiones sobre RF-5 (tarea nueva nace "Sin
asignar" en cualquier vista), RF-14/RNF-4 (preservación de `assigned_to` en las
cuatro vistas escritoras) y RF-16 (exclusión del usuario en sesión del selector)
están tomadas por el usuario.