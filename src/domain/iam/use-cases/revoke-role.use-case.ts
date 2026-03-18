/**
 * RevokeRoleFromUser: Revoca un rol de un User dentro de un Tenant.
 *
 * Invariantes verificadas:
 *  1. Ejecutor tiene ROLE_REVOKE.
 *  2. No es el último TenantRole (User no puede quedar huérfano).
 *  3. CLINIC_ADMIN no puede auto-revocarse (anti lock-out).
 *  4. Tenant activo.
 *
 * Events emitidos: RoleRevokedEvent
 * Errores: InsufficientPermissionError, TenantIsolationError, BusinessInvariantViolation
 */
export interface IRevokeRoleFromUser {
  execute(input: RevokeRoleInput): Promise<void>;
}

export interface RevokeRoleInput {
  readonly executorId: string;
  readonly executorTenantId: string;
  readonly targetUserId: string;
  readonly targetTenantId: string;
}
