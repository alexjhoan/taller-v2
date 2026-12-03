# Plan 011 — Asignación de mecánico por item del checklist

Estado: aprobada

---

## 1. Archivos y responsabilidades

| Archivo | Responsabilidad |
|---|---|
| `src/hooks/useWorkOrders.ts` | Tipo compartido `ChecklistItem` + `parseWorkOrder` (añadir campo `assigned_to` y normalización de lectura) |
| `src/components/AdminOrderDetail.tsx` | Modal crear/editar item (checkboxes de mecánicos), chips de visualización, preservación en PATCH optimista, exclusión del usuario en sesión, respeto a `isLocked` |
| `src/components/ReceptionCheckinWizard.tsx` | Asignación en creación/edición de items antes de enviar; payload online/offline con `assigned_to` |
| `src/components/TechnicianOrderDetail.tsx` | Chips SOLO LECTURA en cada item del checklist |
| `src/components/ClientQuotationPortal.tsx` | Preservar `assigned_to` en PATCH de notas sin exponerlo |
| `src/hooks/useUsers.ts` | `useUsers`/`useUsersMap` para resolver nombres; filtro `mechanic` + `active` + excluir usuario en sesión |
| `src/utils/checklist.ts` (nuevo) | Helpers puros: `normalizeAssignedTo`, `getAssignedLabels`, `filterAssignableMechanics`; tests `node --test` en `tests/checklist.test.mjs` |

---

## 2. Funciones puras (con RF cubierto)

| Función | Entrada / Salida | RF |
|---|---|---|
| `normalizeAssignedTo(input: unknown): number[]` | `number[] \| "[3,5]" \| "3" \| 3 \| null \| undefined` → `number[]` (vacío = []) | RF-17 |
| `getAssignedLabels(ids: number[], usersMap: Map<number, User>): string[]` | IDs + mapa → `["Juan Pérez", "Usuario no disponible"]` | RF-7, RF-10 |
| `filterAssignableMechanics(users: User[], currentUserId: number): User[]` | Todos los users + id sesión → solo `role==='mechanic' && active===1 && id!==currentUserId` | RF-16 |

---

## 3. Algoritmos en pseudocódigo

### Guardado con preservación del campo (RNF-4, RF-14)
```
func saveChecklist(localItems, remoteItems, modifiedIndices):
    // localItems: copia local completa con assigned_to
    // remoteItems: checklist devuelto por GET /api/orders/{id} (puede no tener assigned_to en items viejos)
    // modifiedIndices: índices de items que esta vista modificó (title, completed, notes, assigned_to)
    
    result = []
    for i in 0..len(localItems)-1:
        if i in modifiedIndices:
            // este item se modificó: usamos la copia local completa
            item = localItems[i]
        else:
            // item NO modificado: tomamos assigned_to de local (si existe) y resto de remote
            item = remoteItems[i].copy()
            if 'assigned_to' in localItems[i]:
                item.assigned_to = localItems[i].assigned_to
        result.push(item)
    return result
```

### Selector con exclusión del usuario sesión (RF-16)
```
func buildSelectOptions(users: User[], currentUserId: number): Option[]
    return users
        .filter(u => u.role === 'mechanic' && u.active === 1 && u.id !== currentUserId)
        .map(u => { value: u.id, label: `${u.first_name} ${u.last_name}` })
```

### Visualización con fallback (RF-7, RF-10)
```
func renderAssignedLabels(item, usersMap):
    if !item.assigned_to or item.assigned_to.length == 0:
        return "Sin asignar"
    labels = []
    for id in item.assigned_to:
        user = usersMap.get(id)
        if user:
            labels.push(`${user.first_name} ${user.last_name}`)
        else:
            labels.push("Usuario no disponible")
    return labels.join(", ")
```

---

## 4. Interfaz del item (shape)

**Antes (actual):**
```ts
interface ChecklistItem {
  id: string;
  title: string;
  category: string;
  priority: "ALTA" | "MEDIA" | "BAJA";
  completed: boolean;
  notes?: string;
}
```

**Después:**
```ts
interface ChecklistItem {
  id: string;
  title: string;
  category: string;
  priority: "ALTA" | "MEDIA" | "BAJA";
  completed: boolean;
  notes?: string;
  assigned_to?: number[];  // nuevo — vacío/ausente = "Sin asignar"
}
```

---

## 5. Decisiones justificadas

| Decisión | Alternativa descartada | Justificación |
|---|---|---|
| Helper `normalizeAssignedTo` en `src/utils/checklist.ts` (nuevo) | Añadir a `src/utils/ids.ts` | El tema es específico del checklist; no ensucia `ids.ts` que es de dominio general (FKs, arrays). Tests aislados. |
| Asignación en **modal existente** de AdminOrderDetail | Panel lateral / edición inline en la tabla | El modal ya tiene helpers, validación, error handling; cambiar el flujo actual incrementa riesgo. |
| Recepción: **modal al crear/editar item** | Edición inline en lista de items del paso 3 | El wizard ya usa modal para agregar item (`handleAddCheckItem`); reutilizar reduce código y mantiene consistencia. |
| Técnico: chips SOLO LECTURA | Toggle deshabilitado / select readonly | Chips son visualmente claros, no confunden con "completado", y ya se usa `CustomBadge` en la vista. |
| **Preservar sin merge** (RNF-4) | Merge con checklist remoto antes de guardar | El patrón actual de PATCH optimista ya es "último escrito gana" para title/completed/notes; cambiar a merge requiere refrescar del servidor antes de cada guardado (más latencia y complejidad). Preservar solo el campo nuevo mantiene compatibilidad 100% con el patrón actual. |
| **Excluir usuario en sesión** (RF-16) | Permitir autoasignación | Decisión del usuario para evitar autoasignaciones accidentales; consistente con "evitar trabajo extra". |
| Portal: **preservar sin exponer** (RF-14) | No tocar el portal / omitir campo en PATCH | El portal ya escribe el checklist completo al guardar notas; omitir el campo borraría la asignación. Preservar es cero riesgo y cero UI nueva. |

---

## 6. Estrategia de tests

| Nivel | Qué | Dónde |
|---|---|---|
| Unitarios (node --test) | `normalizeAssignedTo` (number[], "[3,5]", "3", 3, null, undefined → number[]); `getAssignedLabels` (map con/sin user → "Usuario no disponible"); `filterAssignableMechanics` (excluye current user, filtra role/active) | `tests/checklist.test.mjs` (patrón `tests/ids.test.mjs`) |
| Integración manual (verificación) | CF-1/CF-2: `npm run typecheck` + `npm run build` ✅ | Terminal |
| | CF-3: 3 vistas — admin crea item con 2 mecánicos, edita quita 1 → "Sin asignar"; recepción crea orden con 1 mecánico por tarea, verifica en admin; técnico ve chips y NO controles | Browser real |
| | CF-4: ID inexistente → "Usuario no disponible" sin romper lista | Browser real |
| | CF-5: Items legacy sin campo → "Sin asignar" y asignables | Browser real |
| | CF-6 (nuevo): en cada vista (admin, técnico, recepción, portal) el campo `assigned_to` se preserva al guardar cambios en otros campos | Browser real |

---

## 7. Estado del spec

`specs/011-checklist-mechanic-assignment/spec.md` → **Estado: aprobada**