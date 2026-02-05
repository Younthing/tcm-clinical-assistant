import React, { useState, useEffect } from 'react';
import { AppState, Patient } from './types';
import { getPatients } from './services/db';
import { PatientList } from './components/PatientList';
import { PatientDetail } from './components/PatientDetail';
import { ConsultationFlow } from './components/ConsultationFlow';
import { DiagnosisView, PrescriptionView, ExperienceView } from './components/DashboardViews';
import { GraphView } from './components/GraphView';
import { SettingsModal } from './components/SettingsModal';

type MainTab = 'patients' | 'diagnosis' | 'prescriptions' | 'experience' | 'graph';

const App: React.FC = () => {
  const [state, setState] = useState<AppState>({
    view: 'dashboard',
    activePatientId: null,
    activeConsultationId: null,
  });

  const [activeTab, setActiveTab] = useState<MainTab>('patients');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [patients, setPatients] = useState<Patient[]>(getPatients());
  
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('theme');
      if (saved) return saved as 'light' | 'dark';
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return 'light';
  });

  useEffect(() => {
    const root = window.document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prev => prev === 'light' ? 'dark' : 'light');
  };

  const refreshPatients = () => {
    setPatients(getPatients());
  };

  const handleSelectPatient = (id: string) => {
    setActiveTab('patients');
    setState({ ...state, view: 'patient_detail', activePatientId: id });
  };

  const handleNavigateToRecord = (patientId: string, recordId: string) => {
    setActiveTab('patients'); 
    setState({ 
      view: 'patient_detail', 
      activePatientId: patientId,
      activeConsultationId: null,
    });
  };

  const handleStartConsultation = () => {
    setState({ ...state, view: 'consultation', activeConsultationId: null });
  };

  const handleBackToDashboard = () => {
    setState({ view: 'dashboard', activePatientId: null, activeConsultationId: null });
    refreshPatients();
  };

  const handleCloseConsultation = () => {
    setState({ ...state, view: 'patient_detail', activeConsultationId: null });
    refreshPatients();
  };

  const activePatient = patients.find(p => p.id === state.activePatientId);
  const isFullScreen = state.view === 'consultation';

  // --- Sidebar Component ---
  const Sidebar = () => (
    <>
      <div 
        className={`fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-[60] transition-opacity duration-300 ${isSidebarOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}
        onClick={() => setIsSidebarOpen(false)}
      />
      
      <div className={`fixed inset-y-0 left-0 w-72 bg-white dark:bg-slate-900 shadow-2xl z-[70] transform transition-transform duration-300 cubic-bezier(0.4, 0, 0.2, 1) flex flex-col ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
         {/* Sidebar Header */}
         <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
           <div className="flex items-center gap-2">
             <div className="w-8 h-8 bg-teal-600 rounded-lg flex items-center justify-center text-white font-bold">桂</div>
             <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100 tracking-tight">桂知喵</h2>
           </div>
           <button onClick={() => setIsSidebarOpen(false)} className="text-slate-400 hover:text-slate-600 p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded">✕</button>
         </div>

         {/* Sidebar Content */}
         <div className="flex-1 p-4 space-y-2">
            <div className="p-4 rounded-xl bg-gradient-to-br from-teal-50 to-white dark:from-slate-800 dark:to-slate-800/50 border border-teal-100 dark:border-slate-700 mb-6 shadow-sm">
               <div className="flex items-center gap-4">
                 <div className="w-14 h-14 rounded-full bg-white dark:bg-slate-700 flex items-center justify-center text-teal-600 dark:text-teal-400 font-bold text-2xl shadow-sm border border-slate-100 dark:border-slate-600">
                    <span className="font-serif">医</span>
                 </div>
                 <div>
                   <div className="font-bold text-slate-800 dark:text-slate-100 text-lg">执业医师</div>
                   <div className="text-xs text-slate-500 font-medium bg-teal-100 dark:bg-teal-900/40 text-teal-700 dark:text-teal-300 px-2 py-0.5 rounded-full inline-block mt-1">主治医师</div>
                 </div>
               </div>
            </div>

            <div className="space-y-1">
                <button
                  onClick={() => {
                    setIsSettingsOpen(true);
                    setIsSidebarOpen(false);
                  }}
                  className="w-full text-left px-4 py-3 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center gap-3 transition-colors font-medium"
                >
                  <svg className="w-5 h-5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                  系统设置
                </button>
                <button className="w-full text-left px-4 py-3 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center gap-3 transition-colors font-medium">
                  <svg className="w-5 h-5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>
                  数据备份
                </button>
            </div>
         </div>

         {/* Theme Toggle */}
         <div className="p-6 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center justify-between bg-slate-50 dark:bg-slate-800 p-3 rounded-xl">
              <span className="text-sm font-semibold text-slate-600 dark:text-slate-300 pl-1">深色模式</span>
              <button 
                onClick={toggleTheme}
                className={`w-12 h-7 rounded-full p-1 transition-colors duration-300 focus:outline-none flex items-center shadow-inner ${theme === 'dark' ? 'bg-teal-600 justify-end' : 'bg-slate-300 justify-start'}`}
              >
                <div className="w-5 h-5 rounded-full bg-white shadow-sm flex items-center justify-center text-[10px] transform transition-transform">
                   {theme === 'dark' ? '🌙' : '☀️'}
                </div>
              </button>
            </div>
         </div>
      </div>
    </>
  );

  const BottomNav = () => (
    <div className="fixed bottom-0 left-0 w-full bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-safe z-40 flex justify-around items-center h-20 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)] px-2">
       {[
         { id: 'patients', label: '病案', icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" /> },
         { id: 'diagnosis', label: '证录', icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" /> },
         { id: 'prescriptions', label: '方录', icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.384-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" /> },
         { id: 'experience', label: '要案', icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" /> },
         { id: 'graph', label: '医络', icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22" /> },
       ].map(item => (
          <button 
            key={item.id}
            onClick={() => {
                setActiveTab(item.id as MainTab);
                if(item.id !== 'patients') {
                    setState(s => ({...s, view: 'dashboard', activePatientId: null}));
                }
            }}
            className={`flex flex-col items-center gap-1.5 px-4 py-2 rounded-xl transition-all duration-300 ${activeTab === item.id ? 'text-teal-600 dark:text-teal-400 bg-teal-50 dark:bg-teal-900/20 transform -translate-y-2 shadow-sm' : 'text-slate-400 dark:text-slate-500 hover:text-slate-600'}`}
          >
             <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">{item.icon}</svg>
             <span className="text-[10px] font-bold tracking-wide">{item.label}</span>
          </button>
       ))}
    </div>
  );

  return (
    <div className={`font-sans transition-colors duration-300 relative overflow-x-hidden bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 ${
      activeTab === 'graph' ? 'h-screen overflow-hidden flex flex-col' : 'min-h-screen pb-24'
    }`}>
      
      {!isFullScreen && (
        <header className="sticky top-0 z-40 bg-white/80 dark:bg-slate-950/80 backdrop-blur-md border-b border-slate-200 dark:border-slate-800/50 px-6 py-4 flex justify-between items-center transition-all duration-300 shrink-0">
            <button onClick={() => setIsSidebarOpen(true)} className="p-2 -ml-2 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M4 6h16M4 12h16M4 18h7" /></svg>
            </button>
            <h1 className="text-xl font-bold text-slate-800 dark:text-slate-100 tracking-tight">
                {activeTab === 'patients' && '病案管理'}
                {activeTab === 'diagnosis' && '证录'}
                {activeTab === 'prescriptions' && '方录'}
                {activeTab === 'experience' && '要案'}
                {activeTab === 'graph' && '医络'}
            </h1>
            <div className="w-10"></div>
        </header>
      )}

      <Sidebar />
      <SettingsModal open={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} />
      
      <main className={`w-full ${activeTab === 'graph' ? 'flex-1 relative' : 'max-w-6xl mx-auto'}`}>
         <div className={activeTab === 'patients' ? 'block' : 'hidden'}>
            {state.view === 'dashboard' && (
                <PatientList 
                    patients={patients} 
                    onSelectPatient={handleSelectPatient} 
                    onRefresh={refreshPatients}
                />
            )}
            {state.view === 'patient_detail' && activePatient && (
                <PatientDetail 
                    patient={activePatient}
                    onBack={handleBackToDashboard}
                    onStartConsultation={handleStartConsultation}
                />
            )}
         </div>

         {activeTab === 'diagnosis' && <DiagnosisView onNavigateToRecord={handleNavigateToRecord} />}
         {activeTab === 'prescriptions' && <PrescriptionView onNavigateToRecord={handleNavigateToRecord} />}
         {activeTab === 'experience' && <ExperienceView onNavigateToRecord={handleNavigateToRecord} />}
         {activeTab === 'graph' && <GraphView />}
      </main>

      {state.view === 'consultation' && activePatient && (
        <div className="fixed inset-0 z-[100] animate-fade-in">
            <ConsultationFlow
                patient={activePatient}
                recordId={state.activeConsultationId}
                onClose={handleCloseConsultation}
            />
        </div>
      )}

      {!isFullScreen && <BottomNav />}
    </div>
  );
};

export default App;
