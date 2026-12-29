import { describe, test, expect, vi, beforeEach } from 'vitest';

const callAi = vi.fn();
vi.mock('../ai', () => ({ callAi: (...args: unknown[]) => callAi(...args) }));

import { draftVoiceLog, parseVoiceLogDrafts, toLogEntry, voiceLogPrompt } from '../voiceLog';
import { AI_FEATURES } from '../../config/aiFeatures';

const now = new Date('2026-12-29T02:00:00Z');

describe('Voice log drafts', () => {
  beforeEach(() => callAi.mockReset());

  test('is a premium feature', () => {
    expect(AI_FEATURES['voice-log'].tier).toBe('premium');
  });

  test('keeps valid entries and formats them like the manual form', () => {
    const raw = 'Here you go: {"entries":[' +
      '{"type":"Fluid","amount":"120","unit":"ml","minutesAgo":30,"notes":"milk"},' +
      '{"type":"temperature","amount":"38,4","unit":"C"},' +
      '{"type":"Medication","amount":"7.5","unit":"mL","medicine":"Paracetamol"}]}';
    const drafts = parseVoiceLogDrafts(raw, now);
    expect(drafts.map(d => d.value)).toEqual(['120 ml', '38.4 degree Celsius', '7.5 mL']);
    expect(drafts[0].timestamp).toBe('2026-12-29T01:30:00.000Z');
    expect(drafts[2].medicationName).toBe('Paracetamol');
    expect(toLogEntry(drafts[1]).type).toBe('Temperature');
  });

  test('drops unknown types, out-of-range numbers and medicines with no name', () => {
    const raw = JSON.stringify({ entries: [
      { type: 'Triage', amount: '1' },
      { type: 'Temperature', amount: '101', unit: 'F' },
      { type: 'Fluid', amount: 'lots' },
      { type: 'Medication', amount: '5', unit: 'mL' },
      { type: 'Output', amount: '40', minutesAgo: 99999 },
    ] });
    const drafts = parseVoiceLogDrafts(raw, now);
    expect(drafts).toHaveLength(1);
    expect(drafts[0]).toMatchObject({ type: 'Output', value: '40 ml', timestamp: now.toISOString() });
  });

  test('returns nothing for a reply that is not JSON', () => {
    expect(parseVoiceLogDrafts('Sorry, I cannot help with that.')).toEqual([]);
  });

  test('strips markup from notes', () => {
    const [d] = parseVoiceLogDrafts('{"entries":[{"type":"Fluid","amount":"50","notes":"<b>water</b>"}]}', now);
    expect(d.notes).toBe('b water /b');
  });

  test('removes known names before sending and never sends a recording', async () => {
    callAi.mockResolvedValue({ text: '{"entries":[]}' });
    const history: any = { specialists: [{ name: 'Dr Jane Doe' }] };
    await draftVoiceLog('Mia drank 100 ml, Dr Doe said call 0412 345 678', history, 'Mia Smith');
    const payload = callAi.mock.calls[0][0];
    expect(payload.feature).toBe('voice-log');
    expect(payload.contents).not.toMatch(/Mia|Doe|0412/);
    expect(payload.contents).toContain('the child drank 100 ml');
    expect(Object.keys(payload)).toEqual(['feature', 'contents']);
  });

  test('sends nothing for empty text', async () => {
    expect(await draftVoiceLog('   ', {}, 'Mia')).toEqual([]);
    expect(callAi).not.toHaveBeenCalled();
  });

  test('the instruction forbids advice and adding amounts', () => {
    const p = voiceLogPrompt('x');
    expect(p).toMatch(/not giving advice/);
    expect(p).toMatch(/Never add, guess, suggest or correct an amount, a dose/);
  });
});
