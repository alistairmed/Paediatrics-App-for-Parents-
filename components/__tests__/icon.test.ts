import { describe, test, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { ICON_NAMES } from '../Icon';

describe('Icon', () => {
  test('has the icons the menus use', () => {
    const layout = readFileSync(new URL('../Layout.tsx', import.meta.url), 'utf8');
    const used = [...layout.matchAll(/icon: '([a-zA-Z]+)'/g)].map(m => m[1]);
    expect(used.length).toBeGreaterThan(20);
    for (const name of used) expect(ICON_NAMES).toContain(name);
  });

  test('menus, home screen and toasts hold no emoji', () => {
    for (const file of ['../Layout.tsx', '../Dashboard.tsx', '../ChildSwitcher.tsx', '../../context/ToastContext.tsx', '../../App.tsx']) {
      const src = readFileSync(new URL(file, import.meta.url), 'utf8');
      expect(src, file).not.toMatch(/\p{Extended_Pictographic}/u);
    }
  });
});
