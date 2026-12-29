import { AiText } from './AiText';
import React, { useState, useEffect, useMemo } from 'react';
import { Vaccination } from '../types';
import { getVaccineAdvice, AiError } from '../services/ai';
import { useMedicalHistory } from '../context/MedicalHistoryContext';
import { useChildProfile } from '../context/ChildProfileContext';
import { useToast } from '../context/ToastContext';
import { AI_ENABLED } from '../config/features';
import { AiOffNotice } from './AiOffNotice';
import { planVaccineReminders } from '../clinical/vaccineReminders';
import { remindersSupported, remindersEnabled, enableVaccineReminders, disableVaccineReminders, syncVaccineReminders } from '../services/vaccineNotifications';
import { syncNipRecords, nipStatuses, NIP_STATUS_LABEL, NIP_FOOTNOTE, NIP_EXTRAS_NOTE, formatNipDate, NipStatus } from '../clinical/vaccineSchedule';
import { Icon } from './Icon';

const BADGE: Record<NipStatus, string> = {
  given: 'bg-sky-soft text-ink',
  due: 'bg-amber-100 text-amber-900',
  upcoming: 'bg-ink-100 text-ink-700',
  overdue: 'bg-terracotta-700 text-white',
};

export const VaccineTracker: React.FC = () => {
  const { history, updateHistory, addClinicalEvent } = useMedicalHistory();
  const { childProfile, activeChildId } = useChildProfile();
  const [remindersOn, setRemindersOn] = useState(remindersEnabled);
  const { showToast } = useToast();
  
  const [info, setInfo] = useState<{ name: string; text: string; sources: any[] } | null>(null);
  const [loadingInfo, setLoadingInfo] = useState(false);
  const [infoError, setInfoError] = useState<{ name: string; message: string } | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [syncedIds, setSyncedIds] = useState<Set<string>>(new Set());
  const [showAddCustom, setShowAddCustom] = useState(false);
  const [customVax, setCustomVax] = useState<Partial<Vaccination>>({ name: '', dueDate: new Date() });

  // Keep saved records in line with the NIP schedule (adds new visits, keeps what was recorded).
  useEffect(() => {
    if (!childProfile?.dob) return;
    const synced = syncNipRecords(history.vaccinations || [], childProfile.dob);
    if (JSON.stringify(synced) !== JSON.stringify(history.vaccinations || [])) updateHistory({ vaccinations: synced });
  }, [childProfile?.dob, history.vaccinations]);

  const schedule = history.vaccinations || [];
  const statusById = useMemo(
    () => new Map(childProfile?.dob ? nipStatuses(childProfile.dob, schedule).map(st => [st.visit.id, st]) : []),
    [childProfile?.dob, schedule]
  );

  // Keep this child's phone reminders in line with the schedule and the doses recorded.
  useEffect(() => {
    if (!remindersOn || !childProfile?.dob) return;
    const plan = planVaccineReminders(activeChildId, nipStatuses(childProfile.dob, schedule));
    syncVaccineReminders(activeChildId, plan).catch(() => showToast("Couldn't update vaccine reminders on this phone.", 'error'));
  }, [remindersOn, activeChildId, childProfile?.dob, schedule]);

  const toggleReminders = async () => {
    if (remindersOn) {
      await disableVaccineReminders();
      setRemindersOn(false);
      showToast('Vaccine reminders turned off.');
    } else if (await enableVaccineReminders()) {
      setRemindersOn(true);
      showToast("Vaccine reminders on. They're scheduled on this phone only.");
    } else {
      showToast('Notifications are off for Paeds Pouch. You can allow them in your phone settings.', 'error');
    }
  };

  const toggleStatus = (id: string) => {
    const next = schedule.map(v => 
      v.id === id ? { 
        ...v, 
        status: (v.status === 'completed' ? 'pending' : 'completed') as any,
        receivedDate: v.status === 'completed' ? undefined : new Date()
      } : v
    );
    updateHistory({ vaccinations: next });
    
    const targetVax = next.find(x => x.id === id);
    if (targetVax?.status === 'completed') {
      setEditingId(id);
    }
  };

  const handleSyncToHistory = (vaccine: Vaccination) => {
    addClinicalEvent({
      source: 'Vaccines',
      description: `Immunisation Recorded: ${vaccine.name}. Batch: ${vaccine.lotNumber || 'N/A'}. Provider: ${vaccine.clinic || 'N/A'}.`,
      date: new Date().toLocaleDateString('en-AU'),
      severity: 'Low'
    });
    setSyncedIds(prev => new Set(prev).add(vaccine.id));
    showToast(`${vaccine.name} added to the medical timeline.`);
  };

  const updateDetails = (id: string, field: keyof Vaccination, value: any) => {
    const next = schedule.map(v => 
      v.id === id ? { ...v, [field]: value } : v
    );
    updateHistory({ vaccinations: next });
  };

  const handleAddCustom = () => {
    if (!customVax.name) return;
    const newV: Vaccination = {
      id: crypto.randomUUID(),
      name: customVax.name,
      dueDate: customVax.dueDate || new Date(),
      status: 'pending',
      description: 'Non-routine or additional vaccination (e.g. Influenza, Travel).',
      ageMilestone: 99
    };
    updateHistory({ vaccinations: [...schedule, newV] });
    setCustomVax({ name: '', dueDate: new Date() });
    setShowAddCustom(false);
  };

  const handleFetchInfo = async (name: string) => {
    setLoadingInfo(true);
    setInfoError(null);
    setInfo(null);
    try {
      const advice = await getVaccineAdvice(name);
      setInfo({ name, text: advice.text, sources: advice.sources });
    } catch (e: any) {
      console.error(e);
      if (e instanceof AiError) {
        setInfoError({ name, message: e.message });
      } else {
        setInfoError({ name, message: e?.message || "Failed to load AI advice for this vaccine." });
      }
    } finally {
      setLoadingInfo(false);
    }
  };

  return (
    <div className="space-y-8 pb-20 animate-in fade-in duration-500">
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <h2 className="text-4xl font-black text-ink-800 tracking-tight">Immunisation <span className="text-terracotta-600">Record</span></h2>
          <p className="text-ink-600 font-medium">Australian National Immunisation Program (NIP) schedule, from birth to the Year 10 school program.</p>
          <p className="text-sm font-bold text-ink-700 mt-2">{NIP_FOOTNOTE}</p>
          {remindersSupported() && (
            <label className="mt-4 flex items-start gap-3 max-w-xl cursor-pointer">
              <input type="checkbox" checked={remindersOn} onChange={toggleReminders} className="mt-1 w-6 h-6 accent-[var(--color-brand-dark)]" />
              <span className="text-base font-bold text-ink-800">
                Remind me on this phone when vaccines are due
                <span className="block text-sm font-medium text-ink-600">Reminders are set on this phone and nothing is sent anywhere. They don't show your child's name.</span>
              </span>
            </label>
          )}
        </div>
        <button 
          onClick={() => setShowAddCustom(!showAddCustom)}
          className="bg-white border-2 border-terracotta-100 text-terracotta-600 px-6 py-3 rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-terracotta-50 transition-all shadow-xs"
        >
          {showAddCustom ? 'Cancel' : '+ Record Other Vaccine'}
        </button>
      </header>

      {showAddCustom && (
        <div className="bg-terracotta-50 p-8 rounded-[3rem] border border-terracotta-100 animate-in zoom-in-95 space-y-6">
           <h3 className="text-lg font-black text-terracotta-900">Add Custom / Annual Vaccine</h3>
           <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <input 
                placeholder="Vaccine Name (e.g. Flu, Meningococcal B)" 
                value={customVax.name}
                onChange={e => setCustomVax({...customVax, name: e.target.value})}
                className="p-4 rounded-2xl bg-white border border-terracotta-200 font-black text-ink-900 outline-hidden"
              />
              <input 
                type="date"
                value={customVax.dueDate ? new Date(customVax.dueDate).toISOString().split('T')[0] : ''}
                onChange={e => setCustomVax({...customVax, dueDate: new Date(e.target.value)})}
                className="p-4 rounded-2xl bg-white border border-terracotta-200 font-black text-ink-900 outline-hidden uppercase"
              />
           </div>
           <button onClick={handleAddCustom} className="w-full py-4 bg-terracotta-600 text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl">Add to Record</button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          {schedule.sort((a,b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime()).map((vaccine) => {
            const nip = statusById.get(vaccine.id);
            const status: NipStatus | null = vaccine.status === 'completed' ? 'given' : nip ? nip.status : null;
            const overdue = status === 'overdue';
            const isEditing = editingId === vaccine.id;
            const isSynced = syncedIds.has(vaccine.id);
            
            return (
              <div 
                key={vaccine.id}
                className={`group rounded-[3rem] border-2 transition-all overflow-hidden ${
                  vaccine.status === 'completed' 
                    ? 'bg-sky-50/50 border-sky-100 shadow-xs' 
                    : overdue 
                      ? 'bg-terracotta-50 border-terracotta-200 shadow-lg scale-[1.02]'
                      : 'bg-white border-ink-100 hover:border-terracotta-100 shadow-xs'
                }`}
              >
                <div className="p-8 flex items-start gap-6">
                  {/* Tick Box UI */}
                  <div className="relative shrink-0 mt-1">
                    <input 
                      type="checkbox"
                      aria-label={`${vaccine.name}: mark as received`}
                      checked={vaccine.status === 'completed'}
                      onChange={() => toggleStatus(vaccine.id)}
                      className="w-14 h-14 rounded-3xl border-4 border-ink-100 text-sky-700 focus:ring-sky-500 cursor-pointer appearance-none checked:bg-sky-700 checked:border-sky-600 transition-all shadow-md active:scale-90"
                    />
                    {vaccine.status === 'completed' && (
                      <span className="absolute inset-0 flex items-center justify-center text-white pointer-events-none text-3xl font-black">✓</span>
                    )}
                    {vaccine.status !== 'completed' && overdue && (
                      <span className="absolute -top-2 -right-2 w-6 h-6 bg-terracotta-600 rounded-full animate-pulse border-4 border-white shadow-lg"></span>
                    )}
                  </div>
                  
                  <div className="flex-1 space-y-4">
                    <div>
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
                        <h4 className={`text-2xl font-black tracking-tight leading-none ${vaccine.status === 'completed' ? 'text-sky-900' : 'text-ink-800'}`}>
                          {vaccine.name}
                        </h4>
                        <span className={`text-xs font-black uppercase tracking-widest px-3 py-1 rounded-full ${status ? BADGE[status] : 'bg-ink-100 text-ink-700'}`}>
                          {status ? NIP_STATUS_LABEL[status] : 'Not yet given'}
                        </span>
                      </div>
                      <p className="text-xs font-black text-ink-600 mt-2 uppercase tracking-widest flex items-center gap-2">
                        {vaccine.status === 'completed' 
                          ? <span><Icon name="calendar" className="w-4 h-4 inline-block align-[-0.125em]" /> Administered: {vaccine.receivedDate ? new Date(vaccine.receivedDate).toLocaleDateString('en-AU') : '--'}</span> 
                          : <span><Icon name="calendar" className="w-4 h-4 inline-block align-[-0.125em]" /> {nip?.visit.schoolProgram ? 'From about' : 'Due'}: {nip ? formatNipDate(nip.dueDate) : new Date(vaccine.dueDate).toLocaleDateString('en-AU')}</span>
                        }
                      </p>
                    </div>

                    <div className="p-4 bg-ink-50/50 rounded-2xl border border-ink-100">
                       <p className="text-sm font-bold text-ink-800 leading-relaxed">
                          {vaccine.description}
                       </p>
                       {nip?.visit.note && <p className="text-xs font-medium text-ink-700 mt-2">{nip.visit.note}</p>}
                    </div>

                    <div className="flex flex-wrap gap-4 pt-2">
                      {AI_ENABLED ? (
                          <button 
                          onClick={() => handleFetchInfo(vaccine.name)}
                          className="text-xs text-terracotta-600 font-black uppercase tracking-widest hover:underline flex items-center gap-1"
                        >
                          Learn More (AI)
                        </button>
                      ) : (
                        null
                      )}
                      <button 
                        onClick={() => setEditingId(isEditing ? null : vaccine.id)}
                        className={`min-h-[44px] px-2 text-xs font-black uppercase tracking-widest transition-all ${isEditing ? 'text-terracotta-700' : 'text-ink-600 hover:text-terracotta-600'}`}
                      >
                        {isEditing ? 'Close Details' : 'Add Details'}
                      </button>
                      {vaccine.status === 'completed' && !isSynced && (
                         <button 
                          onClick={() => handleSyncToHistory(vaccine)}
                          className="text-xs text-sky-700 font-black hover:underline uppercase tracking-widest"
                        >
                          Add to Timeline
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {isEditing && (
                  <div className="px-10 pb-10 pt-4 bg-white/60 border-t border-ink-100 animate-in slide-in-from-top-4 space-y-8">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                      <div className="space-y-2">
                        <label htmlFor={`vaccin-date-administered-${vaccine.id}`} className="block text-xs font-black text-ink-600 uppercase tracking-widest ml-3">Date Administered</label>
                        <input id={`vaccin-date-administered-${vaccine.id}`} 
                          type="date" 
                          value={vaccine.receivedDate ? new Date(vaccine.receivedDate).toISOString().split('T')[0] : ''}
                          onChange={(e) => updateDetails(vaccine.id, 'receivedDate', new Date(e.target.value))}
                          className="w-full p-5 rounded-2xl border-2 border-ink-50 bg-white font-black text-ink-900 outline-hidden focus:ring-4 focus:ring-terracotta-50 shadow-inner uppercase text-lg"
                        />
                      </div>
                      <div className="space-y-2">
                        <label htmlFor={`vaccin-clinic-pharmacy-${vaccine.id}`} className="block text-xs font-black text-ink-600 uppercase tracking-widest ml-3">Clinic / Pharmacy</label>
                        <input id={`vaccin-clinic-pharmacy-${vaccine.id}`} 
                          type="text" 
                          placeholder="e.g. Melbourne Children's GP"
                          value={vaccine.clinic || ''}
                          onChange={(e) => updateDetails(vaccine.id, 'clinic', e.target.value)}
                          className="w-full p-5 rounded-2xl border-2 border-ink-50 bg-white font-black text-ink-900 outline-hidden focus:ring-4 focus:ring-terracotta-50 shadow-inner"
                        />
                      </div>
                      <div className="space-y-2">
                        <label htmlFor={`vaccin-manufacturer-brand-${vaccine.id}`} className="block text-xs font-black text-ink-600 uppercase tracking-widest ml-3">Manufacturer / Brand</label>
                        <input id={`vaccin-manufacturer-brand-${vaccine.id}`} 
                          type="text" 
                          placeholder="e.g. GSK (Infanrix Hexa)"
                          value={vaccine.manufacturer || ''}
                          onChange={(e) => updateDetails(vaccine.id, 'manufacturer', e.target.value)}
                          className="w-full p-5 rounded-2xl border-2 border-ink-50 bg-white font-black text-ink-900 outline-hidden focus:ring-4 focus:ring-terracotta-50 shadow-inner"
                        />
                      </div>
                      <div className="space-y-2">
                        <label htmlFor={`vaccin-batch-lot-number-${vaccine.id}`} className="block text-xs font-black text-ink-600 uppercase tracking-widest ml-3">Batch / Lot Number</label>
                        <input id={`vaccin-batch-lot-number-${vaccine.id}`} 
                          type="text" 
                          placeholder="e.g. Lot #99X21"
                          value={vaccine.lotNumber || ''}
                          onChange={(e) => updateDetails(vaccine.id, 'lotNumber', e.target.value)}
                          className="w-full p-5 rounded-2xl border-2 border-ink-50 bg-white font-black text-ink-900 outline-hidden focus:ring-4 focus:ring-terracotta-50 shadow-inner"
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                       <label htmlFor={`vaccin-reactions-or-side-effects-${vaccine.id}`} className="block text-xs font-black text-ink-600 uppercase tracking-widest ml-3">Reactions or Side Effects</label>
                       <textarea id={`vaccin-reactions-or-side-effects-${vaccine.id}`} 
                        placeholder="Fever, localized redness, irritability..."
                        value={vaccine.sideEffects || ''}
                        onChange={(e) => updateDetails(vaccine.id, 'sideEffects', e.target.value)}
                        className="w-full h-32 p-6 rounded-3xl border-2 border-ink-50 bg-white font-black text-ink-900 outline-hidden focus:ring-4 focus:ring-terracotta-50 shadow-inner resize-none text-base"
                       />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
          <p role="note" className="bg-sky-50 border-2 border-sky-200 rounded-3xl p-5 text-sm font-bold text-sky-950">{NIP_EXTRAS_NOTE}</p>
        </div>

        <div className="lg:col-span-1">
          {loadingInfo ? (
            <div className="bg-white p-12 rounded-[4rem] border border-ink-100 shadow-xs sticky top-8 animate-pulse text-center space-y-6">
              <div className="w-20 h-20 bg-terracotta-50 rounded-full flex items-center justify-center mx-auto text-4xl"><Icon name="flask" className="w-10 h-10" /></div>
              <p className="text-ink-600 font-black uppercase tracking-widest text-xs">Loading information…</p>
            </div>
          ) : infoError ? (
            <div className="bg-white p-8 rounded-[3rem] border border-terracotta-200 shadow-xl sticky top-8 space-y-4">
              <div className="bg-terracotta-50 border-2 border-terracotta-200 rounded-2xl p-6 space-y-3">
                <p className="font-black text-terracotta-800 text-sm"><Icon name="alert" className="w-4 h-4 inline-block align-[-0.125em]" /> {infoError.message}</p>
                <div className="flex gap-3">
                  <button 
                    onClick={() => handleFetchInfo(infoError.name)} 
                    className="px-5 py-2 bg-terracotta-600 text-white rounded-xl font-black text-xs uppercase tracking-widest hover:bg-terracotta-700 transition-all"
                  >
                    Try Again
                  </button>
                  <button 
                    onClick={() => {
                      const found = schedule.find(x => x.name === infoError.name);
                      setInfo({
                        name: infoError.name,
                        text: found ? found.description : "Official NIP guidance: Consult your GP or Maternal and Child Health Nurse for routine immunisation advice.",
                        sources: [{ web: { uri: "https://www.health.gov.au/topics/immunisation", title: "Australian Government Department of Health Immunisation" } }]
                      });
                      setInfoError(null);
                    }} 
                    className="px-5 py-2 bg-white border border-terracotta-200 text-terracotta-800 rounded-xl font-black text-xs uppercase tracking-widest"
                  >
                    View Standard Summary
                  </button>
                </div>
              </div>
            </div>
          ) : info ? (
            <div className="bg-white p-12 rounded-[4rem] border border-ink-100 shadow-2xl sticky top-8 animate-in slide-in-from-right-4 max-h-[85vh] overflow-y-auto border-l-20 border-l-terracotta-600 relative overflow-hidden">
              <div className="absolute top-0 right-0 -mr-20 -mt-20 w-80 h-80 bg-terracotta-500 rounded-full opacity-5 blur-[100px]"></div>
              <button aria-label="Close" onClick={() => setInfo(null)} className="absolute top-8 right-8 text-ink-500 font-black text-2xl hover:text-terracotta-700 transition-colors">×</button>
              <h3 className="text-3xl font-black text-ink-800 mb-8 leading-tight">{info.name}</h3>
              <AiText text={info.text} className="space-y-3 text-sm leading-relaxed font-bold text-ink-600 border-l-4 border-ink-50 pl-8 mb-8" />
              
              {/* Display mandatory grounding sources when Google Search is used */}
              {info.sources.length > 0 && (
                <div className="mt-8 pt-6 border-t border-ink-50 space-y-4 relative z-10">
                  <p className="text-xs font-black text-terracotta-600 uppercase tracking-widest">Sources</p>
                  <div className="flex flex-wrap gap-2">
                    {info.sources.map((s: any, i: number) => (
                      <a key={i} href={s.web?.uri} target="_blank" rel="noopener noreferrer" className="text-xs font-bold text-ink-600 hover:text-terracotta-600 bg-ink-50 px-3 py-1 rounded-full border border-ink-100 transition-all">
                        {s.web?.title || 'Health Resource'} <Icon name="external" className="w-4 h-4 inline-block align-[-0.125em]" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="bg-terracotta-900 p-12 rounded-[4rem] shadow-2xl sticky top-8 text-white relative overflow-hidden group">
              <div className="absolute top-0 right-0 -mr-20 -mt-20 w-80 h-80 bg-white/10 rounded-full blur-[80px] group-hover:scale-110 transition-transform duration-1000"></div>
              <div className="relative z-10">
                <span className="text-6xl mb-8 block"><Icon name="shield" className="w-14 h-14" /></span>
                <h4 className="text-2xl font-black mb-6">Why Batch Tracking?</h4>
                <p className="text-terracotta-100 font-bold text-lg leading-relaxed">
                  Digital record keeping of lot numbers and clinic providers is critical. It enables rapid clinical action if a vaccine batch is recalled or if your child experiences an adverse reaction.
                </p>
                <div className="mt-12 pt-10 border-t border-white/10">
                   <p className="text-xs font-black uppercase tracking-widest">Standard Source</p>
                   <p className="text-sm font-medium opacity-80 mt-2">Aligned with health.gov.au Australian Childhood Schedule.</p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
