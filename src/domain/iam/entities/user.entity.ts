import type { UserId } from '../value-objects/user-id.vo';
import type { TenantId } from '../value-objects/tenant-id.vo';
import type { Email } from '../value-objects/email.vo';
import type { Role } from '../value-objects/role.vo';

/**
 * User: Modelo unificado de identidad.
 *
 * NO existe "Patient" ni "Staff" como entidades separadas.
 * La distinción se realiza EXCLUSIVAMENTE mediante TenantRole[].
 *
 * Invariantes:
 *  - Un User DEBE tener al menos un TenantRole (o ser SUPERADMIN global).
 *  - Un User con role SUPERADMIN NO PUEDE tener TenantRoles adicionales.
 *  - Un User SOLO puede tener UN rol por tenant en tenantRoles[].
 *  - El email es único a nivel global (no por tenant).
 *  - Un User desactivado no puede autenticarse ni realizar operaciones.
 *  - Un PATIENT es tenant-bound: si un humano físico va a dos clínicas,
 *    son dos entidades User separadas con emails distintos (o mecanismo de alias).
 */
export interface User {
  readonly id: UserId;
  readonly email: Email;
  readonly displayName: string;
  readonly avatarUrl: string | null;
  readonly isActive: boolean;
  readonly isSuperAdmin: boolean;       // true = entidad global, sin tenantRoles
  readonly tenantRoles: readonly TenantRole[];
  readonly lastLoginAt: Date | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

/**
 * TenantRole: Vincula un User a un Tenant con un Role específico.
 *
 * Invariante: No pueden existir dos TenantRole con el mismo (tenantId, userId).
 */
export interface TenantRole {
  readonly tenantId: TenantId;
  readonly role: Role;
  readonly assignedAt: Date;
  readonly assignedBy: UserId;         // Auditoría: quién otorgó el rol
}
