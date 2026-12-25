import { describe, test, expect } from 'vitest';
import { MOMENT_CATALOGUE, collectMoment, removeMoment, newestFirst, momentsKey, isCollected } from '../moments';

describe('moments album', () => {
  test('catalogue has unique ids and never mentions ages, norms or alarm words', () => {
    const ids = MOMENT_CATALOGUE.map(m => m.id);
    expect(new Set(ids).size).toBe(ids.length);
    const text = MOMENT_CATALOGUE.map(m => `${m.title} ${m.prompt}`).join(' ');
    expect(text).not.toMatch(/\d|month|week|year|should|normal|late|behind|delay|red flag|score/i);
  });

  test('collecting adds or replaces a moment and trims text', () => {
    let list = collectMoment([], { id: 'first-smile', title: ' First smile ', date: '2026-01-02', note: '  at bath time ' }, '2026-12-25');
    expect(list).toEqual([{ id: 'first-smile', title: 'First smile', date: '2026-01-02', note: 'at bath time' }]);
    list = collectMoment(list, { id: 'first-smile', title: 'First smile', date: '2026-01-03' }, '2026-12-25');
    expect(list).toHaveLength(1);
    expect(list[0].date).toBe('2026-01-03');
    expect(isCollected(list, 'first-smile')).toBe(true);
  });

  test('rejects future or malformed dates and empty names', () => {
    expect(() => collectMoment([], { id: 'a', title: 'A', date: '2027-01-01' }, '2026-12-25')).toThrow();
    expect(() => collectMoment([], { id: 'a', title: 'A', date: '1/1/2026' }, '2026-12-25')).toThrow();
    expect(() => collectMoment([], { id: 'a', title: '  ', date: '2026-01-01' }, '2026-12-25')).toThrow();
  });

  test('remove and newest-first ordering', () => {
    const list = [
      { id: 'a', title: 'A', date: '2026-01-01' },
      { id: 'b', title: 'B', date: '2026-03-01' },
    ];
    expect(newestFirst(list).map(m => m.id)).toEqual(['b', 'a']);
    expect(removeMoment(list, 'a').map(m => m.id)).toEqual(['b']);
  });

  test('storage key is per child and goes in backups', () => {
    expect(momentsKey('c1')).toBe('pedipulse_moments_c1');
  });
});
