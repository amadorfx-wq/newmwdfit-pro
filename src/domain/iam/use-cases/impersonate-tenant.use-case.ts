/**
 * ImpersonateTenant: Permite a un SUPERADMIN operar dentro de un Tenant.
 *
 * Este es un mecanismo de AUDITORÍA TOTAL:
 *  - Solo SUPERADMIN puede invocar esto.
 *  - DEBE proveer una justificación escrita (reason).
 *  - Emite evento de inicio Y de fin.
 *  - Toda operación realizada durante impersonation lleva el campo
 *    `impersonatedBy` para distinguir acciones propias del tenant vs. intervenciones.
 *
 * Invariantes:
 *  1. Ejecutor es SUPERADMIN (verificado vía isSuperAdmin, no vía TenantRole).
 *  2. Tenant destino existe (puede estar activo O inactivo — un SUPERADMIN
 *     necesita poder entrar a un tenant congelado para diagnosticar).
 *  3. La razón no puede estar vacía.
 *
 * Events emitidos: TenantImpersonationStartedEvent
 * Errores: ImpersonationNotAllowedError, BusinessInvariantViolation
 */
export interface IImpersonateTenant {
  execute(input: ImpersonateTenantInput): Promise<ImpersonateTenantOutput>;
}

export interface ImpersonateTenantInput {
  readonly superAdminId: string;
  readonly targetTenantId: string;
  readonly reason: string;             // Justificación obligatoria para auditoría
}

export interface ImpersonateTenantOutput {
  readonly impersonationSessionId: string;
  readonly targetTenantId: string;
  readonly grantedPermissions: readonly string[];
}

/**
 * EndImpersonation: Finaliza una sesión de impersonation.
 *
 * Events emitidos: TenantImpersonationEndedEvent
 */
export interface IEndImpersonation {
  execute(input: EndImpersonationInput): Promise<void>;
}

export interface EndImpersonationInput {
  readonly impersonationSessionId: string;
  readonly superAdminId: string;
}
