import { prisma } from '../prisma-client.ts';
import {
  BillingCycle,
  SubscriptionStatus,
} from '../../src/generated/prisma/client.ts';

interface PlanDefinition {
  name: string;
  slug: string;
  description: string;
  billingCycle: BillingCycle;
  trialDays: number;
  sortOrder: number;
  moduleKeys: string[] | 'ALL';
}

const planDefinitions: PlanDefinition[] = [
  {
    name: 'Complete School System',
    slug: 'complete_school_system',
    description: 'Every school module except platform management.',
    billingCycle: BillingCycle.MONTHLY,
    trialDays: 14,
    sortOrder: 5,
    moduleKeys: 'ALL',
  },
];

export async function seedPlans() {
  const modules = await prisma.systemModule.findMany();
  const moduleIdByKey = new Map(
    modules.map((module) => [module.key, module.id]),
  );
  const allSchoolModuleKeys = modules
    .filter((module) => !module.isCore && module.group !== 'Platform')
    .map((module) => module.key);

  for (const definition of planDefinitions) {
    const moduleKeys =
      definition.moduleKeys === 'ALL'
        ? allSchoolModuleKeys
        : definition.moduleKeys;

    const moduleIds = moduleKeys
      .map((key) => moduleIdByKey.get(key))
      .filter((id): id is string => Boolean(id));

    const existingPlan = await prisma.plan.findUnique({
      where: { slug: definition.slug },
    });

    if (existingPlan) {
      if (definition.moduleKeys === 'ALL') {
        await prisma.planModule.createMany({
          data: moduleIds.map((moduleId) => ({
            planId: existingPlan.id,
            moduleId,
          })),
          skipDuplicates: true,
        });
      }
      continue;
    }

    await prisma.plan.create({
      data: {
        name: definition.name,
        slug: definition.slug,
        description: definition.description,
        billingCycle: definition.billingCycle,
        trialDays: definition.trialDays,
        sortOrder: definition.sortOrder,
        modules: {
          create: moduleIds.map((moduleId) => ({ moduleId })),
        },
      },
    });
  }
}

export async function seedSchoolSubscriptions() {
  const completePlan = await prisma.plan.findUnique({
    where: { slug: 'complete_school_system' },
  });

  if (!completePlan) {
    throw new Error('Complete School System plan not found.');
  }

  const schools = await prisma.school.findMany({
    where: { subscriptions: { none: {} } },
    select: { id: true },
  });

  if (!schools.length) return;

  const startDate = new Date();
  const endDate = new Date(startDate);
  endDate.setFullYear(endDate.getFullYear() + 1);

  await prisma.schoolSubscription.createMany({
    data: schools.map((school) => ({
      schoolId: school.id,
      planId: completePlan.id,
      status: SubscriptionStatus.ACTIVE,
      startDate,
      endDate,
    })),
  });

  console.log(
    `Assigned Complete School System plan to ${schools.length} school(s).`,
  );
}
