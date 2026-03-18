import { randomUUID } from 'crypto';
import type { IRevokeRoleFromUser, RevokeRoleInput }
  from '../../../domain/iam/use-cases/revoke-role.use-case';
import type { IUserRepository }   from '../../../domain/iam/repositories/user.repository';
import type { ITenantRepository } from '../../../domain/iam/repositories/tenant.repository';
import type { ICheckPermission }  from '../../../domain/iam/use-cases/check-permission.use-case';
import type { IEventDispatcher }  from '../../../domain/iam/events/event-dispatcher';
import type { UserId }   from '../../../domain/iam/value-objects/user-id.vo';
import type { TenantId } from '../../../domain/iam/value-objects/tenant-id.vo';
import type { RoleRevokedEvent } from '../../../domain/iam/events/iam.events';
import {
  InsufficientPermissionError,
  TenantInactiveError,
  BusinessInvariantViolation,
} from '../../../domain/iam/errors/iam.errors';
import { Permission } from '../../../domain/iam/entities/permission.entity';
import { Role }       from '../../../domain/iam/value-objects/role.vo';

export class RevokeRoleFromUserUseCase implements IRevokeRoleFromUser {
  constructor(
    private readonly userRepo: IUserRepository,
    private readonly tenantRepo: ITenantRepository,
    private readonly checkPermission: ICheckPermission,
    private readonly dispatcher: IEventDispatcher,
  ) {}

  async execute(input: RevokeRoleInput): Promise<void> {
    // Paso 1 — Permiso del executor (cortocircuito)
    const hasPermission = await this.checkPermission.execute({
      userId:     input.executorId,
      tenantId:   input.executorTenantId,
      permission: Permission.ROLE_REVOKE,
    });
    if (!hasPermission) {
      throw new InsufficientPermissionError(input.executorId, Permission.ROLE_REVOKE);
    }

    // Paso 2 — Tenant activo
    const targetTenantIdVO = { value: input.targetTenantId } as unknown as TenantId;
    const tenant = await this.tenantRepo.findById(targetTenantIdVO);
    if (tenant === null || !tenant.isActive) {
      throw new TenantInactiveError(input.targetTenantId);
    }

    // Paso 3 — Obtener usuario destino y su rol actual en el tenant
    const targetUserIdVO = { value: input.targetUserId } as unknown as UserId;
    const targetUser = await this.userRepo.findById(targetUserIdVO);
    if (targetUser === null) {
      throw new BusinessInvariantViolation(
        'USER_NOT_FOUND',
        `User [${input.targetUserId}] does not exist.`,
      );
    }

    const existingRole = targetUser.tenantRoles.find(
      r => r.tenantId.value === input.targetTenantId,
    );
    if (existingRole === undefined) {
      throw new BusinessInvariantViolation(
        'ROLE_NOT_FOUND',
        `User [${input.targetUserId}] has no role in tenant [${input.targetTenantId}].`,
      );
    }

    // Paso 4 — Anti-huérfano: user no puede quedar sin ningún rol
    if (!targetUser.isSuperAdmin && targetUser.tenantRoles.length === 1) {
      throw new BusinessInvariantViolation(
        'ORPHAN_USER',
        `Cannot revoke last role from user [${input.targetUserId}]. User would become orphaned.`,
      );
    }

    // Paso 5 — Anti lock-out: CLINIC_ADMIN no puede auto-revocarse
    if (input.executorId === input.targetUserId && existingRole.role === Role.CLINIC_ADMIN) {
      throw new BusinessInvariantViolation(
        'SELF_REVOCATION_LOCKOUT',
        `CLINIC_ADMIN [${input.executorId}] cannot revoke their own admin role.`,
      );
    }

    // Paso 6 — Persistir
    await this.userRepo.removeTenantRole(targetUserIdVO, targetTenantIdVO);

    // Paso 7 — Evento
    const now = new Date();
    const event: RoleRevokedEvent = {
      eventId:       randomUUID(),
      eventType:     'IAM.ROLE_REVOKED',
      occurredAt:    now,
      triggeredBy:   input.executorId,
      tenantId:      input.targetTenantId,
      schemaVersion: 1,
      payload: {
        userId:       input.targetUserId,
        previousRole: existingRole.role,
        tenantId:     input.targetTenantId,
        revokedBy:    input.executorId,
      },
    };
    await this.dispatcher.dispatch(event);
  }
}
