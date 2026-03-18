/**
 * DeactivateUser: Desactiva un User sin eliminarlo.
 *
 * Invariantes:
 *  1. Ejecutor tiene USER_DEACTIVATE.
 *  2. SUPERADMIN solo desactivado por otro SUPERADMIN.
 *  3. User no puede auto-desactivarse.
 *
 * Events emitidos: UserDeactivatedEvent
 * Errores: InsufficientPermissionError, UnauthorizedRoleError, BusinessInvariantViolation
 */
export interface IDeactivateUser {
  execute(input: DeactivateUserInput): Promise<void>;
}

export interface DeactivateUserInput {
  readonly executorId: string;
  readonly executorTenantId: string;
  readonly targetUserId: string;
  readonly reason: string;             // Justificación obligatoria
}
