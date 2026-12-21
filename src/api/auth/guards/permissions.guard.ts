import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../../../database/prisma.service.ts';
import { PERMISSIONS_KEY } from '../decorators/permissions.decorator.ts';
import { moduleByKey } from '../../../common/constants/modules.ts';
import { sellableModuleKeys } from '../../../common/constants/subscription.ts';
import {
  getAccessModuleKeys,
  isUsableStatus,
  resolveEffectiveStatus,
} from '../../subscriptions/subscription.util.ts';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredPermissions =
      this.reflector.getAllAndOverride<string[]>(PERMISSIONS_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) || [];

    // If no permissions required, allow
    if (requiredPermissions.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;
    if (!user) {
      // JwtAuthGuard should have thrown 401 already
      return false;
    }

    const roleId = user.role;
    // Fetch permissions for the role
    const rolePermissions = await this.prisma.rolePermission.findMany({
      where: { roleId },
      include: { permission: true },
    });
    const permissionKeys = rolePermissions.map((rp) => rp.permission.key);

    const hasAll = requiredPermissions.every((perm) =>
      permissionKeys.includes(perm),
    );
    if (!hasAll) {
      throw new ForbiddenException('Insufficient permissions');
    }

    await this.assertModulesSubscribed(requiredPermissions, user.schoolId);

    return true;
  }

  // Sellable modules must be part of the school's subscription plan;
  // core and platform modules are always allowed.
  private async assertModulesSubscribed(
    requiredPermissions: string[],
    schoolId?: string,
  ): Promise<void> {
    const moduleKeys = [
      ...new Set(requiredPermissions.map((permission) => permission.split('.')[0])),
    ];
    const gatedModuleKeys = moduleKeys.filter((key) =>
      sellableModuleKeys.includes(key),
    );

    if (gatedModuleKeys.length === 0 || !schoolId) {
      return;
    }

    const subscription = await this.prisma.schoolSubscription.findFirst({
      where: { schoolId, status: { not: 'CANCELLED' } },
      orderBy: { createdAt: 'desc' },
      include: {
        plan: { include: { modules: { include: { module: true } } } },
      },
    });

    const allowedModuleKeys = new Set<string>();

    if (
      subscription &&
      isUsableStatus(resolveEffectiveStatus(subscription))
    ) {
      getAccessModuleKeys(subscription).forEach((key) =>
        allowedModuleKeys.add(key),
      );
    }

    const blockedModuleKeys = gatedModuleKeys.filter(
      (key) => !allowedModuleKeys.has(key),
    );

    if (blockedModuleKeys.length > 0) {
      const moduleName =
        moduleByKey.get(blockedModuleKeys[0])?.name ?? blockedModuleKeys[0];
      throw new ForbiddenException(
        `Your subscription plan does not include the ${moduleName} module.`,
      );
    }
  }
}