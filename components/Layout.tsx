
import React, { useState, useEffect } from 'react';
import { ViewType } from '../types';
import { useNavigation } from '../context/NavigationContext';
import { useEnvironment } from '../context/EnvironmentContext';
import { useChildProfile } from '../context/ChildProfileContext';
import { ChildSwitcher } from './ChildSwitcher';
import { Logo } from './Logo';
import { Icon, IconName } from './Icon';
import { MOMENTS_ENABLED } from '../config/features';

interface LayoutProps {
  children: React.ReactNode;
  activeView: ViewType;
  onNavigate: (view: ViewType) => void;
}

export const Layout: React.FC<LayoutProps> = ({ children, activeView, onNavigate }) => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { mode } = useEnvironment();
  const { childProfile } = useChildProfile();

  const groups = [
    {
      title: 'Today',
      color: 'text-terracotta-700',
      bgColor: 'bg-terracotta-50',
      items: [
        { id: 'symptoms', label: 'When to Get Help', icon: 'help' as IconName, highContrast: true },
        { id: 'sickday', label: 'Sick Day Plan', icon: 'alert' as IconName, highContrast: true },
        { id: 'dosage', label: 'Medicines', icon: 'pill' as IconName },
        { id: 'acutelogs', label: 'Sick Day Log', icon: 'chart' as IconName },
        { id: 'appointments', label: 'Appointments', icon: 'calendar' as IconName },
      ]
    },
    {
      title: 'Records',
      color: 'text-terracotta-700',
      bgColor: 'bg-terracotta-50',
      items: [
        { id: 'profile', label: 'Health Overview', icon: 'overview' as IconName },
        { id: 'history', label: 'Medical History', icon: 'clock' as IconName },
        { id: 'familyhistory', label: 'Family History', icon: 'family' as IconName },
        { id: 'devices', label: 'Medical Equipment', icon: 'monitor' as IconName },
        { id: 'diagnostics', label: 'Test Results', icon: 'flask' as IconName },
        { id: 'reports', label: 'Letters', icon: 'mail' as IconName },
        { id: 'summary', label: 'Summary for Doctor', icon: 'printer' as IconName },
        { id: 'handover', label: 'Handover Summary', icon: 'file' as IconName },
      ]
    },
    {
      title: 'Growth & Development',
      color: 'text-sky-700',
      bgColor: 'bg-sky-50',
      items: [
        { id: 'growth', label: 'Growth Charts', icon: 'ruler' as IconName },
        { id: 'vaccines', label: 'Vaccines', icon: 'syringe' as IconName },
        { id: 'redbook', label: 'Red Book', icon: 'book' as IconName },
        { id: 'milestones', label: 'Milestones', icon: 'star' as IconName },
        // Prototype keepsake album: only in builds with VITE_ENABLE_MOMENTS=true.
        ...(MOMENTS_ENABLED ? [{ id: 'moments' as ViewType, label: 'Moments', icon: 'camera' as IconName }] : []),
        { id: 'developmental', label: 'Developmental History', icon: 'footprints' as IconName },
        { id: 'screening', label: 'Conversation Starters', icon: 'chat' as IconName },
      ]
    },
    {
      title: 'Support',
      color: 'text-amber-800',
      bgColor: 'bg-amber-50',
      items: [
        { id: 'parenting', label: 'Parenting Hub', icon: 'sun' as IconName },
        { id: 'bonding', label: 'Bonding Journal', icon: 'heart' as IconName },
        { id: 'stories', label: 'Calm Stories', icon: 'moon' as IconName },
      ]
    },
    {
      title: 'Settings & Safety',
      color: 'text-ink-700',
      bgColor: 'bg-ink-100',
      items: [
        { id: 'setup', label: 'Children', icon: 'child' as IconName },
        { id: 'ethics', label: 'Privacy, Backup & Lock', icon: 'shield' as IconName },
        { id: 'governance', label: 'Activity Log', icon: 'folder' as IconName },
      ]
    }
  ];

  const bottomNavItems: { id: ViewType; label: string; icon: IconName }[] = [
    { id: 'dashboard', label: 'Home', icon: 'home' as IconName },
    { id: 'symptoms', label: 'Get Help', icon: 'help' as IconName },
    { id: 'sickday', label: 'Sick Plan', icon: 'alert' as IconName },
    { id: 'dosage', label: 'Medicines', icon: 'pill' as IconName },
  ];

  const screenTitles: Partial<Record<ViewType, string>> = {
    dashboard: 'Home',
    setup: 'Child Profile',
    privacy: 'Privacy Policy',
    terms: 'Terms of Use',
    medications: 'Medications',
    careteam: 'Care Team',
    ...Object.fromEntries(groups.flatMap(g => g.items.map(i => [i.id, i.label]))),
  };
  const currentTitle = screenTitles[activeView] || 'Paeds Pouch';
  const isOnBottomTab = bottomNavItems.some(item => item.id === activeView);

  const handleNav = (view: ViewType) => {
    onNavigate(view);
    setIsMobileMenuOpen(false);
  };

  // While the phone menu is open: stop the page behind it scrolling, close it
  // with Escape, and close it if the back gesture changes screen.
  useEffect(() => {
    if (!isMobileMenuOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const close = () => setIsMobileMenuOpen(false);
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    window.addEventListener('popstate', close);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('popstate', close);
    };
  }, [isMobileMenuOpen]);

  const NavContent = () => (
    <div className="flex flex-col h-full justify-between pb-8 pt-4">
      <div className="space-y-8">
        <button
          type="button"
          aria-label="Paeds Pouch home"
          className="flex items-center gap-3 mb-4 px-4 min-h-[44px] cursor-pointer group text-left"
          onClick={() => handleNav('dashboard')}
        >
          <span aria-hidden="true" className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform border-2 border-terracotta-100"><Logo className="w-9 h-9" /></span>
          <span>
            <span className="block font-display text-xl font-black text-ink-800 tracking-tighter leading-none">Paeds Pouch</span>
            <span className="block text-xs font-black text-ink-600 uppercase tracking-widest mt-1">Child health records</span>
          </span>
        </button>

        <ChildSwitcher className="px-2" />

        <div className="space-y-8 pb-10">
          {groups.map((group) => (
            <div key={group.title} className="space-y-2">
              <h3 className={`text-xs font-black ${group.color} uppercase tracking-[0.2em] px-5 flex items-center gap-2`}>
                {group.title}
              </h3>
              <div className="flex flex-col gap-1 px-2">
                {group.items.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => handleNav(item.id as ViewType)}
                    aria-current={activeView === item.id ? 'page' : undefined}
                    className={`flex items-center gap-4 px-5 py-2.5 rounded-2xl transition-all border-2 ${
                      activeView === item.id 
                        ? `${group.bgColor} ${group.color} font-black border-white shadow-lg` 
                        : 'text-ink-700 hover:bg-ink-50 border-transparent'
                    }`}
                  >
                    <Icon name={item.icon} className={`w-5 h-5 ${item.highContrast && activeView !== item.id ? 'text-terracotta-700' : ''}`} />
                    <span className="whitespace-nowrap text-xs font-black tracking-tight">{item.label}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-8 pt-6 border-t border-ink-100 px-4">
        <div className="flex justify-center gap-4 text-sm font-bold text-ink-600">
          <button onClick={() => handleNav('privacy')} className="underline">Privacy</button>
          <button onClick={() => handleNav('terms')} className="underline">Terms</button>
        </div>
      </div>
    </div>
  );

  return (
    <div className={`min-h-screen print:min-h-0 flex flex-col md:flex-row bg-cream print:bg-white`}>
      <header className="md:hidden print:hidden flex items-center justify-between gap-3 px-4 py-3 bg-white border-b border-ink-200 sticky top-0 z-50 shadow-xs">
        <button onClick={() => handleNav('dashboard')} aria-label="Paeds Pouch home" className="flex items-center gap-3 min-w-0 min-h-[44px]">
          <span aria-hidden="true" className="w-10 h-10 shrink-0 bg-white rounded-xl flex items-center justify-center shadow-md border border-terracotta-100"><Logo className="w-8 h-8" /></span>
          <span className="min-w-0 text-left">
            <span className="block text-xs font-black text-terracotta-600 uppercase tracking-widest leading-none truncate">{childProfile ? `Paeds Pouch · ${childProfile.name}` : 'Paeds Pouch'}</span>
            <span className="block text-lg font-black text-ink-800 tracking-tight truncate">{currentTitle}</span>
          </span>
        </button>
        <button onClick={() => setIsMobileMenuOpen(true)} aria-label="Open menu" className="w-12 h-12 shrink-0 flex items-center justify-center bg-ink-50 rounded-2xl text-ink-700 border border-ink-200"><Icon name="menu" /></button>
      </header>

      {isMobileMenuOpen && (
        <div role="dialog" aria-modal="true" aria-label="All sections" className="md:hidden fixed inset-0 z-60 bg-ink-50 overflow-y-auto overscroll-contain">
          <div className="sticky top-0 z-10 flex items-center justify-between px-4 py-3 bg-white border-b border-ink-200">
            <h2 className="text-lg font-black text-ink-800">All sections</h2>
            <button onClick={() => setIsMobileMenuOpen(false)} aria-label="Close menu" className="w-12 h-12 rounded-2xl bg-ink-100 flex items-center justify-center text-ink-700"><Icon name="close" /></button>
          </div>
          <div className="px-4 pt-4 pb-[calc(2rem+env(safe-area-inset-bottom))] space-y-6">
            <ChildSwitcher onNavigate={() => setIsMobileMenuOpen(false)} />
            {groups.map(group => (
              <section key={group.title} className="space-y-2">
                <h3 className={`text-xs font-black ${group.color} uppercase tracking-widest px-1`}>{group.title}</h3>
                <div className="grid grid-cols-2 gap-2">
                  {group.items.map(item => (
                    <button
                      key={item.id}
                      onClick={() => handleNav(item.id as ViewType)}
                      aria-current={activeView === item.id ? 'page' : undefined}
                      className={`min-h-[64px] flex items-center gap-3 px-3 py-3 rounded-2xl border-2 text-left transition-colors ${
                        activeView === item.id ? `${group.bgColor} ${group.color} border-current` : 'bg-white border-ink-200 text-ink-700 active:bg-ink-100'
                      }`}
                    >
                      <Icon name={item.icon} className={`w-6 h-6 ${activeView === item.id ? '' : 'text-terracotta-700'}`} />
                      <span className="text-sm font-black leading-tight">{item.label}</span>
                    </button>
                  ))}
                </div>
              </section>
            ))}
            <div className="flex justify-center gap-6 text-sm font-bold text-ink-600">
              <button onClick={() => handleNav('privacy')} className="underline min-h-[44px]">Privacy Policy</button>
              <button onClick={() => handleNav('terms')} className="underline min-h-[44px]">Terms of Use</button>
            </div>
          </div>
        </div>
      )}

      <nav aria-label="Sections" className="hidden md:flex print:hidden w-72 bg-white border-r border-ink-200 p-4 sticky top-0 h-screen flex-col justify-between overflow-y-auto no-scrollbar shadow-2xl z-50">
        <NavContent />
      </nav>

      <main className="flex-1 p-4 sm:p-6 md:p-10 lg:p-12 print:p-0 overflow-y-auto">
        <div className="max-w-5xl mx-auto pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-24 print:pb-0">{children}</div>
      </main>

      <nav aria-label="Main" className="md:hidden print:hidden fixed bottom-0 left-0 right-0 z-50 bg-white border-t border-ink-200 shadow-[0_-4px_20px_-8px_rgba(0,0,0,0.12)] pb-[env(safe-area-inset-bottom)]">
        <div className="grid grid-cols-5 gap-1 px-2 py-1.5">
          {bottomNavItems.map(item => {
            const isActive = activeView === item.id && !isMobileMenuOpen;
            return (
              <button
                key={item.id}
                onClick={() => handleNav(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`min-h-[56px] flex flex-col items-center justify-center gap-0.5 rounded-2xl transition-colors ${isActive ? 'bg-terracotta-50 text-terracotta-700' : 'text-ink-600 active:bg-ink-100'}`}
              >
                <Icon name={item.icon} className="w-6 h-6" />
                <span className="text-xs font-black">{item.label}</span>
              </button>
            );
          })}
          <button
            onClick={() => setIsMobileMenuOpen(true)}
            aria-label="More sections"
            className={`min-h-[56px] flex flex-col items-center justify-center gap-0.5 rounded-2xl transition-colors ${isMobileMenuOpen || !isOnBottomTab ? 'bg-terracotta-50 text-terracotta-700' : 'text-ink-600 active:bg-ink-100'}`}
          >
            <Icon name="menu" className="w-6 h-6" />
            <span className="text-xs font-black">More</span>
          </button>
        </div>
      </nav>
    </div>
  );
};
