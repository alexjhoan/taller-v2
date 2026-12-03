# Tareas 011 — Asignación de mecánico por item del checklist

Estado: pendiente

---

- [ ] **T1. Helpers puros + tests unitarios.** RF-17, RF-7, RF-10, RF-16
  - Crear `src/utils/checklist.ts` con `normalizeAssignedTo`, `getAssignedLabels`, `filterAssignableMechanics` (tipados, JSDoc, edge cases: number[], "[3,5]", "3", 3, null, undefined → number[]; usersMap sin user → "Usuario no disponible"; excluir currentUserId).
  - Tests en `tests/checklist.test.mjs` (`node --test`): 12+ casos cubriendo formatos, usuarios faltantes, exclusión del usuario en sesión.
  - **Hecho cuando:** `node --test` pasa en verde y `npm run typecheck` pasa.

- [ ] **T2. Tipos compartidos + parseWorkOrder.** RF-1, RF-17
  - En `src/hooks/useWorkOrders.ts`: añadir `assigned_to?: number[]` al tipo `ChecklistItem` exportado; en `parseWorkOrder` normalizar `assigned_to` con `normalizeAssignedTo` antes de devolver la orden.
  - **Hecho cuando:** `npm run typecheck` pasa sin errores en `useWorkOrders.ts` y archivos que importan `ChecklistItem` (AdminOrderDetail, TechnicianOrderDetail, ReceptionCheckinWizard, ClientQuotationPortal).

- [ ] **T3. AdminOrderDetail: modal + chips + exclusión + preservación.** RF-1, RF-2, RF-3, RF-12, RF-13, RF-16, RNF-4, RF-8
  - En `src/components/AdminOrderDetail.tsx`:
    - Importar `filterAssignableMechanics`, `getAssignedLabels`, `useUserContext` (para `user.id`).
    - En modal de crear/editar item: sección "Mecánicos" con checkboxes de `filterAssignableMechanics(users, currentUserId)`; `onChange` actualiza `newCheckItem.assigned_to` (number[]).
    - En `handleAddCheckItem` / `handleUpdateCheckItem`: incluir `assigned_to: newCheckItem.assigned_to ?? []` en el objeto del item.
    - Visualización: debajo del título del item, chips con `getAssignedLabels(item.assigned_to ?? [], usersMap)` o "Sin asignar".
    - En `toggleCheckItem`, `handleAddCheckItem`, `handleUpdateCheckItem`, `handleDeleteCheckItem`, `handleSaveCheckItemNotes`: `assigned_to` del resto de items se copia intacto al payload (preservación RNF-4).
    - Guardas `if (isLocked) return` en todos los handlers que modifican el checklist (ya existen para otros campos; añadir que también respetan la asignación).
  - **Hecho cuando:** `npm run typecheck` pasa; en admin: crear item con 2 mecánicos → chips aparecen; editar quita 1 → chip desaparece; quitar todos → "Sin asignar"; recargar orden → asignación persiste; `isLocked` bloquea controles.

- [ ] **T4. Recepción: asignación en wizard + payload online/offline.** RF-4, RF-5, RF-6, RNF-4
  - En `src/components/ReceptionCheckinWizard.tsx`:
    - `assigned_to` en `newCheckItem` (number[]); en `handleAddCheckItem` / `handleUpdateCheckItem`: incluir `assigned_to` en el objeto.
    - UI: modal al crear/editar item (reutilizar patrón de AdminOrderDetail: sección "Mecánicos", checkboxes `filterAssignableMechanics(users, currentUserId)`); item nuevo nace sin asignar.
    - Payload online (`createOrder`): `checklist` incluye `assigned_to` por item.
    - Payload offline (`localForage.addToQueue`): mismo payload con `assigned_to`.
  - **Hecho cuando:** en recepción: agregar item con 1 mecánico → al enviar, la orden creada muestra el chip en admin y técnico; `npm run typecheck` pasa.

- [ ] **T5. Técnico: chips SOLO LECTURA + preservación en PATCH.** RF-7, RF-8, RNF-4
  - En `src/components/TechnicianOrderDetail.tsx`:
    - Importar `getAssignedLabels`, `useUsersMap`.
    - Visualización: debajo del título, chips con `getAssignedLabels(item.assigned_to ?? [], usersMap)` o "Sin asignar"; SIN controles (no checkboxes, no botones).
    - En `handleAddCheckItem`, `handleUpdateCheckItem`, `handleDeleteCheckItem`, `toggleCheckItem`, `handleSaveCheckItemNotes`: `assigned_to` del resto de items se copia intacto al payload (RNF-4).
    - Respetar `isLocked` (orden entregada/cancelada = solo lectura, ya cubre los controles de checklist; chips siguen viéndose).
  - **Hecho cuando:** en técnico: ver orden con asignación → chips con nombres; sin controles; togglear completed/notas → recargar → asignación persiste; `npm run typecheck` pasa.

- [ ] **T6. Portal: preservación sin exponer.** RF-14
  - En `src/components/ClientQuotationPortal.tsx`:
    - En `handleSaveCheckItemNotes` y cualquier otro PATCH del checklist: el payload clona `assigned_to` de la copia local a cada item no modificado (igual que admin/técnico). Cero render de la asignación.
  - **Hecho cuando:** en portal con token real: añadir nota a item con asignación → recargar portal → abrir en admin → asignación sigue ahí; `npm run typecheck` pasa.

- [ ] **T7. Preservación en escrituras restantes (verificación cruzada).** CF-6, RNF-4
  - Revisar que en AdminOrderDetail, TechnicianOrderDetail, ReceptionCheckinWizard, ClientQuotationPortal: cada handler que hace PATCH del checklist copia `assigned_to` de la copia local al payload (ya cubierto en T3/T4/T5/T6; esta tarea es checklist final de que no quedó ninguno).
  - **Hecho cuando:** en cada vista, modificar otro campo (ej. toggle completed, editar nota) → recargar → la asignación del resto de items sigue intacta.

- [ ] **T8. Verificación estática.** CF-1, CF-2
  - `npm run typecheck` → 0 errores.
  - `npm run build` → 0 errores.
  - **Hecho cuando:** ambos comandos salen en verde.

- [ ] **T9. Verificación manual en las 3 vistas + criterios CF.** CF-3, CF-4, CF-5, CF-6
  1. **Admin**: crear item con 2 mecánicos → chips → editar quita 1 → chip desaparece → quitar todos → "Sin asignar" → recargar orden → asignación persiste. `isLocked` (orden entregada) bloquea controles.
  2. **Recepción**: crear orden con items (1 con 1 mecánico, 1 sin) → enviar → abrir en admin → chips correctos; recargar → persiste; orden offline (simular 503) → cola local → al volver online se envía con asignación.
  3. **Técnico**: abrir orden con asignación → chips con nombres; sin botones; togglear completed/editar nota → recargar → asignación persiste; orden entregada → chips solo lectura.
  4. **CF-4**: item con `assigned_to: [99999]` (ID inexistente) → "Usuario no disponible" sin romper la lista.
  5. **CF-5**: item legacy (orden vieja sin campo) → "Sin asignar" y se puede asignar.
  6. **CF-6**: en cada vista, cambiar campo ajeno → recargar → asignación intacta.
  - **Hecho cuando:** todos los casos anteriores se confirman en navegador real con sesión de admin + técnico + recepción.

---

Total: **9 tareas** (T1–T9). Ordenadas por dependencia. Tipo: ~20-30 min c/u. Cubren todos los RF (incluidos RF-14/16/17) y todos los criterios CF-1..CF-6.