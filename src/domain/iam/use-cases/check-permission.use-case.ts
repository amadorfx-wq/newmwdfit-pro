import type { Permission } from '../entities/permission.entity';

/**
 * CheckPermission: Verifica si un User tiene un permiso en un Tenant dado.
 *
 * Puro: consulta User → TenantRole → RolePermissionMatrix.
 * NO es middleware. Es un caso de uso que otros casos de uso invocan.
 */
export interface ICheckPermission {
  execute(input: CheckPermissionInput): Promise<boolean>;
}

export interface CheckPermissionInput {
  readonly userId: string;
  readonly tenantId: string;
  readonly permission: Permission;
}
