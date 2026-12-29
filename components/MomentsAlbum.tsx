import React, { useMemo, useState } from 'react';
import { useChildProfile } from '../context/ChildProfileContext';
import { useToast } from '../context/ToastContext';
import { useLocalStorage } from '../hooks/useLocalStorage';
import { Icon, IconName } from './Icon';
import {
  CollectedMoment, MOMENT_CATALOGUE, MomentDef, collectMoment, customId, formatMomentDate,
  momentsKey, newestFirst, removeMoment, todayIso,
} from '../utils/moments';

const TONES: Record<MomentDef['tone'], { on: string; ring: string; text: string }> = {
  terracotta: { on: 'bg-terracotta-50 border-terracotta-300', ring: 'bg-terracotta-600', text: 'text-terracotta-800' },
  sky: { on: 'bg-sky-50 border-sky-300', ring: 'bg-sky-600', text: 'text-sky-900' },
  amber: { on: 'bg-amber-50 border-amber-300', ring: 'bg-amber-600', text: 'text-amber-900' },
  navy: { on: 'bg-ink-50 border-ink-300', ring: 'bg-ink-800', text: 'text-ink-900' },
};

/** Sticker art for each card. Custom moments get the pencil. */
export const MOMENT_ICONS: Record<string, IconName> = {
  'first-smile': 'sun', 'first-laugh': 'sparkle', 'rolled-over': 'wind', 'sat-up': 'child',
  'first-tooth': 'star', 'first-food': 'leaf', 'crawling': 'footprints', 'stood-up': 'sprout',
  'first-steps': 'rocket', 'waved': 'wave', 'clapped': 'heart', 'first-word': 'chat',
  'fed-self': 'bowl', 'first-haircut': 'scissors', 'first-friend': 'family', 'first-day': 'flag',
};
const iconFor = (id: string): IconName => MOMENT_ICONS[id] ?? 'pencil';

const EMPTY: CollectedMoment[] = [];
const field = 'w-full min-h-[44px] px-4 py-3 bg-white border-2 border-ink-200 focus:border-terracotta-500 rounded-2xl font-bold text-base text-ink-800';

/**
 * Prototype: a keepsake sticker album. Parents "collect" moments they want to
 * remember. No ages, no scores, no comparison: it is a memory book, not a
 * development check. Hidden unless VITE_ENABLE_MOMENTS=true.
 */
