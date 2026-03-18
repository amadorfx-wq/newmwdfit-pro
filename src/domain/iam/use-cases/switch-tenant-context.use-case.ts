import type { TenantRole } from '../entities/user.entity';

/**
 * SwitchTenantContext: Cambia el contexto activo del User a otro Tenant.
 *
 * Escenario: Un doctor trabaja en Clínica A por la mañana y Clínica B por la tarde.
 * Valida que tiene un rol activo en el tenant destino.
 *
 * Nota: SUPERADMIN NO usa este caso de uso. Usa ImpersonateTenant.
 *
 * Errores: TenantIsolationError, TenantInactiveError
 */
export interface ISwitchTenantContext {
  execute(input: SwitchTenantInput): Promise<SwitchTenantOutput>;
}

export interface SwitchTenantInput {
  readonly userId: string;
  readonly targetTenantId: string;
}

export interface SwitchTenantOutput {
  readonly activeTenantRole: TenantRole;
}
