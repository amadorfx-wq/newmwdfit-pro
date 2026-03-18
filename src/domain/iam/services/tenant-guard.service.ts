import type { TenantId } from '../value-objects/tenant-id.vo';
import type { UserId } from '../value-objects/user-id.vo';
import type { Role } from '../value-objects/role.vo';

/**
 * ITenantGuard: Servicio de dominio para validación de aislamiento tenant.
 *
 * Centraliza la lógica de aislamiento en un solo punto.
 * Si hay un bug de fuga, hay UN lugar donde buscarlo.
 */
export interface ITenantGuard {
  /** Lanza TenantIsolationError o TenantInactiveError si falla. */
  assertAccess(userId: UserId, tenantId: TenantId): Promise<void>;

  /** Lanza UnauthorizedRoleError si el user no tiene el rol requerido. */
  assertRole(userId: UserId, tenantId: TenantId, requiredRole: Role): Promise<void>;

  /** Verifica que dos entidades pertenezcan al mismo tenant. Síncrono. */
  assertSameTenant(tenantIdA: TenantId, tenantIdB: TenantId): void;
}
