import type { User } from '../entities/user.entity';

/**
 * AuthenticateUser: Verifica credenciales y retorna sesión de dominio.
 *
 * NO genera JWTs ni tokens. Solo valida identidad.
 *
 * Events emitidos:
 *  - UserAuthenticatedEvent (éxito)
 *  - AuthenticationFailedEvent (fallo)
 *
 * Errores: InvalidCredentialsError, UserDeactivatedError
 */
export interface IAuthenticateUser {
  execute(input: AuthenticateUserInput): Promise<AuthenticateUserOutput>;
}

export interface AuthenticateUserInput {
  readonly email: string;
  readonly password: string;
  readonly ipAddress: string;
  readonly userAgent: string;
}

export interface AuthenticateUserOutput {
  readonly user: User;
  readonly activeTenantIds: readonly string[];
}
