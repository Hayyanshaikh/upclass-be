import { prisma } from '../prisma-client.ts';
import {
  defaultModuleActions,
  permissionGroups,
} from '../../src/common/constants/modules.ts';

const permissionDefinitions = permissionGroups.flatMap((group, groupIndex) =>
  group.modules.flatMap((module, moduleIndex) =>
    (module.actions ?? defaultModuleActions).map((action, actionIndex) => ({
      key: `${module.key}.${action.toLowerCase()}`,
      description: `${action} ${module.name}`,
      group: group.name,
      module: module.name,
      action,
      sortOrder: groupIndex * 1000 + moduleIndex * 10 + actionIndex,
    })),
  ),
);

export async function seedPermissions() {
  const permissions = await prisma.$transaction(
    permissionDefinitions.map((permission) =>
      prisma.permission.upsert({
        where: { key: permission.key },
        update: permission,
        create: permission,
      }),
    ),
    {
      maxWait: 10000,
      timeout: 60000,
    },
  );

  await prisma.permission.deleteMany({
    where: { key: { endsWith: '.lookup' } },
  });

  return permissions;
}