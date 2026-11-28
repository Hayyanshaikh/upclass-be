import { systemModules } from './modules.ts';

export const GRACE_PERIOD_DAYS = 7;

export const coreModuleKeys = systemModules
  .filter((module) => module.isCore)
  .map((module) => module.key);

export const sellableModuleKeys = systemModules
  .filter((module) => !module.isCore && module.group !== 'Platform')
  .map((module) => module.key);

// Keeps core, platform and permission keys that are not plan-gated, and only
// keeps sellable module keys that the plan actually includes.
export function selectPermissionKeysForModules(
  keys: string[],
  planModuleKeys: Iterable<string>,
): string[] {
  const allowed = new Set(planModuleKeys);

  return keys.filter((key) => {
    const moduleKey = key.split('.')[0];
    return !sellableModuleKeys.includes(moduleKey) || allowed.has(moduleKey);
  });
}