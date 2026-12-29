import React, { useState } from 'react';
import { useMedicalHistory } from '../context/MedicalHistoryContext';
import { useChildProfile } from '../context/ChildProfileContext';
import { useToast } from '../context/ToastContext';
import { AI_ENABLED, PREMIUM_ENABLED } from '../config/features';
import { AiError } from '../services/ai';
import { draftVoiceLog, toLogEntry, VoiceLogDraft, VOICE_LOG_MAX_CHARS } from '../services/voiceLog';
import { PremiumComingSoon } from './PremiumNotice';
import { Icon } from './Icon';

const timeOf = (iso: string) =>
  new Date(iso).toLocaleTimeString('en-AU', { hour: '2-digit', minute: '2-digit', hour12: false });

const describe = (d: VoiceLogDraft) =>
  d.type === 'Medication' ? `${d.medicationName}${d.value ? `, ${d.value}` : ''}` : d.value;

/** Premium: say it in your own words, check the entries, then add them to the log. */
export const VoiceLog: React.FC = () => {
  const { history, addAcuteLog } = useMedicalHistory();
  const { childProfile } = useChildProfile();
  const { showToast } = useToast();
  const [said, setSaid] = useState('');
  const [loading, setLoading] = useState(false);
  const [drafts, setDrafts] = useState<VoiceLogDraft[] | null>(null);

  if (!AI_ENABLED) return null;

  const box = 'bg-white p-5 sm:p-8 rounded-[2rem] border border-ink-100 shadow-xs space-y-4';
  const heading = (
    <h3 className="text-lg font-black text-ink-800 flex items-center gap-2">
      <Icon name="chat" className="w-5 h-5 text-terracotta-700" /> Say it in your own words
    </h3>
  );

  if (!PREMIUM_ENABLED) {
    return (
      <section className={box} aria-label="Say it in your own words">
        {heading}
        <PremiumComingSoon feature="Logging by voice" compact />
      </section>
    );
  }

  const run = async () => {
    if (!said.trim()) return;
    setLoading(true);
    try {
      const found = await draftVoiceLog(said, history, childProfile?.name);
      setDrafts(found);
      if (!found.length) showToast("I couldn't find a drink, nappy, temperature or medicine in that. Please try again or use the form.", 'info');
    } catch (err) {
      showToast(err instanceof AiError ? err.message : "That didn't work. Please use the form instead.", 'error');
    } finally {
      setLoading(false);
    }
  };

  const addAll = () => {
    if (!drafts?.length) return;
    drafts.forEach(d => addAcuteLog(toLogEntry(d)));
    showToast(`${drafts.length} ${drafts.length === 1 ? 'entry' : 'entries'} added to the log.`, 'success');
    setDrafts(null);
    setSaid('');
  };

  return (
    <section className={box} aria-label="Say it in your own words">
      {heading}
      <p className="text-sm font-medium text-ink-600">
        Tap the microphone on your phone keyboard and say what happened, for example "She drank 120 mL of milk at 2 and had a wet nappy".
        You check each entry before it is saved.
      </p>
      <label htmlFor="voice-log-text" className="sr-only">What happened</label>
      <textarea
        id="voice-log-text"
        value={said}
        maxLength={VOICE_LOG_MAX_CHARS}
        onChange={e => { setSaid(e.target.value); setDrafts(null); }}
        rows={3}
        placeholder="What happened?"
        className="w-full p-4 bg-white border-2 border-ink-100 rounded-xl font-bold text-ink-900 outline-hidden focus:border-terracotta-600 text-sm"
      />
      <p className="text-xs font-medium text-ink-500">
        Your child's name and names already in your records are taken out before it is sent. Please leave other names out.
      </p>
      <button
        onClick={run}
        disabled={loading || !said.trim()}
        className="min-h-[44px] w-full rounded-2xl bg-terracotta-700 text-white font-black text-sm disabled:opacity-50"
      >
        {loading ? 'Sorting it out...' : 'Turn into log entries (Premium)'}
      </button>

      {drafts && drafts.length > 0 && (
        <div className="space-y-3" aria-live="polite">
          <p className="text-sm font-black text-ink-800">Check these before adding them</p>
          <ul className="space-y-2">
            {drafts.map((d, i) => (
              <li key={i} className="flex items-start justify-between gap-3 bg-ink-50 border border-ink-100 rounded-xl p-3">
                <div className="text-sm">
                  <p className="font-black text-ink-800">{d.type}: {describe(d)}</p>
                  <p className="font-medium text-ink-500">{timeOf(d.timestamp)}{d.notes ? ` · ${d.notes}` : ''}</p>
                </div>
                <button
                  onClick={() => setDrafts(drafts.filter((_, j) => j !== i))}
                  aria-label={`Remove ${d.type} entry`}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-ink-500 hover:bg-white"
                >
                  <Icon name="close" className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>
          <button onClick={addAll} className="min-h-[44px] w-full rounded-2xl bg-sky-800 text-white font-black text-sm">
            Add {drafts.length} {drafts.length === 1 ? 'entry' : 'entries'} to the log
          </button>
        </div>
      )}
    </section>
  );
};
