import type { ICheckPermission, CheckPermissionInput }
  from '../../../domain/iam/use-cases/check-permission.use-case';
import type { IUserRepository } from '../../../domain/iam/repositories/user.repository';
import type { UserId } from '../../../domain/iam/value-objects/user-id.vo';
import { DEFAULT_ROLE_PERMISSION_MATRIX } from '../../../domain/iam/entities/permission.entity';

export class CheckPermissionUseCase implements ICheckPermission {
  constructor(private readonly userRepo: IUserRepository) {}

  async execute(input: CheckPermissionInput): Promise<boolean> {
    const userIdVO = { value: input.userId } as unknown as UserId;
    const user = await this.userRepo.findById(userIdVO);

    if (user === null) return false;

    if (user.isSuperAdmin) return true;

    const tenantRole = user.tenantRoles.find(r => r.tenantId.value === input.tenantId);
    if (tenantRole === undefined) return false;

    const allowedPermissions = DEFAULT_ROLE_PERMISSION_MATRIX[tenantRole.role];
    return allowedPermissions.includes(input.permission);
  }
}
