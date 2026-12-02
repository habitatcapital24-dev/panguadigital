import { describe, expect, it } from "vitest";
import { PERMISOS, PERMISOS_DE_DECISION, ROLES, ROLES_FUNCIONARIO, permisosDe, tienePermiso, type Rol } from "@/lib/auth/permissions";
import { cedulaFicticia, cedulaValida } from "@/lib/validation/cedula";
import { registroSchema } from "@/lib/validation/auth";

describe("Matriz de roles", () => {
  it("define los 10 roles de funcionario requeridos", () => {
    expect(ROLES_FUNCIONARIO).toHaveLength(10);
  });

  it("todos los permisos asignados existen en el catálogo", () => {
    for (const r of Object.keys(ROLES) as Rol[]) {
      for (const p of ROLES[r].permisos) expect(PERMISOS).toHaveProperty(p);
    }
  });

  it("el ciudadano no tiene permisos administrativos", () => {
    expect(permisosDe(["ciudadano"]).size).toBe(0);
  });

  it("separación de funciones: el auditor no puede decidir ni configurar", () => {
    for (const p of [...PERMISOS_DE_DECISION, "configuracion.gestionar", "usuarios.gestionar"] as const) {
      expect(tienePermiso(["auditor"], p)).toBe(false);
    }
  });

  it("separación de funciones: quien administra cuentas o configuración no resuelve trámites", () => {
    for (const r of ["administrador_general", "administrador_tecnologico"] as Rol[]) {
      for (const p of PERMISOS_DE_DECISION) expect(tienePermiso([r], p)).toBe(false);
    }
  });

  it("el administrador tecnológico no ve expedientes", () => {
    expect(tienePermiso(["administrador_tecnologico"], "expedientes.ver_todos")).toBe(false);
    expect(tienePermiso(["administrador_tecnologico"], "expedientes.ver_departamento")).toBe(false);
  });

  it("solo planificación puede aprobar permisos de construcción", () => {
    const conPermiso = (Object.keys(ROLES) as Rol[]).filter((r) => tienePermiso([r], "urbanismo.aprobar"));
    expect(conPermiso).toEqual(["planificacion_urbanismo"]);
  });

  it("finanzas no aprueba trámites", () => {
    expect(tienePermiso(["finanzas"], "expedientes.aprobar")).toBe(false);
  });
});

describe("Validación de cédula (formato, sin consulta oficial)", () => {
  it("acepta cédulas ficticias con dígito verificador correcto", () => {
    expect(cedulaValida(cedulaFicticia("050000001"))).toBe(true);
    expect(cedulaValida(cedulaFicticia("170000050"))).toBe(true);
  });
  it("rechaza dígito verificador incorrecto, provincia inválida y formato", () => {
    const c = cedulaFicticia("050000001");
    const malo = c.slice(0, 9) + String((Number(c[9]) + 1) % 10);
    expect(cedulaValida(malo)).toBe(false);
    expect(cedulaValida("9900000001")).toBe(false);
    expect(cedulaValida("05000000")).toBe(false);
    expect(cedulaValida("05a0000001")).toBe(false);
  });
});

describe("Esquema de registro ciudadano", () => {
  const base = {
    nombres: "Prueba", apellidos: "Ficticia", cedula: cedulaFicticia("050000099"), email: "PRUEBA@Demo.Pangua.Test",
    telefono: "", parroquiaId: "00000000-0000-4000-8000-000000000099", password: "ClaveSegura123", confirmar: "ClaveSegura123", aceptaTerminos: true,
  };
  it("acepta datos válidos y normaliza el correo", () => {
    const r = registroSchema.safeParse(base);
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.email).toBe("prueba@demo.pangua.test");
  });
  it("exige contraseña robusta, confirmación y aceptación del aviso", () => {
    expect(registroSchema.safeParse({ ...base, password: "corta", confirmar: "corta" }).success).toBe(false);
    expect(registroSchema.safeParse({ ...base, confirmar: "OtraClave123" }).success).toBe(false);
    expect(registroSchema.safeParse({ ...base, aceptaTerminos: false }).success).toBe(false);
  });
});
