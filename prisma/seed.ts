import { prisma } from './prisma-client.ts';
import { seedPermissions } from './seeds/permission.seed.ts';
import { seedModules } from './seeds/module.seed.ts';
import { seedPlans, seedSchoolSubscriptions } from './seeds/plan.seed.ts';
import { seedRoles } from './seeds/role.seed.ts';
import { seedRolePermissions } from './seeds/role-permission.seed.ts';
import { seedUsers } from './seeds/user.seed.ts';

async function main() {
  await seedPermissions();

  await seedModules();

  await seedPlans();

  await seedSchoolSubscriptions();

  const roles = await seedRoles();

  await seedRolePermissions();

  const superAdminRole = roles.find((role) => role.slug === 'super_admin');

  if (!superAdminRole) {
    throw new Error('Super Admin role not found.');
  }

  await seedUsers(superAdminRole.id);

  console.log('All seeds completed successfully.');
}

main()
  .catch((error) => {
    console.error('Seeding failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
