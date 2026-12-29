/**
 * "Moments" keepsake album (prototype). A parent collects the moments they
 * want to remember, like a sticker album. It is deliberately NOT a
 * development check: no expected ages, no scores, no "behind" or "late",
 * and no total to compare against. See docs/HANDOVER.md decisions.
 */

export interface MomentDef {
  id: string;
  title: string;
  /** Short, warm prompt shown on the card. Never an age or a norm. */
  prompt: string;
  /** Sticker colour family from the brand palette. */
  tone: 'terracotta' | 'sky' | 'amber' | 'navy';
}

export interface CollectedMoment {
  id: string;
  /** Catalogue id, or a custom id starting with "custom-". */
  title: string;
  date: string; // YYYY-MM-DD
  note?: string;
  custom?: boolean;
}

export const MOMENT_CATALOGUE: readonly MomentDef[] = [
  { id: 'first-smile', title: 'First smile', prompt: 'The first smile back at you', tone: 'amber' },
  { id: 'first-laugh', title: 'First big laugh', prompt: 'What set off the giggles?', tone: 'amber' },
  { id: 'rolled-over', title: 'Rolled over', prompt: 'Over they went', tone: 'sky' },
  { id: 'sat-up', title: 'Sat up', prompt: 'Sitting up and looking around', tone: 'sky' },
  { id: 'first-tooth', title: 'First tooth', prompt: 'A tiny new tooth', tone: 'terracotta' },
  { id: 'first-food', title: 'First taste of food', prompt: 'What was it, and the face they made', tone: 'terracotta' },
  { id: 'crawling', title: 'On the move', prompt: 'Crawling, shuffling or rolling about', tone: 'sky' },
  { id: 'stood-up', title: 'Pulled up to stand', prompt: 'Up on their feet, holding on', tone: 'sky' },
  { id: 'first-steps', title: 'First steps', prompt: 'Who was there to see it?', tone: 'navy' },
  { id: 'waved', title: 'Waved bye-bye', prompt: 'A first wave', tone: 'amber' },
  { id: 'clapped', title: 'Clapped hands', prompt: 'Clap, clap, clap', tone: 'amber' },
  { id: 'first-word', title: 'First word', prompt: 'What was the word?', tone: 'navy' },
  { id: 'fed-self', title: 'Fed themselves', prompt: 'Messy and proud', tone: 'terracotta' },
  { id: 'first-haircut', title: 'First haircut', prompt: 'Keep a note of where and who', tone: 'navy' },
  { id: 'first-friend', title: 'A first friend', prompt: 'Who do they love to play with?', tone: 'sky' },
  { id: 'first-day', title: 'First day at childcare or kindy', prompt: 'How did the day go?', tone: 'navy' },
] as const;

export const isCollected = (list: CollectedMoment[], id: string) => list.some(m => m.id === id);

/** Adds or updates a moment. Dates in the future are rejected. */
export function collectMoment(list: CollectedMoment[], moment: CollectedMoment, today = todayIso()): CollectedMoment[] {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(moment.date) || moment.date > today) throw new Error('Pick a date that is today or earlier.');
  const title = moment.title.trim().slice(0, 60);
  if (!title) throw new Error('Give the moment a name.');
  const note = moment.note?.trim().slice(0, 280) || undefined;
  const next = { ...moment, title, note };
  return [...list.filter(m => m.id !== moment.id), next];
}

export const removeMoment = (list: CollectedMoment[], id: string) => list.filter(m => m.id !== id);

/** Newest first, for the "Recently collected" strip. */
export const newestFirst = (list: CollectedMoment[]) =>
  [...list].sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));

export const customId = (now = Date.now()) => `custom-${now.toString(36)}`;

export function todayIso(d = new Date()) {
  const local = new Date(d.getTime() - d.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

/** Australian date, e.g. 3 Mar 2026. */
export const formatMomentDate = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' });

/** Storage key per child; the pedipulse_ prefix puts it in encrypted backups. */
export const momentsKey = (childId: string) => `pedipulse_moments_${childId}`;
