import { randomUUID } from 'crypto';
import type { IAssignRoleToUser, AssignRoleInput }
  from '../../../domain/iam/use-cases/assign-role.use-case';
import type { IUserRepository }   from '../../../domain/iam/repositories/user.repository';
import type { ITenantRepository } from '../../../domain/iam/repositories/tenant.repository';
import type { ICheckPermission }  from '../../../domain/iam/use-cases/check-permission.use-case';
import type { IEventDispatcher }  from '../../../domain/iam/events/event-dispatcher';
import type { UserId }     from '../../../domain/iam/value-objects/user-id.vo';
import type { TenantId }   from '../../../domain/iam/value-objects/tenant-id.vo';
import type { TenantRole } from '../../../domain/iam/entities/user.entity';
import type { RoleAssignedEvent } from '../../../domain/iam/events/iam.events';
import {
  InsufficientPermissionError,
  TenantInactiveError,
  BusinessInvariantViolation,
} from '../../../domain/iam/errors/iam.errors';
import { Permission } from '../../../domain/iam/entities/permission.entity';
import { Role }       from '../../../domain/iam/value-objects/role.vo';

export class AssignRoleToUserUseCase implements IAssignRoleToUser {
  constructor(
    private readonly userRepo: IUserRepository,
    private readonly tenantRepo: ITenantRepository,
    private readonly checkPermission: ICheckPermission,
    private readonly dispatcher: IEventDispatcher,
  ) {}

  async execute(input: AssignRoleInput): Promise<void> {
    // Paso 1 — Permiso del executor (cortocircuito)
    const hasPermission = await this.checkPermission.execute({
      userId:     input.executorId,
      tenantId:   input.executorTenantId,
      permission: Permission.ROLE_ASSIGN,
    });
    if (!hasPermission) {
      throw new InsufficientPermissionError(input.executorId, Permission.ROLE_ASSIGN);
    }

    // Paso 2 — Tenant activo
    const targetTenantIdVO = { value: input.targetTenantId } as unknown as TenantId;
    const tenant = await this.tenantRepo.findById(targetTenantIdVO);
    if (tenant === null || !tenant.isActive) {
      throw new TenantInactiveError(input.targetTenantId);
    }

    // Paso 3 — Obtener usuario destino
    const targetUserIdVO = { value: input.targetUserId } as unknown as UserId;
    const targetUser = await this.userRepo.findById(targetUserIdVO);
    if (targetUser === null) {
      throw new BusinessInvariantViolation(
        'USER_NOT_FOUND',
        `User [${input.targetUserId}] does not exist.`,
      );
    }

    // Paso 4 — Bloquear conflicto SUPERADMIN (bidireccional)
    if (targetUser.isSuperAdmin && input.role !== Role.SUPERADMIN) {
      throw new BusinessInvariantViolation(
        'SUPERADMIN_ROLE_CONFLICT',
        `SUPERADMIN user [${input.targetUserId}] cannot receive tenant-scoped roles.`,
      );
    }
    if (!targetUser.isSuperAdmin && input.role === Role.SUPERADMIN) {
      throw new BusinessInvariantViolation(
        'SUPERADMIN_ROLE_CONFLICT',
        `Cannot assign SUPERADMIN role to a tenant-scoped user [${input.targetUserId}].`,
      );
    }

    // Paso 5 — Bloquear rol duplicado en el mismo tenant
    const alreadyHasRole = targetUser.tenantRoles.some(
      r => r.tenantId.value === input.targetTenantId,
    );
    if (alreadyHasRole) {
      throw new BusinessInvariantViolation(
        'DUPLICATE_TENANT_ROLE',
        `User [${input.targetUserId}] already has a role in tenant [${input.targetTenantId}].`,
      );
    }

    // Paso 6 — Persistir
    const executorIdVO = { value: input.executorId } as unknown as UserId;
    const now = new Date();
    const tenantRole: TenantRole = {
      tenantId:   targetTenantIdVO,
      role:       input.role,
      assignedAt: now,
      assignedBy: executorIdVO,
    };
    await this.userRepo.addTenantRole(targetUserIdVO, tenantRole);

    // Paso 7 — Evento
    const event: RoleAssignedEvent = {
      eventId:       randomUUID(),
      eventType:     'IAM.ROLE_ASSIGNED',
      occurredAt:    now,
      triggeredBy:   input.executorId,
      tenantId:      input.targetTenantId,
      schemaVersion: 1,
      payload: {
        userId:     input.targetUserId,
        role:       input.role,
        tenantId:   input.targetTenantId,
        assignedBy: input.executorId,
      },
    };
    await this.dispatcher.dispatch(event);
  }
}
