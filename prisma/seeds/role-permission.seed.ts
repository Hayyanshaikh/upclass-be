import { SubscriptionStatus } from '../../src/generated/prisma/client.ts';
import { rolePermissions } from '../../src/common/constants/role-permissions.ts';
import { selectPermissionKeysForModules } from '../../src/common/constants/subscription.ts';
import { prisma } from '../prisma-client.ts';

export async function seedRolePermissions() {
  const permissions = await prisma.permission.findMany();
  const roles = await prisma.role.findMany();
  const subscriptions = await prisma.schoolSubscription.findMany({
    where: { status: { not: SubscriptionStatus.CANCELLED } },
    orderBy: { createdAt: 'desc' },
    include: { plan: { include: { modules: { include: { module: true } } } } },
  });

  const planModuleKeysBySchool = new Map<string, string[]>();

  for (const subscription of subscriptions) {
    if (planModuleKeysBySchool.has(subscription.schoolId)) continue;

    planModuleKeysBySchool.set(
      subscription.schoolId,
      subscription.plan.modules
        .filter(({ module }) => module.isActive)
        .map(({ module }) => module.key),
    );
  }

  for (const role of roles) {
    const defaultKeys = rolePermissions[role.slug];

    if (!defaultKeys) continue;

    const keys = role.schoolId
      ? selectPermissionKeysForModules(
          defaultKeys,
          planModuleKeysBySchool.get(role.schoolId) ?? [],
        )
      : defaultKeys;

    const allowedPermissions = keys.includes('*')
      ? permissions
      : permissions.filter((permission: any) => keys.includes(permission.key));

    await prisma.rolePermission.createMany({
      data: allowedPermissions.map((permission: any) => ({
        roleId: role.id,
        permissionId: permission.id,
      })),
      skipDuplicates: true,
    });
  }

  console.log('Role permissions seeded successfully');
}