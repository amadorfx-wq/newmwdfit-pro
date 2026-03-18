/**
 * Roles del sistema.
 *
 * Taxonomía de alcance:
 *  - GLOBAL: Opera sin restricción de tenant (SUPERADMIN).
 *  - TENANT_SCOPED: Existe SOLO dentro del contexto de un tenant.
 *
 * SUPERADMIN es mutuamente excluyente con roles tenant-scoped.
 * Un SUPERADMIN no pertenece a ninguna clínica; las gobierna todas vía Impersonation.
 */
export const Role = {
  SUPERADMIN: 'SUPERADMIN',
  CLINIC_ADMIN: 'CLINIC_ADMIN',
  DOCTOR: 'DOCTOR',
  RECEPTION: 'RECEPTION',
  PATIENT: 'PATIENT',
} as const;

export type Role = (typeof Role)[keyof typeof Role];

export const TENANT_SCOPED_ROLES: readonly Role[] = [
  Role.CLINIC_ADMIN,
  Role.DOCTOR,
  Role.RECEPTION,
  Role.PATIENT,
] as const;

export const GLOBAL_ROLES: readonly Role[] = [
  Role.SUPERADMIN,
] as const;
