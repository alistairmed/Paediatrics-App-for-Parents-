import { describe, test, expect } from 'vitest';
import { RED_BOOK_CHECKS, syncHealthChecks, checkDueDate, planCheckReminders } from '../healthChecks';
import { MAX_REMINDERS } from '../vaccineReminders';

describe('Red book health checks', () => {
  test('Follow the Queensland red book schedule', () => {
    expect(RED_BOOK_CHECKS.map(c => c.label)).toEqual([
      'Newborn', '0 to 4 weeks', '6 to 8 weeks', '4 months', '6 months', '12 months', '18 months', '2½ to 3½ years', '4 to 5 years',
    ]);
    // The red book asks for the PEDS-R questions at 6, 12 and 18 months, 2½ to 3½ years and 4 to 5 years.
    expect(RED_BOOK_CHECKS.filter(c => c.peds).map(c => c.id)).toEqual(['qld-6m', 'qld-12m', 'qld-18m', 'qld-2-3y', 'qld-4-5y']);
  });

  test('Due dates count from the date of birth', () => {
    const at = (id: string) => checkDueDate('2026-03-15', RED_BOOK_CHECKS.find(c => c.id === id)!)!.toISOString().slice(0, 10);
    expect(at('qld-0-4w')).toBe('2026-03-22');
    expect(at('qld-6-8w')).toBe('2026-04-26');
    expect(at('qld-4m')).toBe('2026-07-15');
    expect(at('qld-2-3y')).toBe('2028-09-15');
  });

  test('Saved checks keep their notes and ticks, and missing ones are added in order', () => {
    const synced = syncHealthChecks([{ id: 'qld-4m', ageMilestone: 'old', completed: true, notes: 'Went well' }]);
    expect(synced).toHaveLength(RED_BOOK_CHECKS.length);
    expect(synced[3]).toEqual({ id: 'qld-4m', ageMilestone: '4 months', completed: true, notes: 'Went well' });
    expect(synced[0].completed).toBe(false);
  });
});

describe('Health check reminders (local notifications)', () => {
  const now = new Date('2026-04-01T12:00:00');

  test('Schedules the next checks not done, at 9am local time on the due date', () => {
    const plan = planCheckReminders('child-1', '2026-03-15', [], now);
    expect(plan).toHaveLength(MAX_REMINDERS);
    expect(plan[0].at).toEqual(new Date(2026, 3, 26, 9, 0, 0)); // 6 to 8 weeks: 26 Apr 2026
    expect(plan.map(r => r.body.match(/The (.*) health check/)![1])).toEqual(['6 to 8 weeks', '4 months', '6 months']);
  });

  test('Skips checks marked done and the newborn check', () => {
    const plan = planCheckReminders('child-1', '2026-03-15', [{ id: 'qld-6-8w', ageMilestone: '', completed: true, notes: '' }], new Date('2026-03-01T12:00:00'));
    expect(plan.map(r => r.body.match(/The (.*) health check/)![1])).toEqual(['0 to 4 weeks', '4 months', '6 months']);
  });

  test('Mentions the PEDS-R questions only for checks that use them', () => {
    const [sixWeeks, , sixMonths] = planCheckReminders('child-1', '2026-03-15', [], now);
    expect(sixWeeks.body).not.toMatch(/PEDS-R/);
    expect(sixMonths.body).toMatch(/PEDS-R/);
  });

  test('Never names the child, and ids differ from the vaccine reminders', () => {
    for (const r of planCheckReminders('child-1', '2026-03-15', [], now)) {
      expect(`${r.title} ${r.body}`).not.toMatch(/child-1|Mia/);
    }
    const ids = planCheckReminders('child-1', '2026-03-15', [], now).map(r => r.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  test('Plain wording with no advice about what a check finds', () => {
    for (const r of planCheckReminders('child-1', '2026-03-15', [], now)) {
      expect(r.body).not.toMatch(/concern|worry|delay|normal|abnormal|should be/i);
    }
  });
});
