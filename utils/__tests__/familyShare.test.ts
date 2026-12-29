import { describe, test, expect, beforeEach, vi } from 'vitest';

class MemoryStorage {
  m = new Map<string, string>();
  get length() { return this.m.size; }
  key(i: number) { return [...this.m.keys()][i] ?? null; }
  getItem(k: string) { return this.m.has(k) ? this.m.get(k)! : null; }
  setItem(k: string, v: string) { this.m.set(k, String(v)); }
  removeItem(k: string) { this.m.delete(k); }
  clear() { this.m.clear(); }
}

const load = async () => {
  vi.resetModules();
  return import('../familyShare');
};

const children = (list: { id: string; name: string }[], activeId = list[0]?.id ?? null) =>
  JSON.stringify({ activeId, children: list.map(c => ({ medications: [], previousMedications: [], allergies: [], ...c })) });

describe('Family sharing by file', () => {
  beforeEach(() => { (globalThis as any).localStorage = new MemoryStorage(); });

  test("Shares one child's records, locked, and leaves out other children and phone settings", async () => {
    localStorage.setItem('pedipulse_children', children([{ id: 'ella', name: 'Ella Smith' }, { id: 'sam', name: 'Sam Smith' }]));
    localStorage.setItem('pedipulse_history:ella', '{"allergies":["peanut"]}');
    localStorage.setItem('pedipulse_moments_ella', '[{"id":"first-smile"}]');
    localStorage.setItem('pedipulse_history:sam', '{"allergies":["egg"]}');
    localStorage.setItem('pedipulse_ai_consent', 'true');
    const share = await load();
    const file = await share.createChildShare('long-password', 'ella', 1000);
    expect(file).not.toContain('Ella');
    expect(file).not.toContain('peanut');

    const opened = await share.readChildShare(file, 'long-password');
    expect(opened.child.name).toBe('Ella Smith');
    expect(Object.keys(opened.records).sort()).toEqual(['pedipulse_history:ella', 'pedipulse_moments_ella']);
  });

  test('Adds the child on the other phone without touching its own children', async () => {
    localStorage.setItem('pedipulse_children', children([{ id: 'ella', name: 'Ella' }]));
    localStorage.setItem('pedipulse_history:ella', '{"allergies":["peanut"]}');
    let share = await load();
    const file = await share.createChildShare('long-password', 'ella', 1000);

    localStorage.clear();
    localStorage.setItem('pedipulse_children', children([{ id: 'max', name: 'Max' }]));
    localStorage.setItem('pedipulse_history:max', '{"allergies":[]}');
    share = await load();
    const opened = await share.readChildShare(file, 'long-password');
    expect(share.hasChild('ella')).toBe(false);
    await share.applyChildShare(opened);

    const state = JSON.parse(localStorage.getItem('pedipulse_children')!);
    expect(state.children.map((c: any) => c.id)).toEqual(['max', 'ella']);
    expect(state.activeId).toBe('ella');
    expect(localStorage.getItem('pedipulse_history:ella')).toBe('{"allergies":["peanut"]}');
    expect(localStorage.getItem('pedipulse_history:max')).toBe('{"allergies":[]}');
  });

  test('A newer file updates the same child instead of adding a second copy', async () => {
    localStorage.setItem('pedipulse_children', children([{ id: 'ella', name: 'Ella' }]));
    localStorage.setItem('pedipulse_history:ella', '{"allergies":["peanut","egg"]}');
    let share = await load();
    const file = await share.createChildShare('long-password', 'ella', 1000);

    localStorage.clear();
    localStorage.setItem('pedipulse_children', children([{ id: 'ella', name: 'Ella old' }]));
    localStorage.setItem('pedipulse_history:ella', '{"allergies":["peanut"]}');
    localStorage.setItem('pedipulse_moments_ella', '[]');
    share = await load();
    expect(share.hasChild('ella')).toBe(true);
    await share.applyChildShare(await share.readChildShare(file, 'long-password'));

    const state = JSON.parse(localStorage.getItem('pedipulse_children')!);
    expect(state.children).toHaveLength(1);
    expect(state.children[0].name).toBe('Ella');
    expect(localStorage.getItem('pedipulse_history:ella')).toBe('{"allergies":["peanut","egg"]}');
    expect(localStorage.getItem('pedipulse_moments_ella')).toBeNull();
  });

  test('Gives a clear message for a wrong password, a backup file or a short password', async () => {
    localStorage.setItem('pedipulse_children', children([{ id: 'ella', name: 'Ella' }]));
    const share = await load();
    const file = await share.createChildShare('long-password', 'ella', 1000);
    await expect(share.readChildShare(file, 'wrong-password')).rejects.toThrow("That password doesn't open this file.");
    await expect(share.readChildShare('{"format":"pedipulse-backup","version":1}', 'x')).rejects.toThrow("isn't a Paeds Pouch share file");
    await expect(share.createChildShare('short', 'ella')).rejects.toThrow('at least 8');
  });

  test("Only takes records that belong to the shared child", async () => {
    const share = await load();
    expect(share.belongsToChild('pedipulse_history:ella', 'ella')).toBe(true);
    expect(share.belongsToChild('pedipulse_moments_ella', 'ella')).toBe(true);
    expect(share.belongsToChild('pedipulse_history:sam', 'ella')).toBe(false);
    expect(share.belongsToChild('pedipulse_children', 'ella')).toBe(false);
    expect(share.belongsToChild('other_app:ella', 'ella')).toBe(false);
  });

  test('The file name leaves out the child', async () => {
    const share = await load();
    expect(share.shareFileName(new Date('2026-12-29T00:00:00Z'))).toBe('paeds-pouch-share-2026-12-29.json');
  });
});
