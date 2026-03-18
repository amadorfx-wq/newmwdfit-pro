import type { DomainEvent } from './domain-event';

/**
 * Catálogo completo de Domain Events del módulo IAM.
 * Cada evento extiende DomainEvent y agrega su payload tipado.
 */

// ─── Eventos de Autenticación ─────────────────

export interface UserAuthenticatedEvent extends DomainEvent {
  readonly eventType: 'IAM.USER_AUTHENTICATED';
  readonly payload: {
    readonly userId: string;
    readonly ipAddress: string;        // Capturado por infra, tipado aquí
    readonly userAgent: string;
  };
}

export interface AuthenticationFailedEvent extends DomainEvent {
  readonly eventType: 'IAM.AUTHENTICATION_FAILED';
  readonly payload: {
    readonly attemptedEmail: string;   // Hasheado por infra antes de persistir
    readonly ipAddress: string;
    readonly failureReason: 'INVALID_CREDENTIALS' | 'USER_DEACTIVATED' | 'TENANT_INACTIVE';
  };
}

// ─── Eventos de Ciclo de Vida de User ─────────

export interface UserRegisteredEvent extends DomainEvent {
  readonly eventType: 'IAM.USER_REGISTERED';
  readonly payload: {
    readonly userId: string;
    readonly email: string;
    readonly initialRole: string;
    readonly initialTenantId: string | null;  // null si SUPERADMIN
  };
}

export interface UserDeactivatedEvent extends DomainEvent {
  readonly eventType: 'IAM.USER_DEACTIVATED';
  readonly payload: {
    readonly userId: string;
    readonly deactivatedBy: string;
    readonly reason: string;
  };
}

// ─── Eventos de Roles ─────────────────────────

export interface RoleAssignedEvent extends DomainEvent {
  readonly eventType: 'IAM.ROLE_ASSIGNED';
  readonly payload: {
    readonly userId: string;
    readonly role: string;
    readonly tenantId: string;
    readonly assignedBy: string;
  };
}

export interface RoleRevokedEvent extends DomainEvent {
  readonly eventType: 'IAM.ROLE_REVOKED';
  readonly payload: {
    readonly userId: string;
    readonly previousRole: string;
    readonly tenantId: string;
    readonly revokedBy: string;
  };
}

// ─── Eventos de Impersonation ─────────────────

export interface TenantImpersonationStartedEvent extends DomainEvent {
  readonly eventType: 'IAM.TENANT_IMPERSONATION_STARTED';
  readonly payload: {
    readonly superAdminId: string;
    readonly targetTenantId: string;
    readonly reason: string;           // Justificación obligatoria
  };
}

export interface TenantImpersonationEndedEvent extends DomainEvent {
  readonly eventType: 'IAM.TENANT_IMPERSONATION_ENDED';
  readonly payload: {
    readonly superAdminId: string;
    readonly targetTenantId: string;
    readonly durationMs: number;       // Duración de la sesión de impersonation
  };
}

// ─── Eventos de Tenant ────────────────────────

export interface TenantCreatedEvent extends DomainEvent {
  readonly eventType: 'IAM.TENANT_CREATED';
  readonly payload: {
    readonly tenantId: string;
    readonly slug: string;
    readonly name: string;
    readonly planTier: string;
  };
}

export interface TenantDeactivatedEvent extends DomainEvent {
  readonly eventType: 'IAM.TENANT_DEACTIVATED';
  readonly payload: {
    readonly tenantId: string;
    readonly deactivatedBy: string;
  };
}

// ─── Union Type Discriminada ──────────────────

/**
 * IAMEvent: Unión discriminada de todos los eventos del módulo IAM.
 * El campo eventType actúa como discriminante para pattern matching.
 */
export type IAMEvent =
  | UserAuthenticatedEvent
  | AuthenticationFailedEvent
  | UserRegisteredEvent
  | UserDeactivatedEvent
  | RoleAssignedEvent
  | RoleRevokedEvent
  | TenantImpersonationStartedEvent
  | TenantImpersonationEndedEvent
  | TenantCreatedEvent
  | TenantDeactivatedEvent;
