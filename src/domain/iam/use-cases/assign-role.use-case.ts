import type { Role } from '../value-objects/role.vo';

/**
 * AssignRoleToUser: Asigna un rol a un User dentro de un Tenant.
 *
 * Invariantes verificadas:
 *  1. Ejecutor tiene ROLE_ASSIGN.
 *  2. User no tiene ya un rol en ese Tenant.
 *  3. SUPERADMIN no recibe roles tenant-scoped (y viceversa).
 *  4. Tenant activo.
 *
 * Events emitidos: RoleAssignedEvent
 * Errores: InsufficientPermissionError, TenantIsolationError, TenantInactiveError
 */
export interface IAssignRoleToUser {
  execute(input: AssignRoleInput): Promise<void>;
}

export interface AssignRoleInput {
  readonly executorId: string;
  readonly executorTenantId: string;
  readonly targetUserId: string;
  readonly targetTenantId: string;
  readonly role: Role;
}
