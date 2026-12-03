/**
 * Utilidades puras para el checklist de una orden.
 * El campo nuevo `assigned_to` (asignación de mecánicos por item) viaja
 * dentro del JSON `checklist` de la orden y debe normalizarse/etiquetarse
 * de forma consistente en todas las vistas.
 */

/** Usuario mínimo que se usa en selectores y etiquetas. */
export interface MinimalUser {
  id: number;
  first_name: string;
  last_name: string;
}

/**
 * Normaliza `assigned_to` a `number[]` vacío.
 *
 * Acepta (según la spec RF-17):
 * - `number[]`  → se devuelve tal cual (filtrando no-números).
 * - `"[3,5]"` (JSON string)  → se parsea y se normaliza.
 * - `"3"` o `3` (escalar string/number)  → `[3]`.
 * - `null` / `undefined` / `""` / `"[]"` / `[]` → `[]`.
 * - cualquier otro valor → `[]` (defensa, no lanza).
 *
 * Se usa en `parseWorkOrder` (lectura) y en la creación/edición de items
 * para garantizar que el estado interno siempre sea `number[]`.
 */
export function normalizeAssignedTo(input: unknown): number[] {
  if (input === null || input === undefined) return [];

  // number[] directo
  if (Array.isArray(input)) {
    return input.filter((n): n is number => typeof n === 'number' && Number.isFinite(n));
  }

  // string: puede ser JSON array, escalar, o vacío
  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (trimmed === '' || trimmed === '[]') return [];
    // Intentar parsear JSON array
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed.filter((n): n is number => typeof n === 'number' && Number.isFinite(n));
      }
      // Escalar dentro del string: "3"
      const num = Number(trimmed);
      if (Number.isFinite(num)) return [num];
    } catch {
      // No es JSON válido; intentar como escalar simple
      const num = Number(trimmed);
      if (Number.isFinite(num)) return [num];
    }
    return [];
  }

  // number escalar
  if (typeof input === 'number' && Number.isFinite(input)) {
    return [input];
  }

  // Cualquier otro tipo → vacío (defensa)
  return [];
}

/**
 * Devuelve etiquetas legibles para la asignación de un item.
 *
 * - `ids` ya debe venir normalizado (salida de `normalizeAssignedTo`).
 * - `usersMap` es `Map<number, MinimalUser>` (salida de `useUsersMap`).
 * - Si un id no existe en el mapa → "Usuario no disponible" (RF-10).
 * - Si `ids` vacío → `["Sin asignar"]`.
 */
export function getAssignedLabels(
  ids: number[],
  usersMap: Map<number, MinimalUser>
): string[] {
  if (!ids || ids.length === 0) return ['Sin asignar'];

  return ids.map((id) => {
    const user = usersMap.get(id);
    if (user) return `${user.first_name} ${user.last_name}`;
    return 'Usuario no disponible';
  });
}

/**
 * Filtra la lista de usuarios para el selector de asignación.
 *
 * Reglas (RF-9, RF-16):
 * - Solo usuarios con `role === 'mechanic'`.
 * - Solo usuarios con `active === 1` (o `true`).
 * - Excluye al usuario en sesión (`currentUserId`).
 *
 * Devuelve array de objetos listos para `CustomSelect`/`checkbox`:
 * `{ value: number, label: string }` ordenado por nombre.
 */
export interface AssignableOption {
  value: number;
  label: string;
}

export function filterAssignableMechanics(
  users: Array<{ id: number; first_name: string; last_name: string; role: string; active: number | boolean }>,
  currentUserId: number
): AssignableOption[] {
  const filtered = users
    .filter(
      (u) =>
        u.role === 'mechanic' &&
        (u.active === 1 || u.active === true) &&
        u.id !== currentUserId
    )
    .sort((a, b) => `${a.first_name} ${a.last_name}`.localeCompare(`${b.first_name} ${b.last_name}`));

  return filtered.map((u) => ({
    value: u.id,
    label: `${u.first_name} ${u.last_name}`,
  }));
}