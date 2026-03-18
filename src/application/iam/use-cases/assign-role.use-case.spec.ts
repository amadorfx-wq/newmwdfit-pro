import { AssignRoleToUserUseCase } from './assign-role.use-case';
import type { IUserRepository }   from '../../../domain/iam/repositories/user.repository';
import type { ITenantRepository } from '../../../domain/iam/repositories/tenant.repository';
import type { IEventDispatcher }  from '../../../domain/iam/events/event-dispatcher';
import type { ICheckPermission }  from '../../../domain/iam/use-cases/check-permission.use-case';
import type { AssignRoleInput }   from '../../../domain/iam/use-cases/assign-role.use-case';
import type { Tenant }   from '../../../domain/iam/entities/tenant.entity';
import type { User }     from '../../../domain/iam/entities/user.entity';
import type { TenantId } from '../../../domain/iam/value-objects/tenant-id.vo';
import type { UserId }   from '../../../domain/iam/value-objects/user-id.vo';
import type { Email }    from '../../../domain/iam/value-objects/email.vo';
import {
  InsufficientPermissionError,
  TenantInactiveError,
  BusinessInvariantViolation,
} from '../../../domain/iam/errors/iam.errors';
import { Role }     from '../../../domain/iam/value-objects/role.vo';
import { PlanTier } from '../../../domain/iam/entities/tenant.entity';

// ─── Branded Type Helpers ─────────────────────────────────────────────────────
const makeUserId   = (v: string): UserId   => ({ value: v } as unknown as UserId);
const makeTenantId = (v: string): TenantId => ({ value: v } as unknown as TenantId);
const makeEmail    = (v: string): Email    => ({ value: v } as unknown as Email);

// ─── Mock Factories ───────────────────────────────────────────────────────────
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

function buildMockTenantRepo(overrides?: Partial<ITenantRepository>): jest.Mocked<ITenantRepository> {
  return {
    findById:      jest.fn().mockResolvedValue(null),
    findBySlug:    jest.fn().mockResolvedValue(null),
    existsBySlug:  jest.fn().mockResolvedValue(false),
    findAllActive: jest.fn().mockResolvedValue([]),
    save:          jest.fn(),
    ...overrides,
  } as jest.Mocked<ITenantRepository>;
}

function buildMockCheckPermission(result: boolean): jest.Mocked<ICheckPermission> {
  return { execute: jest.fn().mockResolvedValue(result) } as jest.Mocked<ICheckPermission>;
}

function buildMockDispatcher(): jest.Mocked<IEventDispatcher> {
  return {
    dispatch:    jest.fn().mockResolvedValue(undefined),
    dispatchAll: jest.fn().mockResolvedValue(undefined),
  };
}

// ─── Fixtures ─────────────────────────────────────────────────────────────────
const TENANT_ID       = makeTenantId('tenant-001');
const OTHER_TENANT_ID = makeTenantId('tenant-002');

const ACTIVE_TENANT: Tenant = {
  id: TENANT_ID, slug: 'clinica-a', name: 'Clínica A', isActive: true,
  createdAt: new Date(), updatedAt: new Date(),
  metadata: { timezone: 'America/Santo_Domingo', locale: 'es-DO', maxUsers: 10, planTier: PlanTier.PROFESSIONAL },
};

// User sin rol en tenant-001 (candidato a recibir rol)
const TARGET_USER: User = {
  id:           makeUserId('target-001'),
  email:        makeEmail('nueva@clinica.com'),
  displayName:  'Dra. López',
  avatarUrl:    null,
  isActive:     true,
  isSuperAdmin: false,
  tenantRoles: [{
    tenantId:   OTHER_TENANT_ID,
    role:       Role.DOCTOR,
    assignedAt: new Date(),
    assignedBy: makeUserId('admin-001'),
  }],
  lastLoginAt: null,
  createdAt:   new Date(),
  updatedAt:   new Date(),
};

// User que ya tiene rol en tenant-001
const USER_WITH_EXISTING_ROLE: User = {
  ...TARGET_USER,
  tenantRoles: [{
    tenantId:   TENANT_ID,
    role:       Role.RECEPTION,
    assignedAt: new Date(),
    assignedBy: makeUserId('admin-001'),
  }],
};

// SUPERADMIN — no debe recibir roles tenant-scoped
const SUPERADMIN_USER: User = { ...TARGET_USER, isSuperAdmin: true, tenantRoles: [] };

const BASE_INPUT: AssignRoleInput = {
  executorId:       'admin-001',
  executorTenantId: 'tenant-001',
  targetUserId:     'target-001',
  targetTenantId:   'tenant-001',
  role:             Role.DOCTOR,
};

