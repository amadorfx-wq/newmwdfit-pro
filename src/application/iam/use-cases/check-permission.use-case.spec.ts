import { CheckPermissionUseCase } from './check-permission.use-case';
import type { IUserRepository } from '../../../domain/iam/repositories/user.repository';
import type { CheckPermissionInput } from '../../../domain/iam/use-cases/check-permission.use-case';
import type { User }     from '../../../domain/iam/entities/user.entity';
import type { UserId }   from '../../../domain/iam/value-objects/user-id.vo';
import type { TenantId } from '../../../domain/iam/value-objects/tenant-id.vo';
import type { Email }    from '../../../domain/iam/value-objects/email.vo';
import { Permission } from '../../../domain/iam/entities/permission.entity';
import { Role }       from '../../../domain/iam/value-objects/role.vo';

// ─── Branded Type Helpers ─────────────────────────────────────────────────────
const makeUserId   = (v: string): UserId   => ({ value: v } as unknown as UserId);
const makeTenantId = (v: string): TenantId => ({ value: v } as unknown as TenantId);
const makeEmail    = (v: string): Email    => ({ value: v } as unknown as Email);

// ─── Mock Factory ─────────────────────────────────────────────────────────────
function buildMockUserRepo(overrides?: Partial<IUserRepository>): jest.Mocked<IUserRepository> {
  return {
    findById:            jest.fn().mockResolvedValue(null),
    findByEmail:         jest.fn().mockResolvedValue(null),
    findByTenant:        jest.fn().mockResolvedValue([]),
    findByTenantAndRole: jest.fn().mockResolvedValue([]),
    existsByEmail:       jest.fn().mockResolvedValue(false),
    save:                jest.fn(),
    addTenantRole:       jest.fn().mockResolvedValue(undefined),
    removeTenantRole:    jest.fn().mockResolvedValue(undefined),
    countByTenant:       jest.fn().mockResolvedValue(0),
    ...overrides,
  } as jest.Mocked<IUserRepository>;
}

// ─── Fixtures ─────────────────────────────────────────────────────────────────
const TENANT_ID = makeTenantId('tenant-001');

const SUPERADMIN_USER: User = {
  id:           makeUserId('super-001'),
  email:        makeEmail('super@system.com'),
  displayName:  'Super Admin',
  avatarUrl:    null,
  isActive:     true,
  isSuperAdmin: true,
  tenantRoles:  [],
  lastLoginAt:  null,
  createdAt:    new Date(),
  updatedAt:    new Date(),
};

const CLINIC_ADMIN_USER: User = {
  id:           makeUserId('admin-001'),
  email:        makeEmail('admin@clinica.com'),
  displayName:  'Admin',
  avatarUrl:    null,
  isActive:     true,
  isSuperAdmin: false,
  tenantRoles: [{
    tenantId:   TENANT_ID,
    role:       Role.CLINIC_ADMIN,
    assignedAt: new Date(),
    assignedBy: makeUserId('super-001'),
  }],
  lastLoginAt: null,
  createdAt:   new Date(),
  updatedAt:   new Date(),
};

const PATIENT_USER: User = {
  ...CLINIC_ADMIN_USER,
  id:    makeUserId('patient-001'),
  email: makeEmail('patient@clinica.com'),
  tenantRoles: [{
    tenantId:   TENANT_ID,
    role:       Role.PATIENT,
    assignedAt: new Date(),
    assignedBy: makeUserId('admin-001'),
  }],
};

// ─── Tests ────────────────────────────────────────────────────────────────────
describe('CheckPermissionUseCase', () => {

  it('[TEST 1] retorna true para SUPERADMIN con cualquier permiso (incluyendo TENANT_IMPERSONATE)', async () => {
    const userRepo = buildMockUserRepo({ findById: jest.fn().mockResolvedValue(SUPERADMIN_USER) });
    const useCase  = new CheckPermissionUseCase(userRepo);

    const input: CheckPermissionInput = {
      userId:     'super-001',
      tenantId:   'tenant-001',
      permission: Permission.TENANT_IMPERSONATE,
    };
    await expect(useCase.execute(input)).resolves.toBe(true);
  });

  it('[TEST 2] retorna false si el usuario no existe', async () => {
    const userRepo = buildMockUserRepo({ findById: jest.fn().mockResolvedValue(null) });
    const useCase  = new CheckPermissionUseCase(userRepo);

    const input: CheckPermissionInput = {
      userId:     'ghost-001',
      tenantId:   'tenant-001',
      permission: Permission.USER_READ,
    };
    await expect(useCase.execute(input)).resolves.toBe(false);
  });

  it('[TEST 3] retorna false si el usuario no tiene rol en el tenant dado', async () => {
    const userRepo = buildMockUserRepo({ findById: jest.fn().mockResolvedValue(CLINIC_ADMIN_USER) });
    const useCase  = new CheckPermissionUseCase(userRepo);

    const input: CheckPermissionInput = {
      userId:     'admin-001',
      tenantId:   'tenant-999',   // no existe en los roles del usuario
      permission: Permission.USER_READ,
    };
    await expect(useCase.execute(input)).resolves.toBe(false);
  });

  it('[TEST 4] retorna true si el rol tiene el permiso en la DEFAULT_ROLE_PERMISSION_MATRIX', async () => {
    const userRepo = buildMockUserRepo({ findById: jest.fn().mockResolvedValue(CLINIC_ADMIN_USER) });
    const useCase  = new CheckPermissionUseCase(userRepo);

    // CLINIC_ADMIN tiene ROLE_ASSIGN según DEFAULT_ROLE_PERMISSION_MATRIX
    const input: CheckPermissionInput = {
      userId:     'admin-001',
      tenantId:   'tenant-001',
      permission: Permission.ROLE_ASSIGN,
    };
    await expect(useCase.execute(input)).resolves.toBe(true);
  });

  it('[TEST 5] retorna false si el rol NO tiene el permiso en la DEFAULT_ROLE_PERMISSION_MATRIX', async () => {
    const userRepo = buildMockUserRepo({ findById: jest.fn().mockResolvedValue(PATIENT_USER) });
    const useCase  = new CheckPermissionUseCase(userRepo);

    // PATIENT no tiene ROLE_ASSIGN
    const input: CheckPermissionInput = {
      userId:     'patient-001',
      tenantId:   'tenant-001',
      permission: Permission.ROLE_ASSIGN,
    };
    await expect(useCase.execute(input)).resolves.toBe(false);
  });
});
