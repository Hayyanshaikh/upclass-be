import {
  coreModuleKeys,
  GRACE_PERIOD_DAYS,
} from '../../common/constants/subscription.ts';
import { BillingCycle } from '../../generated/prisma/client.ts';

export type EffectiveSubscriptionStatus =
  | 'TRIAL'
  | 'ACTIVE'
  | 'GRACE'
  | 'EXPIRED';

export interface SubscriptionTimelineLike {
  status: string;
  startDate: Date;
  endDate: Date;
  trialEndsAt?: Date | null;
  graceEndsAt?: Date | null;
}

export interface SubscriptionWithPlanLike extends SubscriptionTimelineLike {
  id: string;
  planId: string;
  plan: {
    name: string;
    price: number | { toString(): string };
    billingCycle: BillingCycle;
    modules: Array<{
      module: {
        key: string;
        isActive: boolean;
      };
    }>;
  };
}

export function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

export function calculateEndDate(
  startDate: Date,
  billingCycle: string,
  plan?: { customEndDate?: Date | null; customDays?: number },
): Date {
  if (billingCycle === 'CUSTOM' && plan?.customEndDate) {
    return new Date(plan.customEndDate);
  }
  const result = new Date(startDate);
  switch (billingCycle) {
    case 'QUARTERLY':
      result.setMonth(result.getMonth() + 3);
      break;
    case 'YEARLY':
      result.setFullYear(result.getFullYear() + 1);
      break;
    case 'ONE_TIME':
      result.setFullYear(result.getFullYear() + 10);
      break;
    case 'CUSTOM':
      result.setDate(result.getDate() + (plan?.customDays ?? 0));
      break;
    default:
      result.setMonth(result.getMonth() + 1);
  }
  return result;
}

export function resolveGraceEndsAt(
  subscription: SubscriptionTimelineLike,
): Date {
  return subscription.graceEndsAt ?? addDays(subscription.endDate, GRACE_PERIOD_DAYS);
}

export function resolveEffectiveStatus(
  subscription: SubscriptionTimelineLike,
  now: Date = new Date(),
): EffectiveSubscriptionStatus {
  if (subscription.status === 'CANCELLED' || subscription.status === 'EXPIRED') {
    return 'EXPIRED';
  }

  if (
    subscription.status === 'TRIAL' &&
    subscription.trialEndsAt &&
    now <= subscription.trialEndsAt
  ) {
    return 'TRIAL';
  }

  if (now > resolveGraceEndsAt(subscription)) {
    return 'EXPIRED';
  }

  if (now > subscription.endDate) {
    return 'GRACE';
  }

  return 'ACTIVE';
}

export function isUsableStatus(status: EffectiveSubscriptionStatus): boolean {
  return status !== 'EXPIRED';
}

export function getAccessModuleKeys(
  subscription: SubscriptionWithPlanLike,
): string[] {
  const planModuleKeys = subscription.plan.modules
    .filter(({ module }) => module.isActive)
    .map(({ module }) => module.key);

  return [...new Set([...coreModuleKeys, ...planModuleKeys])];
}

export function toSubscriptionSummary(subscription: SubscriptionWithPlanLike) {
  const status = resolveEffectiveStatus(subscription);

  return {
    id: subscription.id,
    planId: subscription.planId,
    planName: subscription.plan.name,
    price: Number(subscription.plan.price),
    billingCycle: subscription.plan.billingCycle,
    status,
    startDate: subscription.startDate,
    endDate: subscription.endDate,
    trialEndsAt: subscription.trialEndsAt ?? null,
    graceEndsAt: resolveGraceEndsAt(subscription),
    modules: isUsableStatus(status)
      ? getAccessModuleKeys(subscription)
      : ([] as string[]),
  };
}