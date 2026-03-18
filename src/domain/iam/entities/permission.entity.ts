import type { Role } from '../value-objects/role.vo';

/**
 * Permission: Capacidades granulares del sistema.
 *
 * Los permisos NO se asignan directamente a users.
 * Se derivan del Role mediante RolePermissionMatrix (fija, global, inmutable).
 * Las clínicas NO pueden crear permisos personalizados.
 *
 * Convención de nombres: {RECURSO}_{ACCIÓN}
 */
export const Permission = {
  // ─── Gestión de Usuarios ───
  USER_CREATE: 'USER_CREATE',
  USER_READ: 'USER_READ',
  USER_UPDATE: 'USER_UPDATE',
  USER_DEACTIVATE: 'USER_DEACTIVATE',

  // ─── Gestión de Tenant/Clínica ───
  TENANT_CREATE: 'TENANT_CREATE',
  TENANT_READ: 'TENANT_READ',
  TENANT_UPDATE: 'TENANT_UPDATE',
  TENANT_DEACTIVATE: 'TENANT_DEACTIVATE',

  // ─── Gestión de Roles ───
  ROLE_ASSIGN: 'ROLE_ASSIGN',
  ROLE_REVOKE: 'ROLE_REVOKE',

  // ─── Registros Clínicos ───
  CLINICAL_RECORD_CREATE: 'CLINICAL_RECORD_CREATE',
  CLINICAL_RECORD_READ: 'CLINICAL_RECORD_READ',
  CLINICAL_RECORD_UPDATE: 'CLINICAL_RECORD_UPDATE',

  // ─── Citas ───
  APPOINTMENT_CREATE: 'APPOINTMENT_CREATE',
  APPOINTMENT_READ: 'APPOINTMENT_READ',
  APPOINTMENT_UPDATE: 'APPOINTMENT_UPDATE',
  APPOINTMENT_CANCEL: 'APPOINTMENT_CANCEL',

  // ─── Facturación ───
  BILLING_READ: 'BILLING_READ',
  BILLING_CREATE: 'BILLING_CREATE',

  // ─── Auditoría ───
  AUDIT_LOG_READ: 'AUDIT_LOG_READ',

  // ─── Impersonation (Solo SUPERADMIN) ───
  TENANT_IMPERSONATE: 'TENANT_IMPERSONATE',
} as const;

export type Permission = (typeof Permission)[keyof typeof Permission];

export type RolePermissionMatrix = Readonly<Record<Role, readonly Permission[]>>;

export const DEFAULT_ROLE_PERMISSION_MATRIX: RolePermissionMatrix = {
  SUPERADMIN: Object.values(Permission) as readonly Permission[],  // Acceso total, incluyendo TENANT_IMPERSONATE

  CLINIC_ADMIN: [
    Permission.USER_CREATE,
    Permission.USER_READ,
    Permission.USER_UPDATE,
    Permission.USER_DEACTIVATE,
    Permission.TENANT_READ,
    Permission.TENANT_UPDATE,
    Permission.ROLE_ASSIGN,
    Permission.ROLE_REVOKE,
    Permission.CLINICAL_RECORD_READ,
    Permission.APPOINTMENT_CREATE,
    Permission.APPOINTMENT_READ,
    Permission.APPOINTMENT_UPDATE,
    Permission.APPOINTMENT_CANCEL,
    Permission.BILLING_READ,
    Permission.BILLING_CREATE,
    Permission.AUDIT_LOG_READ,
  ],

  DOCTOR: [
    Permission.USER_READ,
    Permission.CLINICAL_RECORD_CREATE,
    Permission.CLINICAL_RECORD_READ,
    Permission.CLINICAL_RECORD_UPDATE,
    Permission.APPOINTMENT_READ,
    Permission.APPOINTMENT_UPDATE,
  ],

  RECEPTION: [
    Permission.USER_READ,
    Permission.USER_CREATE,
    Permission.APPOINTMENT_CREATE,
    Permission.APPOINTMENT_READ,
    Permission.APPOINTMENT_UPDATE,
    Permission.APPOINTMENT_CANCEL,
    Permission.BILLING_READ,
    Permission.BILLING_CREATE,
  ],

  PATIENT: [
    Permission.CLINICAL_RECORD_READ,   // Solo SUS registros (enforced en use case)
    Permission.APPOINTMENT_READ,
    Permission.APPOINTMENT_CREATE,
    Permission.APPOINTMENT_CANCEL,
    Permission.BILLING_READ,
  ],
};
