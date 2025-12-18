import React, { useMemo } from 'react';
import { ConsultationRecord, Patient } from '../types';
import { getAllRecords, getPatients } from '../services/db';

interface ViewProps {
  onNavigateToRecord: (patientId: string, recordId: string) => void;
}

const usePatientMap = () => {
  const patients = getPatients();
  return useMemo(() => {
    const map: Record<string, string> = {};
    patients.forEach(p => map[p.id] = p.name);
    return map;
  }, []);
};

export const DiagnosisView: React.FC<ViewProps> = ({ onNavigateToRecord }) => {
  const records = getAllRecords().filter(r => r.status === 'completed' && r.selectedSyndrome);
  const patientMap = usePatientMap();

  const grouped: Record<string, ConsultationRecord[]> = useMemo(() => {
    const groups: Record<string, ConsultationRecord[]> = {};
    records.forEach(r => {
      const name = r.selectedSyndrome?.name || '未知证型';
      if (!groups[name]) groups[name] = [];
      groups[name].push(r);
    });
    return groups;
  }, [records]);

  return (
    <div className="p-4 sm:p-8 animate-fade-in-up pb-24">
      <header className="mb-8">
        <h1 className="text-3xl font-bold text-slate-900 dark:text-white mb-2">辨证知识库</h1>
        <p className="text-slate-500 dark:text-slate-400 text-sm">系统自动聚合的历史证型案例</p>
      </header>

      {Object.keys(grouped).length === 0 ? (
        <div className="text-center text-slate-400 py-20 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-700">暂无数据</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {Object.entries(grouped).map(([syndrome, groupRecords]) => (
            <div key={syndrome} className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 overflow-hidden group hover:shadow-md transition-shadow">
              <div className="bg-amber-50 dark:bg-amber-900/20 px-5 py-4 border-b border-amber-100 dark:border-amber-800/30 flex justify-between items-center">
                <h3 className="font-bold text-amber-900 dark:text-amber-400 text-lg">{syndrome}</h3>
                <span className="text-xs bg-white dark:bg-slate-800 px-2 py-1 rounded-md text-amber-700 dark:text-amber-400 font-bold shadow-sm border border-amber-100 dark:border-amber-800/30">
                  {groupRecords.length} 例
                </span>
              </div>
              <div className="max-h-[300px] overflow-y-auto">
                {groupRecords.map(r => (
                  <div 
                    key={r.id} 
                    onClick={() => onNavigateToRecord(r.patientId, r.id)}
                    className="p-4 hover:bg-slate-50 dark:hover:bg-slate-700/50 cursor-pointer transition-colors border-b last:border-0 border-slate-50 dark:border-slate-700/50"
                  >
                    <div className="flex justify-between text-sm mb-1.5">
                      <span className="font-bold text-slate-700 dark:text-slate-200">{patientMap[r.patientId] || '未知患者'}</span>
                      <span className="text-slate-400 text-xs">{new Date(r.date).toLocaleDateString()}</span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                      {r.structured?.chief_complaint || r.rawInput}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const PrescriptionView: React.FC<ViewProps> = ({ onNavigateToRecord }) => {
  const records = getAllRecords().filter(r => r.status === 'completed' && r.prescription);
  const patientMap = usePatientMap();

  const grouped: Record<string, ConsultationRecord[]> = useMemo(() => {
    const groups: Record<string, ConsultationRecord[]> = {};
    records.forEach(r => {
      const name = r.prescription?.formula_name || '未命名方剂';
      if (!groups[name]) groups[name] = [];
      groups[name].push(r);
    });
    return groups;
  }, [records]);

  return (
    <div className="p-4 sm:p-8 animate-fade-in-up pb-24">
       <header className="mb-8">
        <h1 className="text-3xl font-bold text-slate-900 dark:text-white mb-2">方药库</h1>
        <p className="text-slate-500 dark:text-slate-400 text-sm">历史处方应用与临证加减记录</p>
      </header>

      {Object.keys(grouped).length === 0 ? (
        <div className="text-center text-slate-400 py-20 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-700">暂无数据</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {Object.entries(grouped).map(([formula, groupRecords]) => (
            <div key={formula} className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 p-5 hover:shadow-md transition-shadow">
               <div className="flex justify-between items-center mb-4 pb-3 border-b border-slate-50 dark:border-slate-700">
                 <h3 className="font-serif font-bold text-xl text-slate-800 dark:text-slate-100">{formula}</h3>
                 <span className="text-xs font-medium text-slate-400 bg-slate-100 dark:bg-slate-700 px-2 py-1 rounded">使用 {groupRecords.length} 次</span>
               </div>
               
               <div className="text-xs text-slate-600 dark:text-slate-300 mb-4 bg-slate-50 dark:bg-slate-900/50 p-3 rounded-xl border border-slate-100 dark:border-slate-700/50 leading-relaxed">
                  <span className="font-bold text-slate-400 block mb-1">参考组成</span>
                  <span className="font-serif">{groupRecords[0].prescription?.herbs.map(h => h.name).join(' ')}</span>
               </div>

               <div className="space-y-2 max-h-[200px] overflow-y-auto">
                 {groupRecords.map(r => (
                   <div 
                      key={r.id}
                      onClick={() => onNavigateToRecord(r.patientId, r.id)}
                      className="text-sm flex justify-between items-center p-3 rounded-lg hover:bg-teal-50 dark:hover:bg-teal-900/20 cursor-pointer group transition-colors"
                   >
                     <div className="flex-1 min-w-0 mr-2">
                        <div className="flex items-center gap-2 mb-0.5">
                            <span className="font-bold text-teal-700 dark:text-teal-400 text-sm">{patientMap[r.patientId]}</span>
                            <span className="text-xs text-slate-400 scale-90">{new Date(r.date).toLocaleDateString()}</span>
                        </div>
                        {r.prescription?.modification_note ? (
                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                加减：{r.prescription.modification_note}
                            </p>
                        ) : (
                            <p className="text-xs text-slate-400 italic">原方应用</p>
                        )}
                     </div>
                     <svg className="w-4 h-4 text-slate-300 group-hover:text-teal-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
                   </div>
                 ))}
               </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const ExperienceView: React.FC<ViewProps> = ({ onNavigateToRecord }) => {
  const records = getAllRecords().filter(r => 
    r.status === 'completed' && 
    r.feedback && 
    (r.feedback.curative_effect === 'effective' || r.feedback.curative_effect === 'cured')
  );
  const patientMap = usePatientMap();

  return (
    <div className="p-4 sm:p-8 animate-fade-in-up pb-24">
      <header className="mb-8">
        <h1 className="text-3xl font-bold text-slate-900 dark:text-white mb-2">临证医案</h1>
        <p className="text-slate-500 dark:text-slate-400 text-sm">收录疗效显著的精选病历</p>
      </header>

      {records.length === 0 ? (
        <div className="text-center py-20 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-700">
            <div className="w-16 h-16 bg-slate-100 dark:bg-slate-700 rounded-full flex items-center justify-center mx-auto mb-4 text-slate-300">
                <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" /></svg>
            </div>
            <p className="text-slate-400 text-sm">暂无精选医案，请在病历中添加疗效反馈。</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {records.map(r => (
                <div 
                    key={r.id}
                    onClick={() => onNavigateToRecord(r.patientId, r.id)}
                    className="bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-700 hover:shadow-xl hover:-translate-y-1 transition-all cursor-pointer relative overflow-hidden group"
                >
                    <div className={`absolute top-0 right-0 px-4 py-1.5 rounded-bl-xl text-xs font-bold text-white shadow-sm
                        ${r.feedback?.curative_effect === 'cured' ? 'bg-green-500' : 'bg-teal-500'}`}>
                        {r.feedback?.curative_effect === 'cured' ? '痊愈' : '显效'}
                    </div>

                    <div className="mb-5">
                        <div className="flex items-center gap-2 mb-1">
                            <span className="font-bold text-xl text-slate-800 dark:text-slate-100">{patientMap[r.patientId]}</span>
                            <span className="text-sm text-slate-400 border-l border-slate-200 dark:border-slate-600 pl-2 ml-1">{new Date(r.date).toLocaleDateString()}</span>
                        </div>
                        <div className="text-sm font-bold text-amber-600 dark:text-amber-500 flex items-center gap-2 mt-2">
                            <span className="px-2 py-0.5 bg-amber-50 dark:bg-amber-900/20 rounded border border-amber-100 dark:border-amber-800/30">{r.selectedSyndrome?.name}</span>
                            <span className="text-slate-300">/</span>
                            <span className="font-serif">{r.prescription?.formula_name}</span>
                        </div>
                    </div>

                    <div className="bg-slate-50 dark:bg-slate-900/50 p-4 rounded-xl text-sm space-y-3 border border-slate-50 dark:border-slate-800">
                        {r.feedback?.patient_feedback && (
                            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                                <span className="text-slate-400 font-bold mr-2 uppercase text-xs">患</span>
                                {r.feedback.patient_feedback}
                            </p>
                        )}
                        {r.feedback?.doctor_reflection && (
                             <div className="pt-3 mt-1 border-t border-slate-200 dark:border-slate-700 border-dashed">
                                <p className="text-slate-600 dark:text-slate-300 italic leading-relaxed">
                                    <span className="text-slate-400 font-bold mr-2 uppercase text-xs">按</span>
                                    {r.feedback.doctor_reflection}
                                </p>
                             </div>
                        )}
                    </div>
                </div>
            ))}
        </div>
      )}
    </div>
  );
};