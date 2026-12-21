import { prisma } from '../prisma-client.ts';
import { systemModules } from '../../src/common/constants/modules.ts';

export async function seedModules() {
  return prisma.$transaction(
    systemModules.map((module, index) => {
      const data = {
        name: module.name,
        group: module.group,
        icon: module.icon ?? null,
        basePath: module.basePath ?? null,
        isCore: module.isCore ?? false,
        isActive: true,
        sortOrder: index,
      };

      return prisma.systemModule.upsert({
        where: { key: module.key },
        update: data,
        create: { key: module.key, ...data },
      });
    }),
    {
      maxWait: 10000,
      timeout: 60000,
    },
  );
}