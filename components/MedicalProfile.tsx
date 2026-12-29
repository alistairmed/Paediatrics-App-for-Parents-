
import React, { useState, useRef, useMemo } from 'react';
import { Medication, SpecialistContact, MedicalDevice, MedicalReport, Condition, Investigation, PreviousMedication, GenogramMember } from '../types';
import { analyzeMedicalProfile, analyzeMedicalReport } from '../services/ai';
import { useMedicalHistory } from '../context/MedicalHistoryContext';
import { useNavigation } from '../context/NavigationContext';
import { useChildProfile } from '../context/ChildProfileContext';
import { SearchFilterBar } from './SearchFilterBar';
import { useToast } from '../context/ToastContext';
import { eraseAllData } from '../utils/vault';
import { useConfirm } from '../context/ConfirmContext';
import { AI_ENABLED, PREMIUM_ENABLED } from '../config/features';
import { PremiumComingSoon } from './PremiumNotice';
import { AiOffNotice } from './AiOffNotice';
import { readImageAsCompressedDataUrl } from '../utils/image';
import { Icon } from './Icon';

const GenogramIcon: React.FC<{ member: GenogramMember }> = ({ member }) => {
  const isMale = member.sex === 'Male';
  const isFemale = member.sex === 'Female';
  const isPregnancy = member.sex === 'Pregnancy';
  const isOther = member.sex === 'Other';
  const isDeceased = !member.isAlive && !isPregnancy;

  // Shapes based on OSCB Detail
  const Shape = () => {
    const baseClass = `relative w-12 h-12 flex items-center justify-center transition-all group-hover:scale-110 shadow-xs border-2 ${member.condition ? 'bg-terracotta-500 border-terracotta-600' : 'bg-white border-ink-400'}`;
    
    if (isMale) return <div className={`${baseClass} rounded-none ${member.isIndex ? 'outline-solid outline-4 outline-offset-2 outline-terracotta-600' : ''}`} />;
    if (isFemale) return <div className={`${baseClass} rounded-full ${member.isIndex ? 'outline-solid outline-4 outline-offset-2 outline-terracotta-600' : ''}`} />;
    if (isOther) return <div className={`${baseClass} rounded-lg rotate-45 ${member.isIndex ? 'outline-solid outline-4 outline-offset-2 outline-terracotta-600' : ''}`} />;
    if (isPregnancy) return (
        <div className="relative w-12 h-12 flex items-center justify-center">
            <div className="w-0 h-0 border-l-24 border-l-transparent border-r-24 border-r-transparent border-b-40 border-b-ink-400" />
            <div className="absolute top-[6px] w-0 h-0 border-l-20 border-l-transparent border-r-20 border-r-transparent border-b-34 border-b-white" />
        </div>
    );
    return null;
  };

  return (
    <div className="flex flex-col items-center gap-1 group relative">
      <div className="relative">
        <Shape />
        {isDeceased && (
          <div className="absolute inset-0 flex items-center justify-center overflow-hidden pointer-events-none">
            <div className="w-[140%] h-[2px] bg-ink-900 rotate-45"></div>
            <div className="w-[140%] h-[2px] bg-ink-900 -rotate-45"></div>
          </div>
        )}
      </div>
      <span className="text-xs font-black text-ink-800 uppercase tracking-tighter text-center leading-none mt-1 max-w-[60px]">
        {member.relation}
      </span>
      {member.condition && (
        <div className="absolute -top-14 left-1/2 -translate-x-1/2 bg-ink-900 text-white text-xs font-bold p-2.5 rounded-xl sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition-opacity shadow-2xl whitespace-nowrap z-20 pointer-events-none border border-white/10">
          <span className="text-terracotta-700 mr-1">●</span> {member.condition}
        </div>
      )}
    </div>
  );
};

// Fix: Added optionality to children prop to resolve JSX type mismatch in some environments
const GenerationRow = ({ children, title }: { children?: React.ReactNode, title: string }) => (
  <div className="flex flex-col items-center gap-2">
    <p className="text-xs font-black text-white/40 uppercase tracking-[0.3em]">{title}</p>
    <div className="flex gap-12 items-center justify-center">
      {children}
    </div>
  </div>
);

const GenerationRowWrapper = ({ children, title }: { children: React.ReactNode, title: string }) => (
  <div className="flex flex-col items-center gap-2">
    <p className="text-xs font-black text-white/40 uppercase tracking-[0.3em]">{title}</p>
    <div className="flex gap-12 items-center justify-center">
      {children}
    </div>
  </div>
);

const GenogramViz: React.FC<{ members: GenogramMember[] }> = ({ members }) => {
  const g1Maternal = members.filter(m => m.relation.includes('Maternal Gran'));
  const g1Paternal = members.filter(m => m.relation.includes('Paternal Gran'));
  const g2 = members.filter(m => m.relation === 'Father' || m.relation === 'Mother');
  const g3 = members.filter(m => m.relation === 'Sibling' || m.isIndex);

  return (
    <div className="overflow-x-auto max-w-full pb-4" tabIndex={0} role="region" aria-label="Family tree">
      <div className="relative p-6 sm:p-8 rounded-[2.5rem] sm:rounded-[3rem] bg-terracotta-950/20 backdrop-blur-xl border border-white/5 shadow-inner min-w-[480px] space-y-12">
        <div className="flex justify-between w-full px-4">
          <div className="flex flex-col items-center gap-4">
            <div className="flex gap-4">
               {g1Paternal.length > 0 ? g1Paternal.map(m => <GenogramIcon key={m.id} member={m} />) : <div className="w-12 h-12 rounded-full border border-dashed border-white/10" />}
            </div>
            <p className="text-xs font-black text-terracotta-700 uppercase">Paternal Line</p>
          </div>
          <div className="flex flex-col items-center gap-4">
            <div className="flex gap-4">
               {g1Maternal.length > 0 ? g1Maternal.map(m => <GenogramIcon key={m.id} member={m} />) : <div className="w-12 h-12 rounded-full border border-dashed border-white/10" />}
            </div>
            <p className="text-xs font-black text-terracotta-700 uppercase">Maternal Line</p>
          </div>
        </div>

        <svg className="absolute inset-0 w-full h-full pointer-events-none opacity-20" preserveAspectRatio="none">
          <line x1="25%" y1="15%" x2="40%" y2="40%" stroke="white" strokeWidth="2" strokeDasharray="5 5" />
          <line x1="75%" y1="15%" x2="60%" y2="40%" stroke="white" strokeWidth="2" strokeDasharray="5 5" />
          <line x1="50%" y1="55%" x2="50%" y2="80%" stroke="white" strokeWidth="2" />
          <line x1="20%" y1="80%" x2="80%" y2="80%" stroke="white" strokeWidth="2" />
        </svg>

        <GenerationRow title="Parental Generation">
          {g2.length > 0 ? g2.map(m => <GenogramIcon key={m.id} member={m} />) : (
            <div className="flex gap-4">
               <div className="w-12 h-12 rounded-none border border-dashed border-white/10" />
               <div className="w-12 h-12 rounded-full border border-dashed border-white/10" />
            </div>
          )}
        </GenerationRow>

        <GenerationRow title="Index Generation">
          {g3.length > 0 ? g3.map(m => <GenogramIcon key={m.id} member={m} />) : (
             <GenogramIcon member={{ id: 'pt-idx', relation: 'Patient', sex: 'Other', isAlive: true, isIndex: true }} />
          )}
        </GenerationRow>
      </div>
    </div>
  );
};

