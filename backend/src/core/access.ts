import { fail } from './errors';
import type { Data } from './service';
import type { Role, UserRecord } from './types';

export const teamsOfDm = (d: Data, dm: UserRecord) => d.teams.filter((t) => t.dm_user_id === dm.user_id && t.active_status === 'ACTIVE');

/**
 * Data scope. Permissions (config/permissions.ts) say what a role may do; this says to whom:
 * an employee only to themselves, a DM to their own team's employees, a manager to everyone.
 */
export function canSee(d: Data, me: UserRecord, target: UserRecord): boolean {
  if (me.role === 'manager') return true;
  if (me.role === 'employee') return target.user_id === me.user_id;
  return target.role === 'employee' && teamsOfDm(d, me).some((t) => t.team_id === target.team_id);
}

export function requireVisible(d: Data, me: UserRecord, target: UserRecord | undefined): UserRecord {
  // The same answer for "does not exist" and "not yours", so IDs can't be probed.
  if (!target || !canSee(d, me, target)) fail('NOT_FOUND', 'Person not found');
  return target as UserRecord;
}

export const isRole = (u: UserRecord, ...roles: Role[]) => roles.includes(u.role);
