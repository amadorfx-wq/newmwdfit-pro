import { RegisterUserUseCase } from './register-user.use-case';
import type { IUserRepository }  from '../../../domain/iam/repositories/user.repository';
import type { ITenantRepository } from '../../../domain/iam/repositories/tenant.repository';
import type { IEventDispatcher }  from '../../../domain/iam/events/event-dispatcher';
import type { RegisterUserInput } from '../../../domain/iam/use-cases/register-user.use-case';
import type { Tenant }   from '../../../domain/iam/entities/tenant.entity';
import type { User }     from '../../../domain/iam/entities/user.entity';
import type { TenantId } from '../../../domain/iam/value-objects/tenant-id.vo';
import type { UserId }   from '../../../domain/iam/value-objects/user-id.vo';
import type { Email }    from '../../../domain/iam/value-objects/email.vo';
import {
  DuplicateEmailError,
  TenantInactiveError,
  TenantUserLimitExceededError,
} from '../../../domain/iam/errors/iam.errors';
import { Role }     from '../../../domain/iam/value-objects/role.vo';
import { PlanTier } from '../../../domain/iam/entities/tenant.entity';

// ─── Branded Type Helpers ─────────────────────────────────────────────────────
const makeTenantId = (v: string): TenantId => ({ value: v } as unknown as TenantId);
const makeUserId   = (v: string): UserId   => ({ value: v } as unknown as UserId);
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

function buildMockDispatcher(): jest.Mocked<IEventDispatcher> {
  return {
    dispatch:    jest.fn().mockResolvedValue(undefined),
    dispatchAll: jest.fn().mockResolvedValue(undefined),
  };
}

// ─── Fixtures ─────────────────────────────────────────────────────────────────
const TENANT_ID = makeTenantId('tenant-001');

const ACTIVE_TENANT: Tenant = {
  id:        TENANT_ID,
  slug:      'clinica-a',
  name:      'Clínica A',
  isActive:  true,
  createdAt: new Date(),
  updatedAt: new Date(),
  metadata: {
    timezone: 'America/Santo_Domingo',
    locale:   'es-DO',
    maxUsers: 10,
    planTier: PlanTier.PROFESSIONAL,
  },
};

const BASE_INPUT: RegisterUserInput = {
  email:       'nuevo@clinica.com',
  displayName: 'Dr. Pérez',
  password:    'SecurePass123!',
  role:        Role.DOCTOR,
  tenantId:    'tenant-001',
  assignedBy:  'admin-001',
};

// ─── Tests ────────────────────────────────────────────────────────────────────
describe('RegisterUserUseCase', () => {

  it('[TEST 1] lanza DuplicateEmailError si el email ya existe en el sistema', async () => {
    const userRepo   = buildMockUserRepo({ existsByEmail: jest.fn().mockResolvedValue(true) });
    const tenantRepo = buildMockTenantRepo();
    const dispatcher = buildMockDispatcher();
    const useCase    = new RegisterUserUseCase(userRepo, tenantRepo, dispatcher);

    await expect(useCase.execute(BASE_INPUT)).rejects.toThrow(DuplicateEmailError);
    expect(tenantRepo.findById).not.toHaveBeenCalled();
  });

  it('[TEST 2] lanza TenantInactiveError si el tenant destino está desactivado', async () => {
    const inactiveTenant: Tenant = { ...ACTIVE_TENANT, isActive: false };
    const userRepo   = buildMockUserRepo({ existsByEmail: jest.fn().mockResolvedValue(false) });
    const tenantRepo = buildMockTenantRepo({ findById: jest.fn().mockResolvedValue(inactiveTenant) });
    const dispatcher = buildMockDispatcher();
    const useCase    = new RegisterUserUseCase(userRepo, tenantRepo, dispatcher);

    await expect(useCase.execute(BASE_INPUT)).rejects.toThrow(TenantInactiveError);
    expect(userRepo.save).not.toHaveBeenCalled();
  });

  it('[TEST 3] lanza TenantUserLimitExceededError cuando count >= maxUsers', async () => {
    const userRepo = buildMockUserRepo({
      existsByEmail: jest.fn().mockResolvedValue(false),
      countByTenant: jest.fn().mockResolvedValue(10),  // === maxUsers (10)
    });
    const tenantRepo = buildMockTenantRepo({ findById: jest.fn().mockResolvedValue(ACTIVE_TENANT) });
    const dispatcher = buildMockDispatcher();
    const useCase    = new RegisterUserUseCase(userRepo, tenantRepo, dispatcher);

    await expect(useCase.execute(BASE_INPUT)).rejects.toThrow(TenantUserLimitExceededError);
    expect(userRepo.save).not.toHaveBeenCalled();
  });

  it('[TEST 4] guarda el usuario y dispatcha exactamente un UserRegisteredEvent en el caso feliz', async () => {
    const savedUser: User = {
      id:           makeUserId('user-new-001'),
      email:        makeEmail('nuevo@clinica.com'),
      displayName:  'Dr. Pérez',
      avatarUrl:    null,
      isActive:     true,
      isSuperAdmin: false,
      tenantRoles:  [],
      lastLoginAt:  null,
      createdAt:    new Date(),
      updatedAt:    new Date(),
    };
    const userRepo = buildMockUserRepo({
      existsByEmail: jest.fn().mockResolvedValue(false),
      countByTenant: jest.fn().mockResolvedValue(5),
      save:          jest.fn().mockResolvedValue(savedUser),
    });
    const tenantRepo = buildMockTenantRepo({ findById: jest.fn().mockResolvedValue(ACTIVE_TENANT) });
    const dispatcher = buildMockDispatcher();
    const useCase    = new RegisterUserUseCase(userRepo, tenantRepo, dispatcher);

    const result = await useCase.execute(BASE_INPUT);

    expect(userRepo.save).toHaveBeenCalledTimes(1);
    expect(dispatcher.dispatch).toHaveBeenCalledTimes(1);

    const emittedEvent = (dispatcher.dispatch as jest.Mock).mock.calls[0][0];
    expect(emittedEvent.eventType).toBe('IAM.USER_REGISTERED');
    expect(emittedEvent.payload.email).toBe(BASE_INPUT.email);
    expect(emittedEvent.payload.initialTenantId).toBe(BASE_INPUT.tenantId);

    expect(result).toBe(savedUser);
  });
});
