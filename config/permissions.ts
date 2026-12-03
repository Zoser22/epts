import type { Role } from '../backend/src/core/types';

/**
 * Who may do what. The server checks this table on every request; the screens only use it to
 * hide buttons. To give or remove a permission, edit the table below (one line per permission).
 * Data scope (own data / own team / everyone) is enforced separately in backend/src/core/access.ts.
 */
export const PERMISSIONS = {
  'self:view': ['employee'],
  'self:submit': ['employee'],
  'team:view': ['dm', 'manager'],
  'notes:write': ['dm', 'manager'],
  'company:view': ['manager'],
  'users:manage': ['manager'],
  'teams:manage': ['manager'],
  'questions:manage': ['manager'],
  'periods:manage': ['manager'],
  'submissions:reopen': ['manager'],
  'submissions:edit': ['manager'],
  'settings:manage': ['manager'],
  'audit:view': ['manager'],
} as const satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof PERMISSIONS;

export const can = (role: Role, perm: Permission): boolean => (PERMISSIONS[perm] as readonly Role[]).includes(role);
export const permissionsFor = (role: Role): Permission[] => (Object.keys(PERMISSIONS) as Permission[]).filter((p) => can(role, p));
