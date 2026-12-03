import { test, describe } from "node:test";
import { strict as assert } from "node:assert";
import {
  normalizeAssignedTo,
  getAssignedLabels,
  filterAssignableMechanics,
} from "../src/utils/checklist.ts";

describe("checklist utils", () => {
  // ===== normalizeAssignedTo =====
  describe("normalizeAssignedTo", () => {
    test("devuelve [] para null", () => {
      assert.deepStrictEqual(normalizeAssignedTo(null), []);
    });

    test("devuelve [] para undefined", () => {
      assert.deepStrictEqual(normalizeAssignedTo(undefined), []);
    });

    test("devuelve [] para array vacío", () => {
      assert.deepStrictEqual(normalizeAssignedTo([]), []);
    });

    test("devuelve array filtrado para number[] válido", () => {
      assert.deepStrictEqual(normalizeAssignedTo([3, 5, 7]), [3, 5, 7]);
    });

    test("filtra no-números de number[]", () => {
      // @ts-expect-error testing invalid input
      assert.deepStrictEqual(normalizeAssignedTo([3, "5", null, 7]), [3, 7]);
    });

    test("parsea JSON array string válido", () => {
      assert.deepStrictEqual(normalizeAssignedTo('[3,5,7]'), [3, 5, 7]);
    });

    test("parsea JSON array string con espacios", () => {
      assert.deepStrictEqual(normalizeAssignedTo(' [ 3 , 5 ] '), [3, 5]);
    });

    test("devuelve [] para JSON array vacío", () => {
      assert.deepStrictEqual(normalizeAssignedTo('[]'), []);
      assert.deepStrictEqual(normalizeAssignedTo('  []  '), []);
    });

    test("devuelve [] para string vacío", () => {
      assert.deepStrictEqual(normalizeAssignedTo(''), []);
      assert.deepStrictEqual(normalizeAssignedTo('   '), []);
    });

    test("devuelve array con escalar para string número", () => {
      assert.deepStrictEqual(normalizeAssignedTo('3'), [3]);
      assert.deepStrictEqual(normalizeAssignedTo('  42  '), [42]);
    });

    test("devuelve array con escalar para number", () => {
      assert.deepStrictEqual(normalizeAssignedTo(3), [3]);
      assert.deepStrictEqual(normalizeAssignedTo(42), [42]);
    });

    test("devuelve [] para JSON inválido que no es número", () => {
      assert.deepStrictEqual(normalizeAssignedTo('abc'), []);
      assert.deepStrictEqual(normalizeAssignedTo('{not:json}'), []);
    });

    test("devuelve [] para null dentro de string", () => {
      assert.deepStrictEqual(normalizeAssignedTo('null'), []);
    });

    test("filtra no-finitos de number[]", () => {
      assert.deepStrictEqual(normalizeAssignedTo([3, NaN, Infinity, 5]), [3, 5]);
    });
  });

  // ===== getAssignedLabels =====
  describe("getAssignedLabels", () => {
    const usersMap = new Map([
      [1, { id: 1, first_name: "Juan", last_name: "Pérez" }],
      [2, { id: 2, first_name: "María", last_name: "García" }],
      [3, { id: 3, first_name: "Carlos", last_name: "López" }],
    ]);

    test("devuelve ['Sin asignar'] para array vacío", () => {
      assert.deepStrictEqual(getAssignedLabels([], usersMap), ["Sin asignar"]);
    });

    test("devuelve ['Sin asignar'] para null/undefined", () => {
      // @ts-expect-error testing invalid input
      assert.deepStrictEqual(getAssignedLabels(null, usersMap), ["Sin asignar"]);
      // @ts-expect-error testing invalid input
      assert.deepStrictEqual(getAssignedLabels(undefined, usersMap), ["Sin asignar"]);
    });

    test("devuelve nombres completos para IDs existentes", () => {
      assert.deepStrictEqual(getAssignedLabels([1, 2], usersMap), [
        "Juan Pérez",
        "María García",
      ]);
    });

    test("devuelve 'Usuario no disponible' para ID inexistente", () => {
      assert.deepStrictEqual(getAssignedLabels([1, 999, 2], usersMap), [
        "Juan Pérez",
        "Usuario no disponible",
        "María García",
      ]);
    });

    test("maneja usuariosMap vacío", () => {
      assert.deepStrictEqual(getAssignedLabels([1, 2], new Map()), [
        "Usuario no disponible",
        "Usuario no disponible",
      ]);
    });

    test("preserva el orden de los IDs", () => {
      assert.deepStrictEqual(getAssignedLabels([2, 1], usersMap), [
        "María García",
        "Juan Pérez",
      ]);
    });
  });

  // ===== filterAssignableMechanics =====
  describe("filterAssignableMechanics", () => {
    const users = [
      { id: 1, first_name: "Ana", last_name: "Martínez", role: "mechanic", active: 1 },
      { id: 2, first_name: "Pedro", last_name: "Sánchez", role: "mechanic", active: 0 },
      { id: 3, first_name: "Laura", last_name: "Gómez", role: "admin", active: 1 },
      { id: 4, first_name: "Jorge", last_name: "Ruiz", role: "mechanic", active: 1 },
      { id: 5, first_name: "Sofía", last_name: "Díaz", role: "mechanic", active: true },
    ];

    test("filtra solo mecánicos activos y excluye currentUserId", () => {
      const result = filterAssignableMechanics(users, 1);
      assert.strictEqual(result.length, 2); // IDs 4 y 5
      assert.deepStrictEqual(result.map((o) => o.value), [4, 5]);
      assert.deepStrictEqual(result.map((o) => o.label), [
        "Jorge Ruiz",
        "Sofía Díaz",
      ]);
    });

    test("excluye inactivos (active: 0)", () => {
      const result = filterAssignableMechanics(users, 999);
      const ids = result.map((o) => o.value);
      assert.ok(!ids.includes(2)); // Pedro está inactivo
    });

    test("excluye admins", () => {
      const result = filterAssignableMechanics(users, 999);
      const ids = result.map((o) => o.value);
      assert.ok(!ids.includes(3)); // Laura es admin
    });

    test("excluye currentUserId aunque sea mechanic activo", () => {
      // ID 4 es mechanic activo, pero es el currentUserId
      const result = filterAssignableMechanics(users, 4);
      const ids = result.map((o) => o.value);
      assert.ok(!ids.includes(4));
    });

    test("acepta active como boolean true", () => {
      const result = filterAssignableMechanics(users, 999);
      const ids = result.map((o) => o.value);
      assert.ok(ids.includes(5)); // Sofía tiene active: true
    });

    test("ordena por nombre completo (localeCompare)", () => {
      const users2 = [
        { id: 10, first_name: "Zoe", last_name: "Alfa", role: "mechanic", active: 1 },
        { id: 11, first_name: "Ana", last_name: "Beta", role: "mechanic", active: 1 },
      ];
      const result = filterAssignableMechanics(users2, 999);
      assert.deepStrictEqual(result.map((o) => o.value), [11, 10]); // Ana Beta antes que Zoe Alfa
    });

    test("devuelve array vacío si no hay candidatos", () => {
      const result = filterAssignableMechanics(
        [
          { id: 1, first_name: "Solo", last_name: "Admin", role: "admin", active: 1 },
        ],
        999
      );
      assert.deepStrictEqual(result, []);
    });

    test("no muta el array original", () => {
      const original = [...users];
      filterAssignableMechanics(users, 1);
      assert.deepStrictEqual(users, original);
    });
  });
});