export const MedicalProfile: React.FC = () => {
  const { history, updateHistory, pendingEvents } = useMedicalHistory();
  const { childProfile, childAge } = useChildProfile();
  const { activeView } = useNavigation();
  const { showToast } = useToast();
  const confirm = useConfirm();
  const [loading, setLoading] = useState(false);
  const [reportLoading, setReportLoading] = useState(false);
  const [showCeasedMeds, setShowCeasedMeds] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState<{ text: string; sources: any[] } | null>(null);
  
  const reportInputRef = useRef<HTMLInputElement>(null);
  const letterPhotoRef = useRef<HTMLInputElement>(null);
  // A letter typed in by hand, or a photo the parent chose not to send to the AI. Never sent anywhere.
  const [letterDraft, setLetterDraft] = useState<{ specialist: string; summary: string; photo?: string } | null>(null);

  // Shared reusable styles to fix the "white on white" issue
  const inputClass = "w-full p-4 rounded-2xl bg-white border border-ink-300 font-bold text-ink-900 outline-hidden focus:ring-4 focus:ring-terracotta-50 transition-all placeholder:text-ink-600 shadow-xs";
  const textAreaClass = "w-full p-6 rounded-[2.5rem] bg-white border border-ink-300 outline-hidden font-bold  text-ink-900 focus:ring-4 focus:ring-terracotta-50 shadow-inner resize-none transition-all placeholder:text-ink-600";

  // Search & Date Range Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const currentSection = useMemo(() => {
    switch (activeView) {
      case 'history': return 'history';
      case 'developmental': return 'dev';
      case 'medications': return 'meds';
      case 'careteam': return 'mdt';
      case 'diagnostics': return 'diagnostics';
      case 'reports': return 'reports';
      case 'devices': return 'gear';
      case 'familyhistory': return 'family';
      default: return 'overview';
    }
  }, [activeView]);

  const matchesFilter = (
    textFields: (string | undefined)[],
    dateField?: string
  ) => {
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const hasMatch = textFields.some(f => f && f.toLowerCase().includes(q));
      if (!hasMatch) return false;
    }

    if (startDate || endDate) {
      if (!dateField) return true;
      const d = new Date(dateField);
      if (!isNaN(d.getTime())) {
        if (startDate) {
          const s = new Date(startDate);
          s.setHours(0, 0, 0, 0);
          if (d < s) return false;
        }
        if (endDate) {
          const e = new Date(endDate);
          e.setHours(23, 59, 59, 999);
          if (d > e) return false;
        }
      }
    }

    return true;
  };

  const filteredConditions = useMemo(() => {
    return (history.conditions || []).filter(c =>
      matchesFilter([c.name, c.status], c.dateDiagnosed)
    );
  }, [history.conditions, searchQuery, startDate, endDate]);

  const filteredMedications = useMemo(() => {
    return (history.currentMedications || []).filter(m =>
      matchesFilter([m.name, m.dose, m.instructions, m.indication], m.startDate)
    );
  }, [history.currentMedications, searchQuery, startDate, endDate]);

  const filteredSpecialists = useMemo(() => {
    return (history.specialists || []).filter(s =>
      matchesFilter([s.name, s.specialty, s.hospital, s.goals])
    );
  }, [history.specialists, searchQuery, startDate, endDate]);

  const filteredInvestigations = useMemo(() => {
    return (history.investigations || []).filter(inv =>
      matchesFilter([inv.name, inv.result, inv.location], inv.date)
    );
  }, [history.investigations, searchQuery, startDate, endDate]);

  const filteredReports = useMemo(() => {
    return (history.medicalReports || []).filter(rep =>
      matchesFilter([rep.specialist, rep.summary, ...(rep.actionItems || [])], rep.date)
    );
  }, [history.medicalReports, searchQuery, startDate, endDate]);

  const filteredDevices = useMemo(() => {
    return (history.devices || []).filter(d =>
      matchesFilter([d.type, d.model, d.size, d.notes], d.lastChanged)
    );
  }, [history.devices, searchQuery, startDate, endDate]);

  const filteredFamilyMembers = useMemo(() => {
    return (history.familyHistory.members || []).filter(m =>
      matchesFilter([m.relation, m.condition, m.sex])
    );
  }, [history.familyHistory.members, searchQuery, startDate, endDate]);

  const currentSectionFilterData = useMemo(() => {
    switch (currentSection) {
      case 'history':
        return {
          total: (history.conditions || []).length,
          filtered: filteredConditions.length,
          placeholder: 'Search diagnoses and problem history...'
        };
      case 'meds':
        return {
          total: (history.currentMedications || []).length,
          filtered: filteredMedications.length,
          placeholder: 'Search medications, doses, indications...'
        };
      case 'mdt':
        return {
          total: (history.specialists || []).length,
          filtered: filteredSpecialists.length,
          placeholder: 'Search specialists, specialties, hospitals...'
        };
      case 'diagnostics':
        return {
          total: (history.investigations || []).length,
          filtered: filteredInvestigations.length,
          placeholder: 'Search lab tests, radiology findings...'
        };
      case 'reports':
        return {
          total: (history.medicalReports || []).length,
          filtered: filteredReports.length,
          placeholder: 'Search specialist letters, action items...'
        };
      case 'gear':
        return {
          total: (history.devices || []).length,
          filtered: filteredDevices.length,
          placeholder: 'Search medical gear, technology...'
        };
      case 'family':
        return {
          total: (history.familyHistory.members || []).length,
          filtered: filteredFamilyMembers.length,
          placeholder: 'Search family relations, conditions...'
        };
      default:
        return null;
    }
  }, [
    currentSection,
    history,
    filteredConditions,
    filteredMedications,
    filteredSpecialists,
    filteredInvestigations,
    filteredReports,
    filteredDevices,
    filteredFamilyMembers
  ]);

  // Form States
  const [newMed, setNewMed] = useState<Partial<Medication>>({ name: '', dose: '', instructions: '', indication: '' });
  const [newSpecialist, setNewSpecialist] = useState<Partial<SpecialistContact>>({ name: '', specialty: '', hospital: '', goals: '', nextReview: '' });
  const [newDevice, setNewDevice] = useState<Partial<MedicalDevice>>({ type: '', model: '', size: '', lastChanged: '', nextChangeDue: '' });
  const [newIssue, setNewIssue] = useState<Partial<Condition>>({ name: '', status: 'Active' });
  const [newInvestigation, setNewInvestigation] = useState<Partial<Investigation>>({ name: '', result: '', date: new Date().toISOString().split('T')[0] });
  const [newRelative, setNewRelative] = useState<Partial<GenogramMember>>({ relation: 'Father', sex: 'Male', isAlive: true, condition: '' });

  const addRelative = () => {
    if (newRelative.relation) {
      updateHistory({ 
        familyHistory: { 
          ...history.familyHistory, 
          members: [...(history.familyHistory.members || []), { ...newRelative, id: crypto.randomUUID() } as GenogramMember] 
        } 
      });
      setNewRelative({ relation: 'Father', sex: 'Male', isAlive: true, condition: '' });
    }
  };

  const addMedication = () => {
    if (newMed.name) {
      updateHistory({ currentMedications: [...history.currentMedications, { ...newMed, id: crypto.randomUUID(), startDate: new Date().toISOString() } as Medication] });
      setNewMed({ name: '', dose: '', instructions: '', indication: '' });
    }
  };

  const addDevice = () => {
    if (newDevice.type) {
      updateHistory({ devices: [...(history.devices || []), { ...newDevice, id: crypto.randomUUID() } as MedicalDevice] });
      setNewDevice({ type: '', model: '', size: '', lastChanged: '', nextChangeDue: '' });
    }
  };

  const addInvestigation = () => {
    if (newInvestigation.name) {
      updateHistory({ investigations: [...(history.investigations || []), { ...newInvestigation, id: crypto.randomUUID() } as Investigation] });
      setNewInvestigation({ name: '', result: '', date: new Date().toISOString().split('T')[0] });
    }
  };

  const handleReportUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) {
      const base64 = await readImageAsCompressedDataUrl(file);
      // Asked every time: a letter usually has the child's name, date of birth, address and Medicare number.
      const send = await confirm({
        title: 'Send this letter photo to an AI service?',
        message: "Letters often show your child's name, date of birth, address and Medicare number. If you send it, Google's Gemini reads the whole photo and may process it outside Australia. " +
          'If you would rather not, choose "Type it myself": the photo stays on this device and you add the details by hand.',
        confirmLabel: 'Send to AI',
        cancelLabel: 'Type it myself',
      });
      if (!send) {
        setLetterDraft({ specialist: '', summary: '', photo: base64 });
        return;
      }
      setReportLoading(true);
      try {
        const result = await analyzeMedicalReport(base64);
        if (result) {
          const newReport: MedicalReport = {
            id: crypto.randomUUID(),
            date: new Date().toLocaleDateString('en-AU'),
            specialist: result.specialist?.name || 'Unknown Specialist',
            summary: result.summary || 'AI synthesis pending...',
            actionItems: result.actionItems || [],
            photoUrl: base64
          };
          updateHistory({
            medicalReports: [...(history.medicalReports || []), newReport],
            // Automatically integrate found conditions/meds if reliable
            conditions: [...(history.conditions || []), ...(result.foundDiagnoses || []).map((d: string) => ({ id: crypto.randomUUID(), name: d, status: 'Active', dateDiagnosed: new Date().toLocaleDateString('en-AU') }))],
            currentMedications: [...(history.currentMedications || []), ...(result.foundMedications || []).map((m: any) => ({ ...m, id: crypto.randomUUID(), startDate: new Date().toISOString() }))]
          });
          showToast("Specialist letter added to the record.");
        }
      } catch (error) {
        showToast("Couldn't read the letter. Please try again.", 'error');
      } finally {
        setReportLoading(false);
      }
    }
  };

  const saveLetterDraft = () => {
    if (!letterDraft) return;
    const report: MedicalReport = {
      id: crypto.randomUUID(),
      date: new Date().toLocaleDateString('en-AU'),
      specialist: letterDraft.specialist.trim() || 'Unknown specialist',
      summary: letterDraft.summary.trim() || 'No details added.',
      actionItems: [],
      photoUrl: letterDraft.photo,
    };
    updateHistory({ medicalReports: [...(history.medicalReports || []), report] });
    setLetterDraft(null);
    showToast('Letter added to the record.');
  };

  const handleLetterPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const photo = await readImageAsCompressedDataUrl(file);
    setLetterDraft(d => (d ? { ...d, photo } : d));
  };

  const handleGenerateHandover = async () => {
    setLoading(true);
    try {
      const result = await analyzeMedicalProfile({ history, linkedEvents: pendingEvents, childName: childProfile?.name, age: childAge, sex: childProfile?.sex });
      setAiAnalysis(result);
    } catch (e) {
      showToast("Couldn't generate the handover. Please try again.", 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8 pb-24 animate-in fade-in duration-700">
      <header className="flex flex-col lg:flex-row justify-between items-start gap-4 px-2">
        <div>
          <h2 className="text-4xl font-black text-ink-800 tracking-tighter">
            {currentSection === 'overview' ? 'Health Overview' : 
             currentSection === 'history' ? 'Medical History' :
             currentSection === 'dev' ? 'Developmental Journey' :
             currentSection === 'meds' ? 'Medications' :
             currentSection === 'mdt' ? 'Care Team' :
             currentSection === 'diagnostics' ? 'Test Results' :
             currentSection === 'reports' ? 'Letters' :
             currentSection === 'gear' ? 'Medical Equipment' : 'Family History'}
          </h2>
          <p className="text-ink-600 font-medium">Your child's health records, kept on this device.</p>
        </div>
        {currentSection === 'overview' && !PREMIUM_ENABLED && (
          <div className="max-w-xs"><PremiumComingSoon feature="Handover summary" compact /></div>
        )}
        {currentSection === 'overview' && PREMIUM_ENABLED && (
          <button onClick={handleGenerateHandover} disabled={loading} className="bg-terracotta-600 text-white px-8 py-5 rounded-4xl font-black text-xs uppercase tracking-widest shadow-2xl hover:bg-terracotta-700 transition-all active:scale-95">
            {loading ? 'Preparing…' : <>Generate ISBAR <Icon name="sparkle" className="w-4 h-4 inline-block align-[-0.125em]" /></>}
          </button>
        )}
      </header>

      <div className="bg-white rounded-[4rem] border border-ink-100 shadow-2xl min-h-[600px] p-6 md:p-12 relative overflow-hidden">
        
        {currentSectionFilterData && (
          <div className="mb-8">
            <SearchFilterBar
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              startDate={startDate}
              onStartDateChange={setStartDate}
              endDate={endDate}
              onEndDateChange={setEndDate}
              totalCount={currentSectionFilterData.total}
              filteredCount={currentSectionFilterData.filtered}
              placeholder={currentSectionFilterData.placeholder}
            />
          </div>
        )}
        
        {currentSection === 'overview' && (
          <div className="space-y-12 animate-in zoom-in-95">
             <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                <div className="md:col-span-2 space-y-8">
                   <div className="bg-terracotta-50/50 p-10 rounded-[3rem] border border-terracotta-100 flex items-center gap-8">
                      <div className="w-24 h-24 bg-white rounded-[2.5rem] flex items-center justify-center text-5xl shadow-xl border-2 border-terracotta-100 shrink-0"><Icon name="help" className="w-12 h-12" /></div>
                      <div className="space-y-2">
                         <h3 className="text-3xl font-black text-ink-900 leading-tight">Overview</h3>
                         <p className="text-ink-600 font-bold text-base leading-relaxed">
                            A consolidated view of the pediatric record. Use navigation to update developmental, family, or medication datasets.
                         </p>
                      </div>
                   </div>
                   
                   <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="bg-white p-8 rounded-3xl border border-ink-200 shadow-xs flex items-center gap-4">
                         <span className="text-4xl"><Icon name="pill" className="w-10 h-10" /></span>
                         <div>
                            <p className="text-xs font-black uppercase text-ink-500 tracking-widest">Meds Charted</p>
                            <p className="text-2xl font-black text-ink-900">{history.currentMedications.length}</p>
                         </div>
                      </div>
                      <div className="bg-white p-8 rounded-3xl border border-ink-200 shadow-xs flex items-center gap-4">
                         <span className="text-4xl"><Icon name="family" className="w-10 h-10" /></span>
                         <div>
                            <p className="text-xs font-black uppercase text-ink-500 tracking-widest">MDT Care Team</p>
                            <p className="text-2xl font-black text-ink-900">{history.specialists.length}</p>
                         </div>
                      </div>
                   </div>
                </div>

                <div className="bg-ink-900 p-10 rounded-[3rem] text-white shadow-2xl relative overflow-hidden border-b-12 border-ink-950">
                   <div className="absolute top-0 right-0 -mr-16 -mt-16 w-48 h-48 bg-terracotta-500 rounded-full blur-3xl opacity-20"></div>
                   <h4 className="text-xs font-black uppercase tracking-[0.3em] text-terracotta-300 mb-6">Expert Context</h4>
                   <p className="text-terracotta-100 font-medium text-base leading-relaxed mb-10 opacity-80">
                     "This registry translates fragmented clinical data into professional documentation. Verify all findings with local clinical protocols."
                   </p>
                   <div className="pt-6 border-t border-white/10">
                      <p className="text-xs font-black uppercase tracking-widest text-ink-300">Persistence Status</p>
                      <p className="text-xs font-bold text-emerald-300 mt-1">✓ Local Vault Active</p>
                   </div>
                </div>
             </div>
          </div>
        )}

        {currentSection === 'dev' && (
          <div className="space-y-12 animate-in slide-in-from-bottom-4">
             <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                <div className="bg-sky-50/30 p-10 rounded-[3.5rem] border border-sky-100 space-y-8 shadow-xs">
                   <div className="flex items-center gap-4">
                      <div className="w-14 h-14 bg-white rounded-2xl flex items-center justify-center text-3xl shadow-inner border border-sky-100"><Icon name="heart" className="w-8 h-8" /></div>
                      <h3 className="text-xl font-black text-sky-900 tracking-tight uppercase">Prenatal</h3>
                   </div>
                   <div className="space-y-6">
                      <div className="flex justify-between items-center bg-white p-4 rounded-2xl border border-sky-100 shadow-xs">
                         <span className="text-xs font-black text-sky-600 uppercase tracking-widest">Normal Scans?</span>
                         <input type="checkbox" aria-label="Normal scans" checked={history.developmentalHistory.prenatal.scansNormal} onChange={e => updateHistory({ developmentalHistory: { ...history.developmentalHistory, prenatal: { ...history.developmentalHistory.prenatal, scansNormal: e.target.checked } } })} className="w-11 h-11 shrink-0 rounded-lg text-sky-600 border-sky-200" />
                      </div>
                      <div className="space-y-2">
                         <label htmlFor="medica-pregnancy-complications" className="text-xs font-black text-sky-700 uppercase tracking-widest ml-3">Pregnancy Complications</label>
                         <textarea id="medica-pregnancy-complications" value={history.developmentalHistory.prenatal.complications} onChange={e => updateHistory({ developmentalHistory: { ...history.developmentalHistory, prenatal: { ...history.developmentalHistory.prenatal, complications: e.target.value } } })} placeholder="e.g. PET, GDM..." className={textAreaClass + " h-28 text-sm placeholder:text-sky-200 border-sky-100"} />
                      </div>
                      <div className="space-y-2">
                         <label htmlFor="medica-maternal-medications" className="text-xs font-black text-sky-700 uppercase tracking-widest ml-3">Maternal Medications</label>
                         <textarea id="medica-maternal-medications" value={history.developmentalHistory.prenatal.medications} onChange={e => updateHistory({ developmentalHistory: { ...history.developmentalHistory, prenatal: { ...history.developmentalHistory.prenatal, medications: e.target.value } } })} placeholder="e.g. Antibiotics, preventers..." className={textAreaClass + " h-28 text-sm placeholder:text-sky-200 border-sky-100"} />
                      </div>
                   </div>
                </div>

                <div className="bg-terracotta-50/30 p-10 rounded-[3.5rem] border border-terracotta-100 space-y-8 shadow-xs">
                   <div className="flex items-center gap-4">
                      <div className="w-14 h-14 bg-white rounded-2xl flex items-center justify-center text-3xl shadow-inner border border-terracotta-100"><Icon name="footprints" className="w-8 h-8" /></div>
                      <h3 className="text-xl font-black text-terracotta-900 tracking-tight uppercase">Birth</h3>
                   </div>
                   <div className="space-y-5">
                      {[
                        { label: 'Gestation', field: 'gestation', placeholder: 'e.g. 40+2' },
                        { label: 'Delivery Mode', field: 'deliveryType', placeholder: 'e.g. SVD, LSCS' },
                        { label: 'Birth Weight', field: 'birthWeight', placeholder: 'e.g. 3450g' },
                        { label: 'Apgar Scores', field: 'apgars', placeholder: 'e.g. 9 and 10' }
                      ].map(item => (
                        <div key={item.field} className="space-y-1">
                           <label className="text-xs font-black text-terracotta-700 uppercase ml-3">{item.label}</label>
                           <input placeholder={item.placeholder} value={(history.developmentalHistory.perinatal as any)[item.field]} onChange={e => updateHistory({ developmentalHistory: { ...history.developmentalHistory, perinatal: { ...history.developmentalHistory.perinatal, [item.field]: e.target.value } } })} className={inputClass + " border-terracotta-100 text-terracotta-950"} />
                        </div>
                      ))}
                   </div>
                </div>

                <div className="bg-emerald-50/30 p-10 rounded-[3.5rem] border border-emerald-100 space-y-8 shadow-xs">
                   <div className="flex items-center gap-4">
                      <div className="w-14 h-14 bg-white rounded-2xl flex items-center justify-center text-3xl shadow-inner border border-emerald-100"><Icon name="bottle" className="w-8 h-8" /></div>
                      <h3 className="text-xl font-black text-emerald-900 tracking-tight uppercase">Neonatal</h3>
                   </div>
                   <div className="space-y-6">
                      <div className="grid grid-cols-2 gap-4">
                        <label className="flex items-center justify-center gap-3 p-4 bg-white rounded-2xl border border-emerald-100 shadow-xs cursor-pointer group hover:bg-emerald-50 transition-colors">
                          <input type="checkbox" checked={history.developmentalHistory.neonatal.nicuStay} onChange={e => updateHistory({ developmentalHistory: { ...history.developmentalHistory, neonatal: { ...history.developmentalHistory.neonatal, nicuStay: e.target.checked } } })} className="w-5 h-5 shrink-0 rounded-lg text-emerald-700 focus:ring-emerald-500" />
                          <span className="text-xs font-black uppercase text-emerald-800 tracking-widest">NICU</span>
                        </label>
                        <label className="flex items-center justify-center gap-3 p-4 bg-white rounded-2xl border border-emerald-100 shadow-xs cursor-pointer group hover:bg-emerald-50 transition-colors">
                          <input type="checkbox" checked={history.developmentalHistory.neonatal.jaundice} onChange={e => updateHistory({ developmentalHistory: { ...history.developmentalHistory, neonatal: { ...history.developmentalHistory.neonatal, jaundice: e.target.checked } } })} className="w-5 h-5 shrink-0 rounded-lg text-emerald-700 focus:ring-emerald-500" />
                          <span className="text-xs font-black uppercase text-emerald-800 tracking-widest">Jaundice</span>
                        </label>
                      </div>
                      <div className="space-y-2">
                         <label htmlFor="medica-early-feeding-pattern" className="text-xs font-black text-emerald-700 uppercase ml-3">Early Feeding Pattern</label>
                         <textarea id="medica-early-feeding-pattern" value={history.developmentalHistory.neonatal.feedingIssues} onChange={e => updateHistory({ developmentalHistory: { ...history.developmentalHistory, neonatal: { ...history.developmentalHistory.neonatal, feedingIssues: e.target.value } } })} placeholder="Regain patterns, bottle/breast..." className={textAreaClass + " h-32 text-sm border-emerald-100"} />
                      </div>
                      <div className="space-y-2">
                         <label htmlFor="medica-caregiver-concerns" className="text-xs font-black text-emerald-700 uppercase ml-3">Caregiver Concerns</label>
                         <textarea id="medica-caregiver-concerns" value={history.developmentalHistory.neonatal.earlyConcerns} onChange={e => updateHistory({ developmentalHistory: { ...history.developmentalHistory, neonatal: { ...history.developmentalHistory.neonatal, earlyConcerns: e.target.value } } })} placeholder="Irritability, sleep, hearing..." className={textAreaClass + " h-32 text-sm border-emerald-100"} />
                      </div>
                   </div>
                </div>
             </div>
          </div>
        )}

        {currentSection === 'family' && (
          <div className="space-y-12 animate-in slide-in-from-bottom-4">
            <div className="bg-terracotta-950 p-10 rounded-[4rem] text-white shadow-2xl relative overflow-hidden border-b-16 border-terracotta-900">
               <div className="absolute top-0 right-0 -mr-16 -mt-16 w-80 h-80 bg-white/10 rounded-full blur-[100px] opacity-20"></div>
               <div className="relative z-10 flex flex-col items-center gap-12">
                  <div className="space-y-6 text-center">
                     <h3 className="text-4xl font-black tracking-tighter leading-none uppercase">Lineage & Pedigree</h3>
                     <div className="flex flex-wrap gap-4 justify-center pt-4 border-t border-white/10">
                        <div className="flex items-center gap-2 text-xs font-black uppercase"><span className="w-3 h-3 bg-white border border-ink-500"></span> Male</div>
                        <div className="flex items-center gap-2 text-xs font-black uppercase"><span className="w-3 h-3 bg-white border border-ink-500 rounded-full"></span> Female</div>
                        <div className="flex items-center gap-2 text-xs font-black uppercase"><span className="w-0 h-0 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent border-b-10 border-b-white"></span> Pregnancy</div>
                        <div className="flex items-center gap-2 text-xs font-black uppercase"><span className="text-terracotta-700">●</span> Condition</div>
                        <div className="flex items-center gap-2 text-xs font-black uppercase"><span className="w-3 h-3 border border-ink-500 relative flex items-center justify-center"><div className="w-[120%] h-px bg-ink-900 rotate-45 absolute"></div></span> Deceased</div>
                     </div>
                  </div>
                  <GenogramViz members={history.familyHistory.members || []} />
               </div>
            </div>

            <section className="bg-ink-50 p-10 rounded-[4rem] border border-ink-200 space-y-10 shadow-inner">
               <div className="flex items-center gap-4 ml-4">
                  <div className="w-10 h-10 bg-terracotta-500 rounded-xl flex items-center justify-center text-white text-xl shadow-lg shadow-terracotta-200"><Icon name="family" className="w-6 h-6" /></div>
                  <h4 className="text-xs font-black text-ink-500 uppercase tracking-[0.4em]">Register Relative</h4>
               </div>
               
               <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  <div className="space-y-2">
                    <label htmlFor="medica-relationship" className="text-xs font-black text-ink-500 uppercase ml-4">Relationship</label>
                    <select id="medica-relationship" value={newRelative.relation} onChange={e => setNewRelative({...newRelative, relation: e.target.value})} className={inputClass}>
                      <option>Father</option><option>Mother</option><option>Sibling</option>
                      <option>Paternal Grandma</option><option>Paternal Grandpa</option>
                      <option>Maternal Grandma</option><option>Maternal Grandpa</option>
                      <option>Aunt/Uncle</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="medica-biological-sex-symbol" className="text-xs font-black text-ink-500 uppercase ml-4">Biological Sex / Symbol</label>
                    <select id="medica-biological-sex-symbol" value={newRelative.sex} onChange={e => setNewRelative({...newRelative, sex: e.target.value as any})} className={inputClass}>
                      <option value="Male">Male (Square)</option>
                      <option value="Female">Female (Circle)</option>
                      <option value="Pregnancy">Pregnancy (Triangle)</option>
                      <option value="Other">Other (Diamond)</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label htmlFor="medica-clinical-context" className="text-xs font-black text-ink-500 uppercase ml-4">Clinical Context</label>
                    <input id="medica-clinical-context" placeholder="e.g. T1DM, Cancer..." value={newRelative.condition} onChange={e => setNewRelative({...newRelative, condition: e.target.value})} className={inputClass} />
                  </div>
                  <div className="flex items-end gap-3">
                    <label className="flex items-center gap-3 p-4 bg-white border border-ink-300 rounded-2xl cursor-pointer flex-1 justify-center">
                       <input type="checkbox" checked={newRelative.isAlive} onChange={e => setNewRelative({...newRelative, isAlive: e.target.checked})} className="w-6 h-6 rounded-sm text-terracotta-600" />
                       <span className="text-xs font-black uppercase text-ink-800 tracking-widest">Alive</span>
                    </label>
                    <button onClick={addRelative} className="bg-terracotta-600 text-white rounded-2xl font-black text-xs uppercase tracking-widest px-8 py-4 shadow-xl hover:bg-terracotta-700 active:scale-95 transition-all">Add</button>
                  </div>
               </div>
               
               {(history.familyHistory.members?.length || 0) > 0 && (
                 <div className="pt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 border-t border-ink-200">
                   {filteredFamilyMembers.map(member => (
                     <div key={member.id} className="bg-white p-6 rounded-3xl border border-ink-200 flex items-center justify-between group hover:shadow-lg transition-all shadow-xs">
                        <div className="flex items-center gap-5">
                           <div className={`w-10 h-10 ${member.sex === 'Male' ? 'rounded-none' : 'rounded-full'} ${member.condition ? 'bg-terracotta-500' : 'bg-ink-200'} shrink-0 shadow-inner border border-ink-400 flex items-center justify-center relative`}>
                              {!member.isAlive && member.sex !== 'Pregnancy' && <div className="absolute inset-0 flex items-center justify-center"><div className="w-[140%] h-px bg-ink-900 rotate-45"></div><div className="w-[140%] h-px bg-ink-900 -rotate-45"></div></div>}
                              {member.sex === 'Pregnancy' && <div className="w-0 h-0 border-l-[6px] border-l-transparent border-r-[6px] border-r-transparent border-b-10 border-b-ink-400" />}
                           </div>
                           <div>
                              <p className="font-black text-ink-900 text-base leading-none">{member.relation} {!member.isAlive && '(Deceased)'}</p>
                              {member.condition && <p className="text-xs font-bold text-terracotta-700 mt-1">{member.condition}</p>}
                           </div>
                        </div>
                        <button aria-label={`Remove ${member.relation || 'family member'}`} onClick={() => updateHistory({ familyHistory: { ...history.familyHistory, members: history.familyHistory.members.filter(x => x.id !== member.id) } })} className="text-ink-500 hover:text-terracotta-700 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition-all p-2 font-black">✕</button>
                     </div>
                   ))}
                 </div>
               )}
            </section>
          </div>
        )}

        {currentSection === 'history' && (
          <div className="space-y-16 animate-in slide-in-from-bottom-4">
            <section className="grid grid-cols-1 md:grid-cols-2 gap-10">
              <div className="space-y-4">
                <h3 className="text-xs font-black text-terracotta-600 uppercase tracking-[0.3em] flex items-center gap-2 px-2"><span><Icon name="file" className="w-5 h-5" /></span> Past Medical History (PMHx)</h3>
                <textarea 
                  value={history.pastMedicalHistory} 
                  onChange={e => updateHistory({ pastMedicalHistory: e.target.value })} 
                  placeholder="Birth details, chronic diagnoses, genetic findings..." 
                  className={textAreaClass + " h-56"}
                />
              </div>
              <div className="space-y-4">
                <h3 className="text-xs font-black text-terracotta-700 uppercase tracking-[0.3em] flex items-center gap-2 px-2"><span><Icon name="scissors" className="w-5 h-5" /></span> Surgical History (PSHx)</h3>
                <textarea 
                  value={history.surgicalHistory} 
                  onChange={e => updateHistory({ surgicalHistory: e.target.value })} 
                  placeholder="Dates, procedures, and relevant outcomes..." 
                  className={textAreaClass + " h-56"}
                />
              </div>
            </section>
            
            <section className="space-y-6">
              <div className="flex justify-between items-center px-4">
                <h3 className="text-xs font-black text-ink-600 uppercase tracking-[0.3em]">Conditions</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {filteredConditions.map(issue => (
                  <div key={issue.id} className="bg-ink-50 p-8 rounded-[3rem] border border-ink-200 relative group shadow-xs hover:shadow-md transition-all">
                    <button aria-label={`Remove ${issue.name}`} onClick={() => updateHistory({ conditions: history.conditions?.filter(x => x.id !== issue.id) })} className="absolute top-6 right-6 text-ink-600 hover:text-terracotta-700 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition-opacity p-2 font-black">✕</button>
                    <p className="font-black text-2xl text-ink-900 tracking-tighter mb-3 leading-none">{issue.name}</p>
                    <div className="flex items-center gap-2 mt-4">
                       <span className="px-4 py-1.5 bg-white border border-ink-300 rounded-xl text-xs font-black uppercase text-ink-500 tracking-widest">{issue.status}</span>
                    </div>
                  </div>
                ))}
                <div className="bg-terracotta-50/20 border-4 border-dashed border-terracotta-200 p-10 rounded-[3.5rem] flex flex-col justify-center gap-6 group hover:border-terracotta-400 transition-colors">
                   <input 
                      value={newIssue.name} 
                      onChange={e => setNewIssue({ ...newIssue, name: e.target.value })} 
                      placeholder="Add Diagnosis..." 
                      className="bg-transparent font-black text-2xl outline-hidden placeholder-terracotta-300 text-ink-900 tracking-tight" 
                   />
                   <button onClick={() => { if(newIssue.name) { updateHistory({ conditions: [...(history.conditions || []), { ...newIssue, id: crypto.randomUUID(), status: 'Active' } as Condition] }); setNewIssue({ name: '' }); } }} className="w-fit px-8 py-3 bg-terracotta-600 text-white rounded-2xl text-xs font-black uppercase tracking-widest shadow-xl hover:bg-terracotta-700 active:scale-95 transition-all">Assign Label +</button>
                </div>
              </div>
            </section>
          </div>
        )}

        {currentSection === 'meds' && (
          <div className="space-y-12 animate-in slide-in-from-bottom-4">
            <section className="space-y-10">
              <div className="flex justify-between items-end px-6">
                 <h3 className="text-3xl font-black text-ink-900 tracking-tight">Active Medication Chart</h3>
                 <button onClick={() => setShowCeasedMeds(!showCeasedMeds)} className="text-xs font-black uppercase tracking-widest text-ink-500 hover:text-terracotta-600 underline transition-all">
                   {showCeasedMeds ? 'Hide Archives' : 'View Medication Archive'}
                 </button>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 px-2">
                {filteredMedications.map(m => (
                  <div key={m.id} className="bg-emerald-50/50 p-10 rounded-[3.5rem] border border-emerald-100 relative group shadow-xs hover:shadow-2xl transition-all">
                    <div className="space-y-6">
                      <p className="text-4xl font-black text-emerald-900 tracking-tighter leading-none">{m.name}</p>
                      <div className="bg-white/80 p-6 rounded-[2.5rem] border border-emerald-100 shadow-inner">
                         <p className="text-xs font-black text-emerald-700 uppercase tracking-[0.3em] mb-3">Dose & Frequency</p>
                         <p className="text-3xl font-black text-emerald-950 leading-none">{m.dose}</p>
                         <p className="text-sm font-bold text-emerald-800/70 mt-4 leading-relaxed border-t border-emerald-50 pt-4">{m.instructions || 'Follow specific specialist guidelines.'}</p>
                      </div>
                      <div className="space-y-1 ml-4">
                         <p className="text-xs font-black text-ink-500 uppercase tracking-widest">Clinical Indication</p>
                         <p className="text-base font-black text-emerald-900/60">{m.indication || 'Prophylactic/Routine'}</p>
                      </div>
                    </div>
                  </div>
                ))}
                <div className="bg-ink-50 border-4 border-dashed border-ink-200 p-10 rounded-[3.5rem] space-y-6 flex flex-col justify-center min-h-[350px] group hover:border-emerald-300 transition-all">
                   <div className="space-y-6">
                      <div className="space-y-1">
                        <label htmlFor="medica-medication-name" className="text-xs font-black text-ink-500 uppercase ml-4">Medication Name</label>
                        <input id="medica-medication-name" value={newMed.name} onChange={e => setNewMed({ ...newMed, name: e.target.value })} placeholder="e.g. Salbutamol" className={inputClass} />
                      </div>
                      <div className="space-y-1">
                        <label htmlFor="medica-regime-dose-freq" className="text-xs font-black text-ink-500 uppercase ml-4">Regime (Dose/Freq)</label>
                        <input id="medica-regime-dose-freq" value={newMed.dose} onChange={e => setNewMed({ ...newMed, dose: e.target.value })} placeholder="e.g. 5ml BD (twice daily)" className={inputClass} />
                      </div>
                      <button onClick={addMedication} className="w-full py-5 bg-emerald-700 text-white rounded-4xl font-black uppercase text-xs tracking-widest shadow-xl hover:bg-emerald-800 active:scale-95 transition-all">Authorize Script +</button>
                   </div>
                </div>
              </div>
            </section>
          </div>
        )}

        {currentSection === 'mdt' && (
          <div className="space-y-16 animate-in slide-in-from-bottom-4">
            <section className="space-y-10">
              <div className="flex justify-between items-center px-4">
                <h3 className="text-3xl font-black text-ink-900 tracking-tight">Care Team</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {filteredSpecialists.map(s => (
                    <div key={s.id} className="p-10 rounded-[3.5rem] border-2 bg-white border-ink-100 text-ink-900 shadow-xs transition-all hover:shadow-lg">
                      <div className="space-y-8">
                         <div>
                            <p className="text-4xl font-black tracking-tighter leading-none mb-3 text-ink-900">{s.specialty}</p>
                            <p className="text-xl font-bold text-terracotta-600">{s.name}</p>
                         </div>
                         <div className="flex flex-wrap gap-4 pt-6 border-t border-ink-100">
                            <div className="space-y-1">
                               <p className="text-xs font-black uppercase tracking-widest text-ink-500">Service / Hospital</p>
                               <p className="text-base font-bold leading-none">{s.hospital || 'Private Clinic'}</p>
                            </div>
                         </div>
                      </div>
                    </div>
                ))}
                <div className="bg-ink-50 border-4 border-dashed border-ink-200 p-12 rounded-[4rem] space-y-8 flex flex-col justify-center group hover:border-terracotta-300 transition-all">
                   <h4 className="font-black text-ink-500 uppercase text-xs tracking-widest text-center">Add Specialist</h4>
                   <div className="space-y-5">
                      <input value={newSpecialist.specialty} onChange={e => setNewSpecialist({ ...newSpecialist, specialty: e.target.value })} placeholder="e.g. Neurology" className={inputClass} />
                      <input value={newSpecialist.name} onChange={e => setNewSpecialist({ ...newSpecialist, name: e.target.value })} placeholder="Full Professional Name" className={inputClass} />
                      <button onClick={() => { if(newSpecialist.name) { updateHistory({ specialists: [...history.specialists, { ...newSpecialist, id: crypto.randomUUID(), category: 'Medical' } as SpecialistContact] }); setNewSpecialist({ name: '', specialty: '' }); } }} className="w-full py-5 bg-terracotta-600 text-white rounded-4xl font-black uppercase text-xs tracking-widest shadow-2xl hover:bg-terracotta-700 active:scale-95 transition-all">Add to Care Team +</button>
                   </div>
                </div>
              </div>
            </section>
          </div>
        )}

        {currentSection === 'diagnostics' && (
          <div className="space-y-12 animate-in slide-in-from-bottom-4">
            <section className="space-y-10">
              <div className="flex justify-between items-center px-4">
                <h3 className="text-3xl font-black text-ink-900 tracking-tight">Investigation Results</h3>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 px-2">
                {filteredInvestigations.map(inv => (
                  <div key={inv.id} className="bg-sky-50/50 p-10 rounded-[3.5rem] border border-sky-100 relative group shadow-xs hover:shadow-2xl transition-all">
                    <button aria-label={`Remove ${inv.name || 'result'}`} onClick={() => updateHistory({ investigations: history.investigations?.filter(x => x.id !== inv.id) })} className="absolute top-10 right-10 text-ink-500 hover:text-terracotta-700 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition-opacity p-2">✕</button>
                    <div className="space-y-6">
                      <div className="flex justify-between items-start">
                        <span className="text-4xl"><Icon name="flask" className="w-10 h-10" /></span>
                        <span className="text-xs font-black text-ink-600 uppercase tracking-widest">{inv.date}</span>
                      </div>
                      <p className="text-2xl font-black text-sky-900 leading-none">{inv.name}</p>
                      <div className="bg-white p-6 rounded-2xl border border-sky-100 shadow-inner">
                        <p className="text-sm font-bold text-ink-700 leading-relaxed">"{inv.result}"</p>
                      </div>
                    </div>
                  </div>
                ))}
                <div className="bg-ink-50 border-4 border-dashed border-ink-200 p-10 rounded-[3.5rem] space-y-4">
                   <h4 className="text-xs font-black text-ink-600 uppercase tracking-widest ml-4">Add Lab / Imaging Result</h4>
                   <input value={newInvestigation.name} onChange={e => setNewInvestigation({...newInvestigation, name: e.target.value})} placeholder="Test Name (e.g. FBC, CXR)" className={inputClass} />
                   <input value={newInvestigation.result} onChange={e => setNewInvestigation({...newInvestigation, result: e.target.value})} placeholder="Key Findings" className={inputClass} />
                   <button onClick={addInvestigation} className="w-full py-5 bg-sky-600 text-white rounded-4xl font-black uppercase text-xs tracking-widest shadow-xl">Record Result +</button>
                </div>
              </div>
            </section>
          </div>
        )}

        {currentSection === 'reports' && (
          <div className="space-y-12 animate-in slide-in-from-bottom-4">
            <section className="space-y-10">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 px-4">
                <h3 className="text-3xl font-black text-ink-900 tracking-tight">Specialist Letters</h3>
                <div className="flex flex-wrap gap-3">
                  <button onClick={() => setLetterDraft({ specialist: '', summary: '' })} className="px-8 py-4 min-h-11 bg-white text-terracotta-700 border-2 border-terracotta-200 rounded-4xl font-black text-xs uppercase tracking-widest hover:bg-terracotta-50 transition-all active:scale-95">
                    Add a letter by hand
                  </button>
                  {AI_ENABLED ? (
                    <button onClick={() => reportInputRef.current?.click()} disabled={reportLoading} className="px-8 py-4 min-h-11 bg-terracotta-600 text-white rounded-4xl font-black text-xs uppercase tracking-widest shadow-2xl hover:bg-terracotta-700 transition-all active:scale-95">
                      {reportLoading ? 'Reading the letter...' : 'Read a letter photo with AI'}
                    </button>
                  ) : (
                    <AiOffNotice feature="Reading specialist letters" />
                  )}
                </div>
                <input type="file" ref={reportInputRef} onChange={handleReportUpload} accept="image/*" className="hidden" aria-label="Choose a letter photo to read with AI" />
              </div>
              {letterDraft && (
                <form onSubmit={e => { e.preventDefault(); saveLetterDraft(); }} className="mx-4 p-8 bg-white rounded-4xl border border-ink-200 space-y-5" aria-label="Add a letter by hand">
                  <p className="text-sm font-bold text-ink-700">This stays on your phone. Nothing here is sent to an AI service.</p>
                  <div>
                    <label htmlFor="letter-specialist" className="block text-xs font-black text-ink-600 uppercase tracking-widest mb-2">Who wrote it</label>
                    <input id="letter-specialist" className={inputClass} value={letterDraft.specialist} onChange={e => setLetterDraft({ ...letterDraft, specialist: e.target.value })} />
                  </div>
                  <div>
                    <label htmlFor="letter-summary" className="block text-xs font-black text-ink-600 uppercase tracking-widest mb-2">What the letter says</label>
                    <textarea id="letter-summary" rows={4} className={textAreaClass} value={letterDraft.summary} onChange={e => setLetterDraft({ ...letterDraft, summary: e.target.value })} />
                  </div>
                  {letterDraft.photo && <img src={letterDraft.photo} alt="Photo of the letter" className="max-h-48 rounded-2xl border border-ink-200" />}
                  <div className="flex flex-wrap gap-3">
                    <button type="button" onClick={() => letterPhotoRef.current?.click()} className="px-6 py-3 min-h-11 bg-white text-ink-700 border border-ink-300 rounded-2xl font-black text-xs uppercase tracking-widest">
                      {letterDraft.photo ? 'Change photo' : 'Add a photo'}
                    </button>
                    <button type="submit" className="px-6 py-3 min-h-11 bg-terracotta-600 text-white rounded-2xl font-black text-xs uppercase tracking-widest">Save letter</button>
                    <button type="button" onClick={() => setLetterDraft(null)} className="px-6 py-3 min-h-11 bg-white text-ink-700 border border-ink-300 rounded-2xl font-black text-xs uppercase tracking-widest">Cancel</button>
                  </div>
                  <input type="file" ref={letterPhotoRef} onChange={handleLetterPhoto} accept="image/*" className="hidden" aria-label="Choose a photo of the letter to keep on this device" />
                </form>
              )}
              <div className="space-y-6">
                {filteredReports.map(rep => (
                  <div key={rep.id} className="bg-ink-50 p-10 rounded-[3.5rem] border border-ink-100 flex flex-col md:flex-row gap-10 hover:shadow-md transition-all">
                    <div className="w-full md:w-32 h-44 bg-white rounded-4xl border border-ink-200 flex flex-col items-center justify-center p-4 shadow-inner shrink-0 group relative overflow-hidden">
                       <span className="text-5xl mb-2"><Icon name="mail" className="w-12 h-12" /></span>
                       <p className="text-xs font-black text-ink-600 uppercase tracking-widest">{rep.date}</p>
                       {rep.photoUrl && <img src={rep.photoUrl} className="absolute inset-0 w-full h-full object-cover sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition-opacity" alt="Doc" />}
                    </div>
                    <div className="flex-1 space-y-6">
                      <div>
                        <p className="text-2xl font-black text-ink-800 leading-none">{rep.specialist}</p>
                        <p className="text-xs font-black text-terracotta-600 uppercase tracking-widest mt-2">Professional Synthesis</p>
                      </div>
                      <p className="text-sm font-bold text-ink-600 leading-relaxed border-l-4 border-ink-200 pl-6">{rep.summary}</p>
                      <div className="flex flex-wrap gap-2 pt-4">
                        {rep.actionItems.map((item, i) => (
                           <span key={i} className="px-4 py-1.5 bg-terracotta-50 text-terracotta-600 rounded-xl text-xs font-black uppercase border border-terracotta-100">{item}</span>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {currentSection === 'gear' && (
          <div className="space-y-12 animate-in slide-in-from-bottom-4">
            <section className="space-y-10">
              <h3 className="text-3xl font-black text-ink-900 tracking-tight px-4">Medical Gear & Technology</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8 px-2">
                {filteredDevices.map(d => (
                  <div key={d.id} className="bg-amber-50/50 p-10 rounded-[3.5rem] border border-amber-100 relative group shadow-xs hover:shadow-2xl transition-all">
                    <button aria-label={`Remove ${d.type || 'device'}`} onClick={() => updateHistory({ devices: history.devices.filter(x => x.id !== d.id) })} className="absolute top-10 right-10 text-ink-500 hover:text-terracotta-700 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition-opacity p-2">✕</button>
                    <div className="space-y-6">
                      <div className="flex justify-between items-start">
                        <div className="w-16 h-16 bg-white rounded-2xl flex items-center justify-center text-4xl shadow-xs border border-amber-100"><Icon name="settings" className="w-10 h-10" /></div>
                        <span className="px-3 py-1 bg-emerald-100 text-emerald-700 rounded-lg text-xs font-black uppercase tracking-widest">Active</span>
                      </div>
                      <div>
                        <p className="text-3xl font-black text-amber-950 leading-none">{d.type}</p>
                        <p className="text-lg font-bold text-amber-800/60 mt-2">{d.model || 'Standard OEM'}</p>
                      </div>
                    </div>
                  </div>
                ))}
                <div className="bg-ink-50 border-4 border-dashed border-ink-200 p-10 rounded-[3.5rem] space-y-4">
                   <h4 className="text-xs font-black text-ink-600 uppercase tracking-widest ml-4">Register Medical Technology</h4>
                   <input value={newDevice.type} onChange={e => setNewDevice({...newDevice, type: e.target.value})} placeholder="Device Type (e.g. Pump, Spacer)" className={inputClass} />
                   <input value={newDevice.model} onChange={e => setNewDevice({...newDevice, model: e.target.value})} placeholder="Model / Size" className={inputClass} />
                   <button onClick={addDevice} className="w-full py-5 bg-amber-700 text-white rounded-4xl font-black uppercase text-xs tracking-widest shadow-xl">Add Gear +</button>
                </div>
              </div>
            </section>
          </div>
        )}
      </div>

      <div className="flex justify-center mt-12">
        <button 
          onClick={async () => {
            if (await confirm({ title: 'Delete everything on this device?', message: 'This deletes all children and all records stored in Paeds Pouch on this device. It cannot be undone, so export a backup first if you might want them back.', confirmLabel: 'Delete Everything', danger: true })) {
               await eraseAllData();
            }
          }}
          className="min-h-[44px] px-2 text-xs font-black uppercase tracking-[0.4em] text-ink-500 hover:text-terracotta-700 transition-colors"
        >
          Delete Everything on This Device
        </button>
      </div>
    </div>
  );
};