export const MomentsAlbum: React.FC = () => {
  const { childProfile, activeChildId } = useChildProfile();
  const { showToast } = useToast();
  const [moments, setMoments] = useLocalStorage<CollectedMoment[]>(momentsKey(activeChildId), EMPTY);
  const [editing, setEditing] = useState<{ id: string; title: string; date: string; note: string; custom: boolean } | null>(null);
  const [justCollected, setJustCollected] = useState<string | null>(null);

  const byId = useMemo(() => new Map(moments.map(m => [m.id, m])), [moments]);
  const customs = useMemo(() => newestFirst(moments.filter(m => m.custom)), [moments]);
  const name = childProfile?.name.split(' ')[0] || 'your child';
  const recent = useMemo(() => newestFirst(moments).slice(0, 3), [moments]);
  const all = useMemo(() => newestFirst(moments).reverse(), [moments]);

  const open = (id: string, title: string, custom = false) => {
    const existing = byId.get(id);
    setEditing({ id, title: existing?.title ?? title, date: existing?.date ?? todayIso(), note: existing?.note ?? '', custom });
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    try {
      const isNew = !byId.has(editing.id);
      setMoments(prev => collectMoment(prev, { id: editing.id, title: editing.title, date: editing.date, note: editing.note, custom: editing.custom || undefined }));
      if (isNew) { setJustCollected(editing.id); showToast(`${editing.title.trim()} added to ${name}'s album.`); }
      setEditing(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not save that moment.', 'error');
    }
  };

  const remove = () => {
    if (!editing) return;
    setMoments(prev => removeMoment(prev, editing.id));
    setEditing(null);
    showToast('Moment removed.', 'info');
  };

  // A plain render function (not a component), so cards keep their DOM between renders.
  const card = ({ id, title, prompt, tone, custom }: { id: string; title: string; prompt?: string; tone: MomentDef['tone']; custom?: boolean }) => {
    const got = byId.get(id);
    const t = TONES[tone];
    return (
      <li key={id}>
        <button
          type="button"
          onClick={() => open(id, title, custom)}
          aria-label={got ? `${got.title}, collected ${formatMomentDate(got.date)}. Edit` : `${title}. Add this moment`}
          className={`w-full h-full min-h-[150px] p-4 rounded-3xl border-2 text-left flex flex-col justify-between gap-3 transition-transform active:scale-95 ${
            got ? `${t.on} shadow-md` : 'bg-white border-dashed border-ink-200'
          } ${justCollected === id ? 'animate-in zoom-in-75 duration-500' : ''}`}
        >
          <span className={`w-12 h-12 rounded-full flex items-center justify-center ${got ? t.ring : 'bg-ink-100'}`}>
            <span className={`w-9 h-9 rounded-full bg-white flex items-center justify-center ${got ? t.text : 'text-ink-400'}`}><Icon name={iconFor(id)} className="w-6 h-6" /></span>
          </span>
          <span>
            <span className={`block font-black leading-tight ${got ? t.text : 'text-ink-700'}`}>{got?.title ?? title}</span>
            <span className="block text-sm font-bold text-ink-600 mt-1">{got ? formatMomentDate(got.date) : prompt}</span>
          </span>
        </button>
      </li>
    );
  };

  return (
    <div className="space-y-8 max-w-4xl">
      <header className="space-y-3">
        <p className="text-xs font-black text-terracotta-700 uppercase tracking-widest">Prototype</p>
        <h2 className="font-display text-4xl font-black text-ink-800 tracking-tight">{childProfile ? `${name}'s moments` : 'Moments'}</h2>
        <p className="text-base font-bold text-ink-700 max-w-2xl">
          A keepsake album. Tap a card to save the day it happened and a note. There is no right order or time:
          every child does things their own way.
        </p>
        <p className="text-sm font-bold text-ink-600 max-w-2xl">
          This is a memory book, not a development check. If you have a worry about how {name} is developing, talk to your GP or child health nurse.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-sm font-black text-ink-700" aria-live="polite">{moments.length === 1 ? '1 moment collected' : `${moments.length} moments collected`}</p>
          {moments.length > 0 && (
            <button type="button" onClick={() => window.print()} className="print:hidden min-h-[44px] px-5 rounded-2xl bg-white border-2 border-ink-200 font-black text-sm text-ink-800 inline-flex items-center gap-2">
              <Icon name="printer" className="w-5 h-5" /> Print album
            </button>
          )}
        </div>
      </header>

      {recent.length > 0 && (
        <section aria-labelledby="recent-moments" className="space-y-3 print:hidden">
          <h3 id="recent-moments" className="text-sm font-black text-ink-700 uppercase tracking-widest">Recently added</h3>
          <ul className="flex flex-wrap gap-2">
            {recent.map(m => (
              <li key={m.id} className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-full bg-white border-2 border-ink-100 text-sm font-bold text-ink-800">
                <Icon name={iconFor(m.id)} className="w-5 h-5 text-terracotta-700" /> {m.title}, {formatMomentDate(m.date)}
              </li>
            ))}
          </ul>
        </section>
      )}

      <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4 print:hidden" aria-label="Moments">
        {MOMENT_CATALOGUE.map(m => card(m))}
        {customs.map(m => card({ id: m.id, title: m.title, tone: 'amber', custom: true }))}
        <li>
          <button
            type="button"
            onClick={() => open(customId(), '', true)}
            className="w-full h-full min-h-[150px] p-4 rounded-3xl border-2 border-dashed border-terracotta-300 text-left flex flex-col justify-end bg-white"
          >
            <span className="block font-black text-terracotta-800">Add your own moment</span>
            <span className="block text-sm font-bold text-ink-600 mt-1">Anything you want to remember</span>
          </button>
        </li>
      </ul>

      {/* What prints: the collected moments in date order, with notes. */}
      <ol className="hidden print:block space-y-4" aria-label="Album to print">
        {all.map(m => (
          <li key={m.id} className="break-inside-avoid border-b border-ink-200 pb-3">
            <p className="font-black text-ink-900">{m.title}</p>
            <p className="text-sm font-bold text-ink-700">{formatMomentDate(m.date)}</p>
            {m.note && <p className="text-sm text-ink-800 mt-1">{m.note}</p>}
          </li>
        ))}
      </ol>

      {editing && (
        <div role="dialog" aria-modal="true" aria-labelledby="moment-title" className="fixed inset-0 z-80 bg-ink-900/50 flex items-end sm:items-center justify-center p-4">
          <form onSubmit={save} className="w-full max-w-md bg-cream rounded-4xl p-6 space-y-5 shadow-2xl">
            <h3 id="moment-title" className="text-2xl font-black text-ink-800">{byId.has(editing.id) ? 'Edit moment' : 'Add a moment'}</h3>
            {editing.custom && (
              <div className="space-y-2">
                <label htmlFor="moment-name" className="text-sm font-black text-ink-700">What happened?</label>
                <input id="moment-name" className={field} maxLength={60} value={editing.title} onChange={e => setEditing({ ...editing, title: e.target.value })} placeholder="First trip to the beach" />
              </div>
            )}
            {!editing.custom && <p className="text-lg font-black text-ink-800">{editing.title}</p>}
            <div className="space-y-2">
              <label htmlFor="moment-date" className="text-sm font-black text-ink-700">When</label>
              <input id="moment-date" type="date" className={field} max={todayIso()} value={editing.date} onChange={e => setEditing({ ...editing, date: e.target.value })} />
            </div>
            <div className="space-y-2">
              <label htmlFor="moment-note" className="text-sm font-black text-ink-700">Note (optional)</label>
              <textarea id="moment-note" className={`${field} min-h-[96px]`} maxLength={280} value={editing.note} onChange={e => setEditing({ ...editing, note: e.target.value })} placeholder="Where you were, who was there" />
            </div>
            <div className="flex flex-wrap gap-3 justify-end">
              {byId.has(editing.id) && (
                <button type="button" onClick={remove} className="min-h-[44px] px-5 rounded-2xl font-black text-terracotta-800 underline mr-auto">Remove</button>
              )}
              <button type="button" onClick={() => setEditing(null)} className="min-h-[44px] px-5 rounded-2xl font-black text-ink-700 bg-ink-100">Cancel</button>
              <button type="submit" className="min-h-[44px] px-6 rounded-2xl font-black text-white bg-brand-dark">Save</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
