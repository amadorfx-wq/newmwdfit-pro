import type { User } from '../entities/user.entity';
import type { Role } from '../value-objects/role.vo';

/**
 * RegisterUser: Crea un nuevo User en el sistema.
 *
 * Invariantes verificadas:
 *  1. Email no duplicado.
 *  2. Rol tenant-scoped → tenantId obligatorio.
 *  3. Rol SUPERADMIN → sin tenantId.
 *  4. Tenant activo.
 *  5. Tenant no excede límite de usuarios.
 *
 * Events emitidos: UserRegisteredEvent
 * Errores: DuplicateEmailError, TenantInactiveError, TenantUserLimitExceededError
 */
export interface IRegisterUser {
  execute(input: RegisterUserInput): Promise<User>;
}

export interface RegisterUserInput {
  readonly email: string;
  readonly displayName: string;
  readonly password: string;
  readonly role: Role;
  readonly tenantId?: string;
  readonly assignedBy: string;
}
