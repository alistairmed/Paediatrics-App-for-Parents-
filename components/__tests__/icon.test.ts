import { describe, test, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { ICON_NAMES } from '../Icon';

const EMOJI = /\p{Extended_Pictographic}|\p{Regional_Indicator}/u;
const read = (file: string) => readFileSync(new URL(file, import.meta.url), 'utf8');
const componentFiles = readdirSync(new URL('..', import.meta.url)).filter(f => f.endsWith('.tsx'));

describe('Icon', () => {
  test('has the icons the menus use', () => {
    const used = [...read('../Layout.tsx').matchAll(/icon: '([a-zA-Z]+)'/g)].map(m => m[1]);
    expect(used.length).toBeGreaterThan(20);
    for (const name of used) expect(ICON_NAMES).toContain(name);
  });

  test('every icon named in a screen\'s list of items is a drawn icon', () => {
    let count = 0;
    for (const file of componentFiles) {
      const src = read(`../${file}`);
      const names = [
        ...[...src.matchAll(/icon: '([^']+)'/g)].map(m => m[1]),
        ...[...src.matchAll(/return '([a-zA-Z]+)';/g)].filter(m => /getDomainIcon/.test(src)).map(m => m[1]),
      ];
      for (const name of names) { expect(ICON_NAMES, `${file}: ${name}`).toContain(name); count++; }
    }
    expect(count).toBeGreaterThan(60);
  });

  test('no screen, menu or toast holds an emoji', () => {
    const files = [...componentFiles.map(f => `../${f}`), '../../context/ToastContext.tsx', '../../App.tsx'];
    for (const file of files) expect(read(file), file).not.toMatch(EMOJI);
  });
});
