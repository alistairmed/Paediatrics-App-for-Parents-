
import React, { useState, useMemo, useEffect } from 'react';
import { Vaccination } from '../types';
import { VaccineTracker } from './VaccineTracker';
import { GrowthTracker } from './GrowthTracker';
import { useMedicalHistory } from '../context/MedicalHistoryContext';
import { useNavigation } from '../context/NavigationContext';
import { useChildProfile } from '../context/ChildProfileContext';
import { nipStatuses, formatNipDate } from '../clinical/vaccineSchedule';
import { RED_BOOK_CHECKS, syncHealthChecks, checkDueDate, planCheckReminders } from '../clinical/healthChecks';
import { checkRemindersSupported, checkRemindersEnabled, enableCheckReminders, disableCheckReminders, syncCheckReminders } from '../services/checkNotifications';
import { useToast } from '../context/ToastContext';
import { Icon, type IconName } from './Icon';

export const RedBook: React.FC = () => {
  const { history, updateHistory } = useMedicalHistory();
  const { navigateTo } = useNavigation();
  const { childProfile, activeChildId } = useChildProfile();
  const { showToast } = useToast();
  // Saved with the child's records, in red book order.
  const checks = useMemo(() => syncHealthChecks(history.healthChecks), [history.healthChecks]);
  const [remindersOn, setRemindersOn] = useState(checkRemindersEnabled);
  const [activeTab, setActiveTab] = useState<'checks' | 'vax' | 'growth'>('checks');
  const [activeCheck, setActiveCheck] = useState<string | null>(null);

  const alerts = useMemo(() => {
    const vaccinations = history.vaccinations || [];
    const milestones = history.milestones || [];
    
    const overdueVax = childProfile?.dob ? nipStatuses(childProfile.dob, vaccinations).filter(st => st.status === 'overdue') : [];
    // Milestones the parent has marked to discuss. The app doesn't judge growth or development itself.
    const activeRedFlags = milestones.filter(m => m.isRedFlag && m.completed);
    return { overdueVax, activeRedFlags };
  }, [history.vaccinations, history.milestones, childProfile?.dob]);

  const toggleCheck = (id: string) => {
    updateHistory({ healthChecks: checks.map(c => c.id === id ? { ...c, completed: !c.completed } : c) });
  };

  const updateNotes = (id: string, notes: string) => {
    updateHistory({ healthChecks: checks.map(c => c.id === id ? { ...c, notes } : c) });
  };

  // Keep this child's phone reminders in line with the checks marked done.
  useEffect(() => {
    if (!remindersOn || !childProfile?.dob) return;
    syncCheckReminders(activeChildId, planCheckReminders(activeChildId, childProfile.dob, checks))
      .catch(() => showToast("Couldn't update health check reminders on this phone.", 'error'));
  }, [remindersOn, activeChildId, childProfile?.dob, checks]);

  const toggleReminders = async () => {
    if (remindersOn) {
      await disableCheckReminders();
      setRemindersOn(false);
      showToast('Health check reminders turned off.');
    } else if (await enableCheckReminders()) {
      setRemindersOn(true);
      showToast("Health check reminders on. They're scheduled on this phone only.");
    } else {
      showToast('Notifications are off for Paeds Pouch. You can allow them in your phone settings.', 'error');
    }
  };

  const dueLabel = (id: string): string | null => {
    const def = RED_BOOK_CHECKS.find(c => c.id === id);
    const due = def && childProfile?.dob ? checkDueDate(childProfile.dob, def) : null;
    return due ? `Due about ${formatNipDate(due)}` : null;
  };

  const handleScheduleCheck = (milestone: string) => {
    // In a real app we might pass state to pre-fill the appointment
    navigateTo('appointments');
  };

  const getVaxStatusForMilestone = (milestone: string): Vaccination | undefined => {
    if (!history.vaccinations) return undefined;
    const map: Record<string, number> = { 'Newborn': 0, '6 to 8 weeks': 2, '4 months': 4, '6 months': 6, '12 months': 12, '18 months': 18 };
    const age = map[milestone];
    return history.vaccinations.find(v => v.ageMilestone === age);
  };

  const hasAlerts = alerts.overdueVax.length > 0 || alerts.activeRedFlags.length > 0;

  const tabs = [
    { id: 'checks', label: 'Checks', icon: 'calendar' },
    { id: 'vax', label: 'Vax', icon: 'syringe' },
    { id: 'growth', label: 'Growth', icon: 'chart' }
  ];

  return (
    <div className="space-y-6 pb-32">
      {hasAlerts && (
        <div className="bg-white rounded-3xl border-2 border-terracotta-500 shadow-xl overflow-hidden animate-in slide-in-from-top-4">
          <div className="bg-terracotta-600 px-6 py-3 flex items-center justify-between text-white">
            <div className="flex items-center gap-2">
              <span className="animate-bounce"><Icon name="alert" className="w-5 h-5" /></span>
              <h3 className="font-black text-xs uppercase tracking-widest">Clinical Patterns of Concern</h3>
            </div>
          </div>
          <div className="p-5 space-y-4">
            {alerts.overdueVax.length > 0 && (
              <div className="flex items-start gap-3 bg-terracotta-50 p-4 rounded-2xl border border-terracotta-100">
                <span className="text-xl"><Icon name="syringe" className="w-6 h-6" /></span>
                <div className="flex-1">
                  <p className="font-black text-terracotta-900 text-sm">Vaccines not yet recorded</p>
                  <p className="text-terracotta-800 text-xs font-bold mt-0.5">Overdue: {alerts.overdueVax.map(st => st.visit.name).join(', ')}. Book with your GP or immunisation provider, or record them if they've been given.</p>
                </div>
              </div>
            )}
            {alerts.activeRedFlags.length > 0 && (
              <div className="flex items-start gap-3 bg-terracotta-100 p-4 rounded-2xl border border-terracotta-200">
                <span className="text-xl"><Icon name="flag" className="w-6 h-6" /></span>
                <div className="flex-1">
                  <p className="font-black text-terracotta-900 text-sm">Things to discuss</p>
                  <p className="text-terracotta-800 text-xs font-bold mt-0.5">You've noted {alerts.activeRedFlags.length} {alerts.activeRedFlags.length === 1 ? 'item' : 'items'} on the milestones page. Talk to your GP or child health nurse about them.</p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <header className="flex items-center gap-4 px-1">
        <div className="w-12 h-16 bg-terracotta-600 rounded-xl flex items-center justify-center text-white font-black text-xs -rotate-3 border-2 border-white shadow-lg uppercase">Book</div>
        <div>
          <h2 className="text-3xl font-black text-ink-800 tracking-tighter">Digital <span className="text-terracotta-700">Red Book</span></h2>
          <p className="text-ink-500 text-xs font-medium">Standardized Child Health Record Sync</p>
        </div>
      </header>

      <nav className="sticky top-[58px] md:top-0 z-40 bg-cream/80 backdrop-blur-md py-2">
        <div className="bg-white p-1 rounded-full border border-ink-200 shadow-xs flex items-center">
          {tabs.map(tab => (
            <button key={tab.id} aria-label={tab.label} aria-pressed={activeTab === tab.id} onClick={() => setActiveTab(tab.id as any)} className={`flex-1 py-3.5 rounded-full font-black transition-all text-xs uppercase tracking-widest flex items-center justify-center gap-2 ${activeTab === tab.id ? 'bg-terracotta-600 text-white shadow-md' : 'text-ink-500 hover:bg-ink-50'}`}>
              <Icon name={tab.icon as IconName} className="w-5 h-5" />
              <span className="hidden sm:inline">{tab.label}</span>
            </button>
          ))}
        </div>
      </nav>

      <div className="bg-white rounded-[2.5rem] border border-ink-100 shadow-xl overflow-hidden min-h-[500px] animate-in slide-in-from-bottom-4">
        {activeTab === 'checks' && (
          <div className="p-5 sm:p-8 space-y-8">
            <div className="flex flex-wrap justify-between items-center gap-2">
              <h3 className="text-xl font-black text-ink-800 flex items-center gap-2">Health checks</h3>
              <span className="text-xs font-black text-ink-600 uppercase tracking-widest bg-ink-50 px-3 py-1 rounded-lg">Queensland red book</span>
            </div>
            <p className="text-sm font-medium text-ink-600">Ages are approximate, as in the red book. Your child health nurse or GP will tell you when to come.</p>
            {checkRemindersSupported() && (
              <label className="flex items-start gap-3 max-w-xl cursor-pointer">
                <input type="checkbox" checked={remindersOn} onChange={toggleReminders} className="mt-1 w-6 h-6 accent-[var(--color-brand-dark)]" />
                <span className="text-base font-bold text-ink-800">
                  Remind me on this phone when a health check is due
                  <span className="block text-sm font-medium text-ink-600">Reminders are set on this phone and nothing is sent anywhere. They don't show your child's name.</span>
                </span>
              </label>
            )}
            
            <div className="space-y-4 relative before:absolute before:left-5 before:top-4 before:bottom-4 before:w-0.5 before:bg-ink-100">
              {checks.map((check) => {
                const vax = getVaxStatusForMilestone(check.ageMilestone);
                return (
                  <div key={check.id} className="relative pl-12">
                    <button aria-label={check.completed ? `Mark the ${check.ageMilestone} check as not done` : `Mark the ${check.ageMilestone} check as done`} 
                      onClick={() => toggleCheck(check.id)}
                      className={`absolute left-0 w-10 h-10 rounded-2xl border-2 flex items-center justify-center transition-all z-10 shadow-xs ${
                        check.completed ? 'bg-terracotta-600 border-terracotta-500 text-white' : 'bg-white border-ink-100 text-ink-200'
                      }`}
                    >
                      {check.completed ? '✓' : ''}
                    </button>
                    <div 
                      className={`p-6 rounded-3xl border transition-all cursor-pointer ${
                        activeCheck === check.id ? 'border-terracotta-100 bg-terracotta-50/30 shadow-lg' : 'border-ink-50 bg-white shadow-xs hover:border-terracotta-100'
                      }`}
                      onClick={() => setActiveCheck(activeCheck === check.id ? null : check.id)}
                    >
                      <div className="flex justify-between items-start">
                        <div>
                          <h4 className="font-black text-xl text-ink-800 tracking-tight">{check.ageMilestone} Health Check</h4>
                          {dueLabel(check.id) && <p className="text-sm font-bold text-ink-600 mt-1">{dueLabel(check.id)}</p>}
                          <div className="flex gap-2 mt-2">
                            {check.completed && <span className="text-xs font-black text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-sm border border-emerald-100 uppercase">Assessment Complete</span>}
                            {vax && (
                              <span className={`text-xs font-black uppercase px-2 py-0.5 rounded border ${
                                vax.status === 'completed' ? 'bg-emerald-50 text-emerald-700 border-emerald-100' : 'bg-terracotta-50 text-terracotta-700 border-terracotta-100'
                              }`}>
                                {vax.status === 'completed' ? 'Vax Given' : 'Vax Pending'}
                              </span>
                            )}
                          </div>
                        </div>
                        <span className="text-ink-500 text-xs mt-1">▼</span>
                      </div>
                      {activeCheck === check.id && (
                        <div className="mt-6 space-y-6 animate-in slide-in-from-top-2" onClick={e => e.stopPropagation()}>
                          <div className="relative">
                            <label htmlFor="redboo-assessment-notes" className="text-xs font-black uppercase text-ink-600 tracking-widest absolute -top-2 left-4 bg-white px-2">Assessment Notes</label>
                            <textarea id="redboo-assessment-notes" 
                                className="w-full h-32 p-6 rounded-4xl border border-ink-100 bg-white text-sm font-bold outline-hidden focus:ring-4 focus:ring-terracotta-50 transition-all shadow-inner"
                                placeholder="Log weight gain, feeding concerns, or developmental observations..."
                                value={check.notes}
                                onChange={(e) => updateNotes(check.id, e.target.value)}
                            />
                          </div>
                          {!check.completed && (
                            <div className="flex flex-col sm:flex-row gap-3">
                                <button 
                                    onClick={() => handleScheduleCheck(check.ageMilestone)}
                                    className="flex-1 py-4 bg-terracotta-600 text-white rounded-2xl font-black text-xs uppercase tracking-[0.2em] shadow-xl hover:bg-terracotta-700 transition-all active:scale-95"
                                >
                                    <Icon name="calendar" className="w-4 h-4 inline-block align-[-0.125em]" /> Schedule Review
                                </button>
                                <button 
                                    onClick={() => toggleCheck(check.id)}
                                    className="flex-1 py-4 bg-emerald-700 text-white rounded-2xl font-black text-xs uppercase tracking-[0.2em] shadow-xl hover:bg-emerald-800 transition-all"
                                >
                                    ✓ Record Completion
                                </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'vax' && <div className="p-4 sm:p-8"><VaccineTracker /></div>}
        {activeTab === 'growth' && <div className="p-4 sm:p-8"><GrowthTracker /></div>}
      </div>
    </div>
  );
};
