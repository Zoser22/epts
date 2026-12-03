import type { Role } from '../backend/src/core/types';

/**
 * The real people and teams (no passwords here). Used once by setupUsers() to fill the Users and
 * Teams sheets. After that people are managed from the site (Manager > People).
 */
export interface RosterPerson { user_id: string; full_name: string; role: Role; team_id: string }

export const ROSTER_TEAMS = [
  { team_id: 'T-SARAH', team_name: 'Team Sarah', dm_user_id: 'DM-01' },
  { team_id: 'T-MARKO', team_name: 'Team Marko', dm_user_id: 'DM-02' },
  { team_id: 'T-ABED', team_name: 'Team Abed', dm_user_id: 'DM-03' },
];

export const ROSTER: RosterPerson[] = [
  { user_id: 'EMP-001', full_name: 'Mostafa Amr Mohamed Ahmed Mohamed', role: 'employee', team_id: 'T-SARAH' },
  { user_id: 'EMP-002', full_name: 'Esraa Mohamed Qotb Mohamed', role: 'employee', team_id: 'T-MARKO' },
  { user_id: 'EMP-003', full_name: 'Ahmed Abdelmagid Salama Abdelazim', role: 'employee', team_id: 'T-MARKO' },
  { user_id: 'EMP-004', full_name: 'Rania Mostafa Diab', role: 'employee', team_id: 'T-SARAH' },
  { user_id: 'EMP-005', full_name: 'Shahd Sabry Ali Ahmed', role: 'employee', team_id: 'T-SARAH' },
  { user_id: 'EMP-006', full_name: 'Youssef Bassem Lotfy', role: 'employee', team_id: 'T-SARAH' },
  { user_id: 'EMP-007', full_name: 'Abdelrahman Othman Hassanein', role: 'employee', team_id: 'T-SARAH' },
  { user_id: 'EMP-008', full_name: 'Mostafa Khaled Mostafa', role: 'employee', team_id: 'T-ABED' },
  { user_id: 'EMP-009', full_name: 'Haidy Mohamed Ahmed ElSayed', role: 'employee', team_id: 'T-MARKO' },
  { user_id: 'EMP-010', full_name: 'Peter Saad Shalaby Saeed', role: 'employee', team_id: 'T-SARAH' },
  { user_id: 'EMP-011', full_name: 'Ahmed Ayman Ali ElSayed', role: 'employee', team_id: 'T-ABED' },
  { user_id: 'EMP-012', full_name: 'Mohamed Ahmed Abdelaziz ElSayed Mohamed', role: 'employee', team_id: 'T-ABED' },
  { user_id: 'EMP-013', full_name: 'Abdelrahman Hassan Saad Mohamed', role: 'employee', team_id: 'T-ABED' },
  { user_id: 'EMP-014', full_name: 'Sondos Amr Mahmoud Ahmed Morsi', role: 'employee', team_id: 'T-SARAH' },
  { user_id: 'DM-01', full_name: 'Sarah Marzouq', role: 'dm', team_id: 'T-SARAH' },
  { user_id: 'DM-02', full_name: 'Marko Emad', role: 'dm', team_id: 'T-MARKO' },
  { user_id: 'DM-03', full_name: 'Abed Ali', role: 'dm', team_id: 'T-ABED' },
  { user_id: 'MGR-01', full_name: 'Hatem Bahgat', role: 'manager', team_id: '' },
  { user_id: 'MGR-02', full_name: 'Sandy Joseph', role: 'manager', team_id: '' },
  { user_id: 'MGR-03', full_name: 'Maria Nassim', role: 'manager', team_id: '' },
];
