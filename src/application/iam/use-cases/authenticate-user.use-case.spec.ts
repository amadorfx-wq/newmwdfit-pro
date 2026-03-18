import { AuthenticateUserUseCase } from './authenticate-user.use-case';
import type { IAuthUserRepository, IHashService } from './authenticate-user.use-case';
import type { IEventDispatcher }  from '../../../domain/iam/events/event-dispatcher';
import type { AuthenticateUserInput } from '../../../domain/iam/use-cases/authenticate-user.use-case';
import type { User }     from '../../../domain/iam/entities/user.entity';
import type { UserId }   from '../../../domain/iam/value-objects/user-id.vo';
import type { TenantId } from '../../../domain/iam/value-objects/tenant-id.vo';
import type { Email }    from '../../../domain/iam/value-objects/email.vo';
import {
  InvalidCredentialsError,
  UserDeactivatedError,
} from '../../../domain/iam/errors/iam.errors';
import { Role } from '../../../domain/iam/value-objects/role.vo';

// ─── Branded Type Helpers ─────────────────────────────────────────────────────
const makeUserId   = (v: string): UserId   => ({ value: v } as unknown as UserId);
const makeTenantId = (v: string): TenantId => ({ value: v } as unknown as TenantId);
const makeEmail    = (v: string): Email    => ({ value: v } as unknown as Email);

// ─── Mock Factories ───────────────────────────────────────────────────────────
function buildMockAuthUserRepo(
  overrides?: Partial<IAuthUserRepository>,
): jest.Mocked<IAuthUserRepository> {
  return {
    findByEmailWithHash: jest.fn().mockResolvedValue(null),
    ...overrides,
  } as jest.Mocked<IAuthUserRepository>;
}

function buildMockHashService(
  overrides?: Partial<IHashService>,
): jest.Mocked<IHashService> {
  return {
    compare: jest.fn().mockResolvedValue(false),
    ...overrides,
  } as jest.Mocked<IHashService>;
}

function buildMockDispatcher(): jest.Mocked<IEventDispatcher> {
  return {
    dispatch:    jest.fn().mockResolvedValue(undefined),
    dispatchAll: jest.fn().mockResolvedValue(undefined),
  };
}

// ─── Fixtures ─────────────────────────────────────────────────────────────────
const ACTIVE_USER: User = {
  id:           makeUserId('user-001'),
  email:        makeEmail('doctor@clinica.com'),
  displayName:  'Dr. García',
  avatarUrl:    null,
  isActive:     true,
  isSuperAdmin: false,
  tenantRoles: [{
    tenantId:   makeTenantId('tenant-001'),
    role:       Role.DOCTOR,
    assignedAt: new Date(),
    assignedBy: makeUserId('admin-001'),
  }],
  lastLoginAt: null,
  createdAt:   new Date(),
  updatedAt:   new Date(),
};

const INACTIVE_USER: User = { ...ACTIVE_USER, isActive: false };

const PASSWORD_HASH = '$2b$10$hashedpassword';

const BASE_INPUT: AuthenticateUserInput = {
  email:     'doctor@clinica.com',
  password:  'MySecurePass!',
  ipAddress: '192.168.1.1',
  userAgent: 'Mozilla/5.0',
};

// ─── Tests ────────────────────────────────────────────────────────────────────
describe('AuthenticateUserUseCase', () => {

  it('[TEST 1] lanza InvalidCredentialsError y emite AUTHENTICATION_FAILED si el email no existe', async () => {
    const authUserRepo = buildMockAuthUserRepo({ findByEmailWithHash: jest.fn().mockResolvedValue(null) });
    const hashService  = buildMockHashService();
    const dispatcher   = buildMockDispatcher();
    const useCase      = new AuthenticateUserUseCase(authUserRepo, hashService, dispatcher);

    await expect(useCase.execute(BASE_INPUT)).rejects.toThrow(InvalidCredentialsError);

    expect(dispatcher.dispatch).toHaveBeenCalledTimes(1);
    const event = (dispatcher.dispatch as jest.Mock).mock.calls[0][0];
    expect(event.eventType).toBe('IAM.AUTHENTICATION_FAILED');
    expect(event.payload.failureReason).toBe('INVALID_CREDENTIALS');
    expect(event.payload.attemptedEmail).toBe(BASE_INPUT.email);
  });

  it('[TEST 2] lanza UserDeactivatedError y emite AUTHENTICATION_FAILED(USER_DEACTIVATED) si isActive=false', async () => {
    const authUserRepo = buildMockAuthUserRepo({
      findByEmailWithHash: jest.fn().mockResolvedValue({ user: INACTIVE_USER, passwordHash: PASSWORD_HASH }),
    });
    const hashService  = buildMockHashService();
    const dispatcher   = buildMockDispatcher();
    const useCase      = new AuthenticateUserUseCase(authUserRepo, hashService, dispatcher);

    await expect(useCase.execute(BASE_INPUT)).rejects.toThrow(UserDeactivatedError);

    expect(dispatcher.dispatch).toHaveBeenCalledTimes(1);
    const event = (dispatcher.dispatch as jest.Mock).mock.calls[0][0];
    expect(event.eventType).toBe('IAM.AUTHENTICATION_FAILED');
    expect(event.payload.failureReason).toBe('USER_DEACTIVATED');
  });

  it('[TEST 3] lanza InvalidCredentialsError y emite AUTHENTICATION_FAILED si la contraseña no coincide', async () => {
    const authUserRepo = buildMockAuthUserRepo({
      findByEmailWithHash: jest.fn().mockResolvedValue({ user: ACTIVE_USER, passwordHash: PASSWORD_HASH }),
    });
    const hashService  = buildMockHashService({ compare: jest.fn().mockResolvedValue(false) });
    const dispatcher   = buildMockDispatcher();
    const useCase      = new AuthenticateUserUseCase(authUserRepo, hashService, dispatcher);

    await expect(useCase.execute(BASE_INPUT)).rejects.toThrow(InvalidCredentialsError);

    expect(dispatcher.dispatch).toHaveBeenCalledTimes(1);
    const event = (dispatcher.dispatch as jest.Mock).mock.calls[0][0];
    expect(event.eventType).toBe('IAM.AUTHENTICATION_FAILED');
    expect(event.payload.failureReason).toBe('INVALID_CREDENTIALS');
  });

  it('[TEST 4] retorna { user, activeTenantIds } y emite UserAuthenticatedEvent en el caso feliz', async () => {
    const authUserRepo = buildMockAuthUserRepo({
      findByEmailWithHash: jest.fn().mockResolvedValue({ user: ACTIVE_USER, passwordHash: PASSWORD_HASH }),
    });
    const hashService  = buildMockHashService({ compare: jest.fn().mockResolvedValue(true) });
    const dispatcher   = buildMockDispatcher();
    const useCase      = new AuthenticateUserUseCase(authUserRepo, hashService, dispatcher);

    const result = await useCase.execute(BASE_INPUT);

    expect(result.user).toBe(ACTIVE_USER);
    expect(result.activeTenantIds).toEqual(['tenant-001']);

    expect(dispatcher.dispatch).toHaveBeenCalledTimes(1);
    const event = (dispatcher.dispatch as jest.Mock).mock.calls[0][0];
    expect(event.eventType).toBe('IAM.USER_AUTHENTICATED');
    expect(event.payload.userId).toBe(ACTIVE_USER.id.value);
    expect(event.payload.ipAddress).toBe(BASE_INPUT.ipAddress);
  });
});
