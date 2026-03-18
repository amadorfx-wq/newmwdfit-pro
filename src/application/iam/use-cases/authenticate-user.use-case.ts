import { randomUUID } from 'crypto';
import type { IAuthenticateUser, AuthenticateUserInput, AuthenticateUserOutput }
  from '../../../domain/iam/use-cases/authenticate-user.use-case';
import type { IEventDispatcher }  from '../../../domain/iam/events/event-dispatcher';
import type { User }  from '../../../domain/iam/entities/user.entity';
import type { Email } from '../../../domain/iam/value-objects/email.vo';
import type { UserAuthenticatedEvent, AuthenticationFailedEvent }
  from '../../../domain/iam/events/iam.events';
import {
  InvalidCredentialsError,
  UserDeactivatedError,
} from '../../../domain/iam/errors/iam.errors';

// ─── Application Ports ────────────────────────────────────────────────────────

/** Retorna user + passwordHash en un solo query. null si el email no existe. */
export interface IAuthUserRepository {
  findByEmailWithHash(email: Email): Promise<{ user: User; passwordHash: string } | null>;
}

/** Puerto de comparación de contraseñas — desacopla bcrypt del dominio. */
export interface IHashService {
  compare(plain: string, hash: string): Promise<boolean>;
}

// ─── Use Case ────────────────────────────────────────────────────────────────

export class AuthenticateUserUseCase implements IAuthenticateUser {
  constructor(
    private readonly authUserRepo: IAuthUserRepository,
    private readonly hashService: IHashService,
    private readonly dispatcher: IEventDispatcher,
  ) {}

  async execute(input: AuthenticateUserInput): Promise<AuthenticateUserOutput> {
    const emailVO = { value: input.email } as unknown as Email;
    const now     = new Date();

    // Paso 1 — Buscar usuario por email
    const found = await this.authUserRepo.findByEmailWithHash(emailVO);
    if (found === null) {
      const failEvent: AuthenticationFailedEvent = {
        eventId:       randomUUID(),
        eventType:     'IAM.AUTHENTICATION_FAILED',
        occurredAt:    now,
        triggeredBy:   null,
        tenantId:      null,
        schemaVersion: 1,
        payload: {
          attemptedEmail: input.email,
          ipAddress:      input.ipAddress,
          failureReason:  'INVALID_CREDENTIALS',
        },
      };
      await this.dispatcher.dispatch(failEvent);
      throw new InvalidCredentialsError();
    }

    const { user, passwordHash } = found;

    // Paso 2 — Verificar cuenta activa
    if (!user.isActive) {
      const failEvent: AuthenticationFailedEvent = {
        eventId:       randomUUID(),
        eventType:     'IAM.AUTHENTICATION_FAILED',
        occurredAt:    now,
        triggeredBy:   null,
        tenantId:      user.tenantRoles[0]?.tenantId.value ?? null,
        schemaVersion: 1,
        payload: {
          attemptedEmail: input.email,
          ipAddress:      input.ipAddress,
          failureReason:  'USER_DEACTIVATED',
        },
      };
      await this.dispatcher.dispatch(failEvent);
      throw new UserDeactivatedError(user.id.value);
    }

    // Paso 3 — Comparar contraseña
    const isValid = await this.hashService.compare(input.password, passwordHash);
    if (!isValid) {
      const failEvent: AuthenticationFailedEvent = {
        eventId:       randomUUID(),
        eventType:     'IAM.AUTHENTICATION_FAILED',
        occurredAt:    now,
        triggeredBy:   null,
        tenantId:      null,
        schemaVersion: 1,
        payload: {
          attemptedEmail: input.email,
          ipAddress:      input.ipAddress,
          failureReason:  'INVALID_CREDENTIALS',
        },
      };
      await this.dispatcher.dispatch(failEvent);
      throw new InvalidCredentialsError();
    }

    // Paso 4 — Éxito
    const activeTenantIds = user.tenantRoles.map(r => r.tenantId.value);

    const successEvent: UserAuthenticatedEvent = {
      eventId:       randomUUID(),
      eventType:     'IAM.USER_AUTHENTICATED',
      occurredAt:    now,
      triggeredBy:   user.id.value,
      tenantId:      activeTenantIds[0] ?? null,
      schemaVersion: 1,
      payload: {
        userId:    user.id.value,
        ipAddress: input.ipAddress,
        userAgent: input.userAgent,
      },
    };
    await this.dispatcher.dispatch(successEvent);

    return { user, activeTenantIds };
  }
}
