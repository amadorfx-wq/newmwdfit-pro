/**
 * Base abstracta para todos los errores de dominio IAM.
 *
 * Los errores de dominio son RESULTADOS ESPERADOS de violaciones de reglas de negocio.
 * La infraestructura decide cómo presentarlos (HTTP status, logs, alertas).
 *
 * Per regla maestra §4: Nunca devolver detalles de infraestructura a presentación.
 */
export abstract class DomainError extends Error {
  abstract readonly code: string;
  abstract readonly httpHint: number;
  readonly timestamp: Date = new Date();

  constructor(message: string) {
    super(message);
    this.name = this.constructor.name;
  }
}

// ─── Errores de Aislamiento de Tenant ─────────

/**
 * Violación de frontera de tenant.
 * Este es el error MÁS CRÍTICO del sistema — una fuga aquí es una vulnerabilidad de datos.
 */
export class TenantIsolationError extends DomainError {
  readonly code = 'IAM_TENANT_ISOLATION_VIOLATION';
  readonly httpHint = 403;

  constructor(
    public readonly attemptedTenantId: string,
    public readonly userTenantId: string
  ) {
    super(
      `Tenant isolation violation: user scoped to tenant [${userTenantId}] ` +
      `attempted access to tenant [${attemptedTenantId}]`
    );
  }
}

/**
 * Operación sobre un Tenant congelado/desactivado.
 */
export class TenantInactiveError extends DomainError {
  readonly code = 'IAM_TENANT_INACTIVE';
  readonly httpHint = 403;

  constructor(public readonly tenantId: string) {
    super(`Tenant [${tenantId}] is currently inactive. All operations are frozen.`);
  }
}

// ─── Errores de Autorización ──────────────────

export class UnauthorizedRoleError extends DomainError {
  readonly code = 'IAM_UNAUTHORIZED_ROLE';
  readonly httpHint = 403;

  constructor(
    public readonly userId: string,
    public readonly requiredRole: string,
    public readonly actualRoles: readonly string[]
  ) {
    super(
      `User [${userId}] requires role [${requiredRole}] but has [${actualRoles.join(', ')}]`
    );
  }
}

export class InsufficientPermissionError extends DomainError {
  readonly code = 'IAM_INSUFFICIENT_PERMISSION';
  readonly httpHint = 403;

  constructor(
    public readonly userId: string,
    public readonly requiredPermission: string
  ) {
    super(`User [${userId}] lacks required permission: [${requiredPermission}]`);
  }
}

// ─── Errores de Identidad ─────────────────────

/**
 * Credenciales inválidas. Intencionalmente genérico para no filtrar info a atacantes.
 */
export class InvalidCredentialsError extends DomainError {
  readonly code = 'IAM_INVALID_CREDENTIALS';
  readonly httpHint = 401;

  constructor() {
    super('The provided credentials are invalid.');
  }
}

export class UserDeactivatedError extends DomainError {
  readonly code = 'IAM_USER_DEACTIVATED';
  readonly httpHint = 403;

  constructor(public readonly userId: string) {
    super(`User [${userId}] account is deactivated.`);
  }
}

/**
 * Email duplicado. NO incluye el email en el mensaje por seguridad (anti-enumeración).
 */
export class DuplicateEmailError extends DomainError {
  readonly code = 'IAM_DUPLICATE_EMAIL';
  readonly httpHint = 409;

  constructor() {
    super('An account with this email address already exists.');
  }
}

// ─── Errores de Invariantes ───────────────────

export class BusinessInvariantViolation extends DomainError {
  readonly code = 'IAM_INVARIANT_VIOLATION';
  readonly httpHint = 422;

  constructor(
    public readonly invariant: string,
    message: string
  ) {
    super(`Invariant [${invariant}] violated: ${message}`);
  }
}

export class TenantUserLimitExceededError extends DomainError {
  readonly code = 'IAM_TENANT_USER_LIMIT';
  readonly httpHint = 403;

  constructor(
    public readonly tenantId: string,
    public readonly maxUsers: number
  ) {
    super(`Tenant [${tenantId}] has reached its maximum user limit of [${maxUsers}].`);
  }
}

// ─── Errores de Impersonation ─────────────────

export class ImpersonationNotAllowedError extends DomainError {
  readonly code = 'IAM_IMPERSONATION_NOT_ALLOWED';
  readonly httpHint = 403;

  constructor(public readonly userId: string) {
    super(`User [${userId}] is not authorized to impersonate tenants.`);
  }
}