// ─── Tests ────────────────────────────────────────────────────────────────────
describe('AssignRoleToUserUseCase', () => {

  it('[TEST 1] lanza InsufficientPermissionError si el executor no tiene ROLE_ASSIGN', async () => {
    const userRepo   = buildMockUserRepo();
    const tenantRepo = buildMockTenantRepo();
    const checkPerm  = buildMockCheckPermission(false);
    const dispatcher = buildMockDispatcher();
    const useCase    = new AssignRoleToUserUseCase(userRepo, tenantRepo, checkPerm, dispatcher);

    await expect(useCase.execute(BASE_INPUT)).rejects.toThrow(InsufficientPermissionError);
    expect(tenantRepo.findById).not.toHaveBeenCalled();
    expect(userRepo.addTenantRole).not.toHaveBeenCalled();
  });

  it('[TEST 2] lanza TenantInactiveError si el tenant destino está inactivo', async () => {
    const inactiveTenant: Tenant = { ...ACTIVE_TENANT, isActive: false };
    const userRepo   = buildMockUserRepo();
    const tenantRepo = buildMockTenantRepo({ findById: jest.fn().mockResolvedValue(inactiveTenant) });
    const checkPerm  = buildMockCheckPermission(true);
    const dispatcher = buildMockDispatcher();
    const useCase    = new AssignRoleToUserUseCase(userRepo, tenantRepo, checkPerm, dispatcher);

    await expect(useCase.execute(BASE_INPUT)).rejects.toThrow(TenantInactiveError);
    expect(userRepo.addTenantRole).not.toHaveBeenCalled();
  });

  it('[TEST 3] lanza BusinessInvariantViolation si el target ya tiene un rol en ese tenant', async () => {
    const userRepo   = buildMockUserRepo({ findById: jest.fn().mockResolvedValue(USER_WITH_EXISTING_ROLE) });
    const tenantRepo = buildMockTenantRepo({ findById: jest.fn().mockResolvedValue(ACTIVE_TENANT) });
    const checkPerm  = buildMockCheckPermission(true);
    const dispatcher = buildMockDispatcher();
    const useCase    = new AssignRoleToUserUseCase(userRepo, tenantRepo, checkPerm, dispatcher);

    await expect(useCase.execute(BASE_INPUT)).rejects.toThrow(BusinessInvariantViolation);
    expect(userRepo.addTenantRole).not.toHaveBeenCalled();
  });

  it('[TEST 4] lanza BusinessInvariantViolation si se asigna rol tenant-scoped a un SUPERADMIN', async () => {
    const userRepo   = buildMockUserRepo({ findById: jest.fn().mockResolvedValue(SUPERADMIN_USER) });
    const tenantRepo = buildMockTenantRepo({ findById: jest.fn().mockResolvedValue(ACTIVE_TENANT) });
    const checkPerm  = buildMockCheckPermission(true);
    const dispatcher = buildMockDispatcher();
    const useCase    = new AssignRoleToUserUseCase(userRepo, tenantRepo, checkPerm, dispatcher);

    await expect(useCase.execute(BASE_INPUT)).rejects.toThrow(BusinessInvariantViolation);
    expect(userRepo.addTenantRole).not.toHaveBeenCalled();
  });

  it('[TEST 5] llama addTenantRole y dispatcha RoleAssignedEvent en el caso feliz', async () => {
    const userRepo   = buildMockUserRepo({ findById: jest.fn().mockResolvedValue(TARGET_USER) });
    const tenantRepo = buildMockTenantRepo({ findById: jest.fn().mockResolvedValue(ACTIVE_TENANT) });
    const checkPerm  = buildMockCheckPermission(true);
    const dispatcher = buildMockDispatcher();
    const useCase    = new AssignRoleToUserUseCase(userRepo, tenantRepo, checkPerm, dispatcher);

    await expect(useCase.execute(BASE_INPUT)).resolves.toBeUndefined();

    expect(userRepo.addTenantRole).toHaveBeenCalledTimes(1);
    expect(dispatcher.dispatch).toHaveBeenCalledTimes(1);
    const event = (dispatcher.dispatch as jest.Mock).mock.calls[0][0];
    expect(event.eventType).toBe('IAM.ROLE_ASSIGNED');
    expect(event.payload.userId).toBe(BASE_INPUT.targetUserId);
    expect(event.payload.role).toBe(BASE_INPUT.role);
    expect(event.payload.tenantId).toBe(BASE_INPUT.targetTenantId);
    expect(event.payload.assignedBy).toBe(BASE_INPUT.executorId);
  });
});
