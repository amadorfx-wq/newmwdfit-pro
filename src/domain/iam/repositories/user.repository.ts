import type { User, TenantRole } from '../entities/user.entity';
import type { UserId } from '../value-objects/user-id.vo';
import type { TenantId } from '../value-objects/tenant-id.vo';
import type { Email } from '../value-objects/email.vo';
import type { Role } from '../value-objects/role.vo';

/**
 * IUserRepository: Puerto de persistencia para la entidad User.
 *
 * Contrato:
 *  - Todas las operaciones tenant-scoped REQUIEREN tenantId.
 *  - findByTenant NUNCA retorna users de otro tenant.
 *  - findByEmail es lookup global (email es único en todo el sistema).
 */
export interface IUserRepository {
  findById(id: UserId): Promise<User | null>;
  findByEmail(email: Email): Promise<User | null>;
  findByTenant(tenantId: TenantId): Promise<readonly User[]>;
  findByTenantAndRole(tenantId: TenantId, role: Role): Promise<readonly User[]>;
  existsByEmail(email: Email): Promise<boolean>;
  save(user: User): Promise<User>;
  addTenantRole(userId: UserId, tenantRole: TenantRole): Promise<void>;
  removeTenantRole(userId: UserId, tenantId: TenantId): Promise<void>;
  countByTenant(tenantId: TenantId): Promise<number>;
}
