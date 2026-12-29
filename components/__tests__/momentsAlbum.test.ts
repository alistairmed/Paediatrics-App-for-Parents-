import { describe, test, expect } from 'vitest';
import { MOMENT_ICONS } from '../MomentsAlbum';
import { MOMENT_CATALOGUE } from '../../utils/moments';
import { ICON_NAMES } from '../Icon';

describe('Moments album stickers', () => {
  test('Every moment card has its own brand icon', () => {
    for (const m of MOMENT_CATALOGUE) {
      expect(MOMENT_ICONS[m.id], m.id).toBeDefined();
      expect(ICON_NAMES).toContain(MOMENT_ICONS[m.id]);
    }
  });

  test('No icon is left over for a card that no longer exists', () => {
    const ids = new Set(MOMENT_CATALOGUE.map(m => m.id));
    for (const id of Object.keys(MOMENT_ICONS)) expect(ids.has(id), id).toBe(true);
  });
});
