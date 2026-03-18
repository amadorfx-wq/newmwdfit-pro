import type { Tenant } from '../entities/tenant.entity';
import type { TenantId } from '../value-objects/tenant-id.vo';

/**
 * ITenantRepository: Puerto de persistencia para la entidad Tenant.
 */
export interface ITenantRepository {
  findById(id: TenantId): Promise<Tenant | null>;
  findBySlug(slug: string): Promise<Tenant | null>;
  existsBySlug(slug: string): Promise<boolean>;
  findAllActive(): Promise<readonly Tenant[]>;
  save(tenant: Tenant): Promise<Tenant>;
}
