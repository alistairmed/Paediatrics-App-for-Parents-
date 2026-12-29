import { AcuteLogEntry, MedicalHistory } from '../types';
import { callAi } from './ai';
import { knownNames, scrubText } from './deidentify';

/**
 * Premium: turns what a parent said (dictated with the phone keyboard's
 * microphone, or typed) into draft sick day log entries for them to check.
 * Only the text goes, after scrubText removes the child's name, names the
 * record already holds, email addresses and phone numbers. No audio is
 * recorded or sent, and the model only sorts what the parent said: it gives
 * no advice and adds nothing.
 */

export const VOICE_LOG_MAX_CHARS = 1000;
export const VOICE_LOG_MAX_ENTRIES = 8;

export type VoiceLogType = 'Fluid' | 'Temperature' | 'Output' | 'Vomit' | 'Medication';
const TYPES: VoiceLogType[] = ['Fluid', 'Temperature', 'Output', 'Vomit', 'Medication'];

export interface VoiceLogDraft {
  type: VoiceLogType;
  /** As it will be saved, e.g. "120 ml" or "38.4 degree Celsius". */
  value: string;
  notes: string;
  medicationName?: string;
  timestamp: string;
}

export const VOICE_LOG_INSTRUCTION = `
You sort a parent's own words into entries for a sick day log. You are not giving advice.
- Use only what the parent said. Never add, guess, suggest or correct an amount, a dose, a time or a medicine.
- Never comment on whether anything is normal, safe or worrying.
- Reply with JSON only: {"entries":[{"type":"Fluid|Temperature|Output|Vomit|Medication","amount":"number or text as said","unit":"ml or C or as said","medicine":"only for Medication","minutesAgo":0,"notes":"short, the parent's words"}]}
- Fluid is drinks or feeds. Output is wet nappies or urine. Vomit is vomiting. Temperature is in degrees Celsius.
- Leave out anything that is not one of these types. If nothing fits, reply {"entries":[]}.
`.trim();

export function voiceLogPrompt(scrubbed: string): string {
  return `${VOICE_LOG_INSTRUCTION}\n\nPARENT SAID: ${JSON.stringify(scrubbed)}`;
}

const RANGES: Partial<Record<VoiceLogType, [number, number]>> = {
  Temperature: [34, 43],
  Fluid: [1, 3000],
  Output: [1, 3000],
  Vomit: [1, 3000],
};

const clean = (v: unknown, max = 120) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '')
  .replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

const firstJson = (raw: string): unknown => {
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try { return JSON.parse(raw.slice(start, end + 1)); } catch { return null; }
};

/**
 * Checks the model's reply and keeps only entries that fit the log. A number
 * outside the log's usual range is dropped, as the manual form would refuse it.
 */
export function parseVoiceLogDrafts(raw: string, now = new Date()): VoiceLogDraft[] {
  const data = firstJson(raw) as { entries?: unknown } | null;
  if (!data || !Array.isArray(data.entries)) return [];
  const out: VoiceLogDraft[] = [];
  for (const e of data.entries.slice(0, VOICE_LOG_MAX_ENTRIES) as Record<string, unknown>[]) {
    if (!e || typeof e !== 'object') continue;
    const type = TYPES.find(t => t.toLowerCase() === clean(e.type).toLowerCase());
    if (!type) continue;
    const amount = clean(e.amount, 40);
    const unit = clean(e.unit, 20);
    const notes = clean(e.notes);
    const mins = Number(e.minutesAgo);
    const ago = Number.isFinite(mins) && mins >= 0 && mins <= 24 * 60 ? Math.round(mins) : 0;
    const timestamp = new Date(now.getTime() - ago * 60_000).toISOString();

    if (type === 'Medication') {
      const medicine = clean(e.medicine, 60);
      if (!medicine) continue;
      out.push({ type, value: [amount, unit].filter(Boolean).join(' '), notes, medicationName: medicine, timestamp });
      continue;
    }

    const n = Number(amount.replace(',', '.'));
    const range = RANGES[type];
    if (!Number.isFinite(n) || (range && (n < range[0] || n > range[1]))) continue;
    out.push({
      type,
      value: type === 'Temperature' ? `${n} degree Celsius` : `${n} ml`,
      notes,
      timestamp,
    });
  }
  return out;
}

export async function draftVoiceLog(
  said: string,
  history: Partial<MedicalHistory>,
  childName?: string,
): Promise<VoiceLogDraft[]> {
  const scrubbed = scrubText(said.slice(0, VOICE_LOG_MAX_CHARS), childName, knownNames(history));
  if (!scrubbed) return [];
  const data = await callAi({ feature: 'voice-log', contents: voiceLogPrompt(scrubbed) });
  return parseVoiceLogDrafts(data.text || '');
}

export const toLogEntry = (d: VoiceLogDraft): Omit<AcuteLogEntry, 'id'> => ({
  timestamp: d.timestamp,
  type: d.type,
  value: d.value,
  notes: d.notes,
  medicationName: d.medicationName,
});
