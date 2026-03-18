import { randomUUID } from 'crypto';
import type { IUserRepository }  from '../../../domain/iam/repositories/user.repository';
import type { ITenantRepository } from '../../../domain/iam/repositories/tenant.repository';
import type { IEventDispatcher }  from '../../../domain/iam/events/event-dispatcher';
import type { IRegisterUser, RegisterUserInput } from '../../../domain/iam/use-cases/register-user.use-case';
import type { User }             from '../../../domain/iam/entities/user.entity';
import type { UserId }           from '../../../domain/iam/value-objects/user-id.vo';
import type { TenantId }         from '../../../domain/iam/value-objects/tenant-id.vo';
import type { Email }            from '../../../domain/iam/value-objects/email.vo';
import type { UserRegisteredEvent } from '../../../domain/iam/events/iam.events';
import {
  DuplicateEmailError,
  TenantInactiveError,
  TenantUserLimitExceededError,
} from '../../../domain/iam/errors/iam.errors';
import { Role } from '../../../domain/iam/value-objects/role.vo';

export class RegisterUserUseCase implements IRegisterUser {
  constructor(
    private readonly userRepo: IUserRepository,
    private readonly tenantRepo: ITenantRepository,
    private readonly dispatcher: IEventDispatcher,
  ) {}

  async execute(input: RegisterUserInput): Promise<User> {
    // Paso 1 — Email único (cortocircuito: no se consulta tenant si falla)
    const emailVO = { value: input.email } as unknown as Email;
    if (await this.userRepo.existsByEmail(emailVO)) {
      throw new DuplicateEmailError();
    }

    // Paso 2 + 3 — Validar Tenant y límite de usuarios
    let tenantIdVO: TenantId | null = null;
    if (input.tenantId !== undefined) {
      tenantIdVO = { value: input.tenantId } as unknown as TenantId;
      const tenant = await this.tenantRepo.findById(tenantIdVO);
      if (tenant === null || !tenant.isActive) {
        throw new TenantInactiveError(input.tenantId);
      }
      const count = await this.userRepo.countByTenant(tenantIdVO);
      if (count >= tenant.metadata.maxUsers) {
        throw new TenantUserLimitExceededError(input.tenantId, tenant.metadata.maxUsers);
      }
    }

    // Paso 4 — Construir entidad User (branded types via type assertion controlada)
    const userId: UserId       = { value: randomUUID() } as unknown as UserId;
    const assignedById: UserId = { value: input.assignedBy } as unknown as UserId;
    const now = new Date();

    const newUser: User = {
      id:           userId,
      email:        emailVO,
      displayName:  input.displayName,
      avatarUrl:    null,
      isActive:     true,
      isSuperAdmin: input.role === Role.SUPERADMIN,
      tenantRoles:  (input.role !== Role.SUPERADMIN && tenantIdVO !== null)
        ? [{ tenantId: tenantIdVO, role: input.role, assignedAt: now, assignedBy: assignedById }]
        : [],
      lastLoginAt:  null,
      createdAt:    now,
      updatedAt:    now,
    };

    // Paso 5 — Persistir
    const savedUser = await this.userRepo.save(newUser);

    // Paso 6 — Disparar evento de dominio
    const event: UserRegisteredEvent = {
      eventId:       randomUUID(),
      eventType:     'IAM.USER_REGISTERED',
      occurredAt:    now,
      triggeredBy:   input.assignedBy,
      tenantId:      input.tenantId ?? null,
      schemaVersion: 1,
      payload: {
        userId:          savedUser.id.value,
        email:           input.email,
        initialRole:     input.role,
        initialTenantId: input.tenantId ?? null,
      },
    };
    await this.dispatcher.dispatch(event);

    // Paso 7 — Retornar entidad persistida
    return savedUser;
  }
}
