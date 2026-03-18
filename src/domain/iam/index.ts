// Value Objects
export type { TenantId } from './value-objects/tenant-id.vo';
export type { UserId } from './value-objects/user-id.vo';
export type { Email } from './value-objects/email.vo';
export { Role, TENANT_SCOPED_ROLES, GLOBAL_ROLES } from './value-objects/role.vo';
export type { Role as RoleType } from './value-objects/role.vo';

// Entities
export type { Tenant, TenantMetadata } from './entities/tenant.entity';
export { PlanTier } from './entities/tenant.entity';
export type { User, TenantRole } from './entities/user.entity';
export { Permission, DEFAULT_ROLE_PERMISSION_MATRIX } from './entities/permission.entity';
export type { Permission as PermissionType, RolePermissionMatrix } from './entities/permission.entity';

// Errors
export {
  DomainError,
  TenantIsolationError,
  TenantInactiveError,
  UnauthorizedRoleError,
  InsufficientPermissionError,
  InvalidCredentialsError,
  UserDeactivatedError,
  DuplicateEmailError,
  BusinessInvariantViolation,
  TenantUserLimitExceededError,
  ImpersonationNotAllowedError,
} from './errors/iam.errors';

// Events
export type { DomainEvent } from './events/domain-event';
export type {
  IAMEvent,
  UserAuthenticatedEvent,
  AuthenticationFailedEvent,
  UserRegisteredEvent,
  UserDeactivatedEvent,
  RoleAssignedEvent,
  RoleRevokedEvent,
  TenantImpersonationStartedEvent,
  TenantImpersonationEndedEvent,
  TenantCreatedEvent,
  TenantDeactivatedEvent,
} from './events/iam.events';
export type { IEventDispatcher, IEventSubscriber } from './events/event-dispatcher';

// Repositories
export type { IUserRepository } from './repositories/user.repository';
export type { ITenantRepository } from './repositories/tenant.repository';

// Use Cases
export type { IAuthenticateUser, AuthenticateUserInput, AuthenticateUserOutput } from './use-cases/authenticate-user.use-case';
export type { IRegisterUser, RegisterUserInput } from './use-cases/register-user.use-case';
export type { IAssignRoleToUser, AssignRoleInput } from './use-cases/assign-role.use-case';
export type { IRevokeRoleFromUser, RevokeRoleInput } from './use-cases/revoke-role.use-case';
export type { IImpersonateTenant, ImpersonateTenantInput, ImpersonateTenantOutput, IEndImpersonation, EndImpersonationInput } from './use-cases/impersonate-tenant.use-case';
export type { ISwitchTenantContext, SwitchTenantInput, SwitchTenantOutput } from './use-cases/switch-tenant-context.use-case';
export type { IDeactivateUser, DeactivateUserInput } from './use-cases/deactivate-user.use-case';
export type { ICheckPermission, CheckPermissionInput } from './use-cases/check-permission.use-case';

// Services
export type { ITenantGuard } from './services/tenant-guard.service';
