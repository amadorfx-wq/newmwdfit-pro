import { RevokeRoleFromUserUseCase } from './revoke-role.use-case';
import type { IUserRepository }   from '../../../domain/iam/repositories/user.repository';
import type { ITenantRepository } from '../../../domain/iam/repositories/tenant.repository';
import type { IEventDispatcher }  from '../../../domain/iam/events/event-dispatcher';
import type { ICheckPermission }  from '../../../domain/iam/use-cases/check-permission.use-case';
import type { RevokeRoleInput }   from '../../../domain/iam/use-cases/revoke-role.use-case';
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

// User con UN SOLO rol — revocar lo dejaría huérfano
const SINGLE_ROLE_USER: User = {
  id:           makeUserId('target-001'),
  email:        makeEmail('target@clinica.com'),
  displayName:  'Dr. Target',
  avatarUrl:    null,
  isActive:     true,
  isSuperAdmin: false,
  tenantRoles: [{
    tenantId:   TENANT_ID,
    role:       Role.DOCTOR,
    assignedAt: new Date(),
    assignedBy: makeUserId('admin-001'),
  }],
  lastLoginAt: null,
  createdAt:   new Date(),
  updatedAt:   new Date(),
};

// User con DOS roles — puede revocar uno sin quedar huérfano
const MULTI_ROLE_USER: User = {
  ...SINGLE_ROLE_USER,
  tenantRoles: [
    { tenantId: TENANT_ID,       role: Role.DOCTOR,    assignedAt: new Date(), assignedBy: makeUserId('admin-001') },
    { tenantId: OTHER_TENANT_ID, role: Role.RECEPTION, assignedAt: new Date(), assignedBy: makeUserId('admin-001') },
  ],
};

// CLINIC_ADMIN con dos roles — intentará auto-revocarse
const CLINIC_ADMIN_USER: User = {
  ...MULTI_ROLE_USER,
  id: makeUserId('admin-001'),
  email: makeEmail('admin@clinica.com'),
  tenantRoles: [
    { tenantId: TENANT_ID,       role: Role.CLINIC_ADMIN, assignedAt: new Date(), assignedBy: makeUserId('super-001') },
    { tenantId: OTHER_TENANT_ID, role: Role.DOCTOR,       assignedAt: new Date(), assignedBy: makeUserId('super-001') },
  ],
};

const BASE_INPUT: RevokeRoleInput = {
  executorId:       'admin-001',
  executorTenantId: 'tenant-001',
  targetUserId:     'target-001',
  targetTenantId:   'tenant-001',
};

// ─── Tests ────────────────────────────────────────────────────────────────────
describe('RevokeRoleFromUserUseCase', () => {

  it('[TEST 1] lanza InsufficientPermissionError si el executor no tiene ROLE_REVOKE', async () => {
    const userRepo   = buildMockUserRepo();
    const tenantRepo = buildMockTenantRepo();
    const checkPerm  = buildMockCheckPermission(false);
    const dispatcher = buildMockDispatcher();
    const useCase    = new RevokeRoleFromUserUseCase(userRepo, tenantRepo, checkPerm, dispatcher);

    await expect(useCase.execute(BASE_INPUT)).rejects.toThrow(InsufficientPermissionError);
    expect(tenantRepo.findById).not.toHaveBeenCalled();
    expect(userRepo.removeTenantRole).not.toHaveBeenCalled();
  });

  it('[TEST 2] lanza TenantInactiveError si el tenant destino está inactivo', async () => {
    const inactiveTenant: Tenant = { ...ACTIVE_TENANT, isActive: false };
    const userRepo   = buildMockUserRepo();
    const tenantRepo = buildMockTenantRepo({ findById: jest.fn().mockResolvedValue(inactiveTenant) });
    const checkPerm  = buildMockCheckPermission(true);
    const dispatcher = buildMockDispatcher();
    const useCase    = new RevokeRoleFromUserUseCase(userRepo, tenantRepo, checkPerm, dispatcher);

    await expect(useCase.execute(BASE_INPUT)).rejects.toThrow(TenantInactiveError);
    expect(userRepo.removeTenantRole).not.toHaveBeenCalled();
  });

  it('[TEST 3] lanza BusinessInvariantViolation si el user quedaría huérfano (solo 1 rol total)', async () => {
    const userRepo   = buildMockUserRepo({ findById: jest.fn().mockResolvedValue(SINGLE_ROLE_USER) });
    const tenantRepo = buildMockTenantRepo({ findById: jest.fn().mockResolvedValue(ACTIVE_TENANT) });
    const checkPerm  = buildMockCheckPermission(true);
    const dispatcher = buildMockDispatcher();
    const useCase    = new RevokeRoleFromUserUseCase(userRepo, tenantRepo, checkPerm, dispatcher);

    await expect(useCase.execute(BASE_INPUT)).rejects.toThrow(BusinessInvariantViolation);
    expect(userRepo.removeTenantRole).not.toHaveBeenCalled();
  });

  it('[TEST 4] lanza BusinessInvariantViolation si CLINIC_ADMIN intenta auto-revocarse', async () => {
    const userRepo   = buildMockUserRepo({ findById: jest.fn().mockResolvedValue(CLINIC_ADMIN_USER) });
    const tenantRepo = buildMockTenantRepo({ findById: jest.fn().mockResolvedValue(ACTIVE_TENANT) });
    const checkPerm  = buildMockCheckPermission(true);
    const dispatcher = buildMockDispatcher();
    const useCase    = new RevokeRoleFromUserUseCase(userRepo, tenantRepo, checkPerm, dispatcher);

    // executorId === targetUserId === 'admin-001', rol en tenant-001 = CLINIC_ADMIN
    const selfRevokeInput: RevokeRoleInput = {
      ...BASE_INPUT,
      targetUserId: 'admin-001',
    };

    await expect(useCase.execute(selfRevokeInput)).rejects.toThrow(BusinessInvariantViolation);
    expect(userRepo.removeTenantRole).not.toHaveBeenCalled();
  });

  it('[TEST 5] llama removeTenantRole y dispatcha RoleRevokedEvent en el caso feliz', async () => {
    const userRepo   = buildMockUserRepo({ findById: jest.fn().mockResolvedValue(MULTI_ROLE_USER) });
    const tenantRepo = buildMockTenantRepo({ findById: jest.fn().mockResolvedValue(ACTIVE_TENANT) });
    const checkPerm  = buildMockCheckPermission(true);
    const dispatcher = buildMockDispatcher();
    const useCase    = new RevokeRoleFromUserUseCase(userRepo, tenantRepo, checkPerm, dispatcher);

    await expect(useCase.execute(BASE_INPUT)).resolves.toBeUndefined();

    expect(userRepo.removeTenantRole).toHaveBeenCalledTimes(1);
    expect(dispatcher.dispatch).toHaveBeenCalledTimes(1);
    const event = (dispatcher.dispatch as jest.Mock).mock.calls[0][0];
    expect(event.eventType).toBe('IAM.ROLE_REVOKED');
    expect(event.payload.userId).toBe(BASE_INPUT.targetUserId);
    expect(event.payload.previousRole).toBe(Role.DOCTOR);
    expect(event.payload.tenantId).toBe(BASE_INPUT.targetTenantId);
    expect(event.payload.revokedBy).toBe(BASE_INPUT.executorId);
  });
});
