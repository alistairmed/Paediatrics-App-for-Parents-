import { HealthCheck } from '../types';
import { PlannedReminder, reminderId, MAX_REMINDERS, REMINDER_HOUR } from './vaccineReminders';
import { toCalendarDate, addMonths } from './vaccineSchedule';

/**
 * Child health checks as listed in the Queensland red book (Children's Health
 * Queensland, Personal health record, 2026 edition). Ages are approximate, as in
 * the book. `peds` marks the checks where the book asks parents to fill in the
 * PEDS-R questions first. This is a schedule only: the app gives no advice on
 * what a check finds.
 */
export interface RedBookCheck {
  id: string;
  label: string;
  /** When the check is due, from birth. */
  due: { months?: number; days?: number };
  /** The newborn check happens in hospital, so it gets no reminder. */
  remind: boolean;
  peds: boolean;
}

export const RED_BOOK_CHECKS: RedBookCheck[] = [
  { id: 'qld-newborn', label: 'Newborn', due: { days: 0 }, remind: false, peds: false },
  { id: 'qld-0-4w', label: '0 to 4 weeks', due: { days: 7 }, remind: true, peds: false },
  { id: 'qld-6-8w', label: '6 to 8 weeks', due: { days: 42 }, remind: true, peds: false },
  { id: 'qld-4m', label: '4 months', due: { months: 4 }, remind: true, peds: false },
  { id: 'qld-6m', label: '6 months', due: { months: 6 }, remind: true, peds: true },
  { id: 'qld-12m', label: '12 months', due: { months: 12 }, remind: true, peds: true },
  { id: 'qld-18m', label: '18 months', due: { months: 18 }, remind: true, peds: true },
  { id: 'qld-2-3y', label: '2½ to 3½ years', due: { months: 30 }, remind: true, peds: true },
  { id: 'qld-4-5y', label: '4 to 5 years', due: { months: 48 }, remind: true, peds: true },
];

/** The date a check is due for a child born on `dob`, as a UTC calendar date. */
export function checkDueDate(dob: string, check: RedBookCheck): Date | null {
  const birth = toCalendarDate(dob);
  if (!birth) return null;
  const date = addMonths(birth, check.due.months || 0);
  return new Date(date.getTime() + (check.due.days || 0) * 24 * 60 * 60 * 1000);
}

/** The saved checks in red book order, adding any the child doesn't have yet and keeping what was recorded. */
export function syncHealthChecks(saved: HealthCheck[] = []): HealthCheck[] {
  const byId = new Map(saved.map(c => [c.id, c]));
  return RED_BOOK_CHECKS.map(c => {
    const old = byId.get(c.id);
    return old ? { ...old, ageMilestone: c.label } : { id: c.id, ageMilestone: c.label, completed: false, notes: '' };
  });
}

/**
 * Reminders for the next checks not yet marked done, at 9am local time on the
 * date each is due. The text names the check only, never the child, because
 * notifications can show on a locked screen.
 */
export function planCheckReminders(childId: string, dob: string, saved: HealthCheck[] = [], now = new Date()): PlannedReminder[] {
  const done = new Set(saved.filter(c => c.completed).map(c => c.id));
  return RED_BOOK_CHECKS
    .filter(c => c.remind && !done.has(c.id))
    .map(c => ({ c, due: checkDueDate(dob, c) }))
    .filter((x): x is { c: RedBookCheck; due: Date } => x.due !== null)
    .map(({ c, due }) => ({ c, at: new Date(due.getUTCFullYear(), due.getUTCMonth(), due.getUTCDate(), REMINDER_HOUR, 0, 0) }))
    .filter(({ at }) => at > now)
    .sort((a, b) => a.at.getTime() - b.at.getTime())
    .slice(0, MAX_REMINDERS)
    .map(({ c, at }) => ({
      id: reminderId(childId, c.id),
      at,
      title: 'Health check due',
      body: `The ${c.label} health check is due around now. Book with your child health nurse or GP, and take the red book.`
        + (c.peds ? ' Fill in the PEDS-R questions in the red book before you go.' : ''),
    }));
}
