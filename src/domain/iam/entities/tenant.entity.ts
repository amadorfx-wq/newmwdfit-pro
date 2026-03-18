import type { TenantId } from '../value-objects/tenant-id.vo';

/**
 * Tenant: Representa una Clínica. Frontera de aislamiento de datos.
 *
 * Invariantes:
 *  - Slug único, inmutable post-creación.
 *  - Un Tenant desactivado prohíbe TODAS las operaciones (excepto SUPERADMIN vía Impersonation).
 *  - Un Tenant NUNCA se elimina, solo se desactiva.
 */
export interface Tenant {
  readonly id: TenantId;
  readonly slug: string;
  readonly name: string;
  readonly isActive: boolean;
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly metadata: TenantMetadata;
}

export interface TenantMetadata {
  readonly timezone: string;         // IANA (ej: "America/Santo_Domingo")
  readonly locale: string;           // BCP47 (ej: "es-DO")
  readonly maxUsers: number;
  readonly planTier: PlanTier;
}

export const PlanTier = {
  STARTER: 'STARTER',
  PROFESSIONAL: 'PROFESSIONAL',
  ENTERPRISE: 'ENTERPRISE',
} as const;

export type PlanTier = (typeof PlanTier)[keyof typeof PlanTier];
