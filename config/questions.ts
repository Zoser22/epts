import type { QuestionRecord } from '../backend/src/core/types';

/**
 * The seven monthly questions (shown in English on the site). Used once to fill the Questions sheet;
 * after that a Manager edits them from the site (Manager > Questions).
 *
 * scoring: ratio  = actual / target, no upper limit
 *          capped = actual / target, at most 100%
 *          exact  = 100% only when actual equals target; more or less lowers it (and shows a Defect warning)
 */
export const DEFAULT_QUESTIONS: QuestionRecord[] = [
  { question_id: 'Q1', text_en: 'Total Visits', hint: 'All visits you made this month', input_type: 'single', label_a: 'Visits', label_b: '', target: 200, target_b: 0, scoring: 'ratio', weight: 1, sort_order: 1, active_status: 'ACTIVE' },
  { question_id: 'Q2', text_en: 'Doctors in List', hint: 'How many doctors are in your list (the target is exactly 85)', input_type: 'single', label_a: 'Doctors', label_b: '', target: 85, target_b: 0, scoring: 'exact', weight: 1, sort_order: 2, active_status: 'ACTIVE' },
  { question_id: 'Q3', text_en: 'Coverage', hint: 'How many of your 85 doctors you visited this month', input_type: 'single', label_a: 'Doctors covered', label_b: '', target: 85, target_b: 0, scoring: 'capped', weight: 1, sort_order: 3, active_status: 'ACTIVE' },
  { question_id: 'Q4', text_en: 'PM Visits', hint: 'Afternoon visits', input_type: 'single', label_a: 'Visits', label_b: '', target: 200, target_b: 0, scoring: 'ratio', weight: 1, sort_order: 4, active_status: 'ACTIVE' },
  { question_id: 'Q5', text_en: 'AM Visits', hint: 'Morning visits', input_type: 'single', label_a: 'Visits', label_b: '', target: 40, target_b: 0, scoring: 'ratio', weight: 1, sort_order: 5, active_status: 'ACTIVE' },
  { question_id: 'Q6', text_en: 'Frequency', hint: 'A class: 25 doctors x 3 visits. B class: 60 doctors x 2 visits', input_type: 'ab', label_a: 'A class visits', label_b: 'B class visits', target: 75, target_b: 120, scoring: 'ratio', weight: 1, sort_order: 6, active_status: 'ACTIVE' },
  { question_id: 'Q7', text_en: 'Pharmacy Visits', hint: 'Pharmacies you visited this month', input_type: 'single', label_a: 'Visits', label_b: '', target: 200, target_b: 0, scoring: 'ratio', weight: 1, sort_order: 7, active_status: 'ACTIVE' },
];

/** Ids the soft-warning checks refer to. */
export const Q = { total: 'Q1', doctors: 'Q2', coverage: 'Q3', pm: 'Q4', am: 'Q5' } as const;
