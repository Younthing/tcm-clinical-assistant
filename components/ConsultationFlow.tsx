import React, { useState, useEffect, useRef } from 'react';
import { ConsultationRecord, Patient, StructuredRecord, SyndromeCandidate, Prescription, Herb } from '../types';
import { structureMedicalRecord, suggestSyndromes, generatePrescription } from '../services/geminiService';
import { saveRecord, savePatient, getRecordsByPatientId, getRecordById, generateId } from '../services/db';

interface Props {
  patient: Patient;
  recordId: string | null;
  onClose: () => void;
}

type Phase = 'listening' | 'review';

declare global {
  interface Window {
    SpeechRecognition: any;
    webkitSpeechRecognition: any;
  }
}

const LoadingSkeleton: React.FC<{ lines?: number; height?: string }> = ({ lines = 3, height = 'h-4' }) => (
  <div className="animate-pulse space-y-3 w-full">
      {[...Array(lines)].map((_, i) => (
          <div key={i} className={`${height} bg-slate-200 dark:bg-slate-700 rounded-lg w-${i === lines - 1 ? '2/3' : 'full'}`}></div>
      ))}
  </div>
);

export const ConsultationFlow: React.FC<Props> = ({ patient, recordId, onClose }) => {
  const [phase, setPhase] = useState<Phase>('listening');
  
  // Data State
  const [currentRecordId, setCurrentRecordId] = useState<string>(recordId || generateId());
  const [rawInput, setRawInput] = useState('');
  const [structured, setStructured] = useState<StructuredRecord | null>(null);
  const [candidates, setCandidates] = useState<SyndromeCandidate[]>([]);
  const [selectedSyndrome, setSelectedSyndrome] = useState<SyndromeCandidate | null>(null);
  const [prescription, setPrescription] = useState<Prescription | null>(null);
  
  // Progressive Loading States
  const [analyzingStructure, setAnalyzingStructure] = useState(false);
  const [analyzingSyndrome, setAnalyzingSyndrome] = useState(false);
  const [analyzingPrescription, setAnalyzingPrescription] = useState(false);

  // History Context State
  const [historyRecords, setHistoryRecords] = useState<ConsultationRecord[]>([]);
  const [showHistory, setShowHistory] = useState(false);

  // UI State
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'unsaved'>('saved');
  const [isListening, setIsListening] = useState(false);
  const [copied, setCopied] = useState(false);
  
  const recognitionRef = useRef<any>(null);
  const lastHerbRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (recordId) {
      const existing = getRecordById(recordId);
      if (existing) {
        restoreState(existing);
        if (existing.status === 'completed') setPhase('review');
      }
    } else {
      const records = getRecordsByPatientId(patient.id);
      const draft = records.find(r => r.status === 'draft');
      if (draft) {
        setCurrentRecordId(draft.id);
        restoreState(draft);
      }
    }
    const allRecords = getRecordsByPatientId(patient.id);
    const completedHistory = allRecords.filter(r => r.status === 'completed' && r.id !== recordId);
    setHistoryRecords(completedHistory);
  }, []);

  useEffect(() => {
    if (prescription && lastHerbRef.current) {
        lastHerbRef.current.focus();
    }
  }, [prescription?.herbs.length]);

  const restoreState = (record: ConsultationRecord) => {
    setRawInput(record.rawInput || '');
    if (record.structured) setStructured(record.structured);
    if (record.selectedSyndrome) setSelectedSyndrome(record.selectedSyndrome);
    if (record.prescription) setPrescription(record.prescription);
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      if (rawInput || structured) {
        saveDraft();
      }
    }, 2000);
    return () => clearTimeout(timer);
  }, [rawInput, structured, selectedSyndrome, prescription]);

  const saveDraft = () => {
    setSaveStatus('saving');
    const record: ConsultationRecord = {
      id: currentRecordId,
      patientId: patient.id,
      date: Date.now(),
      status: 'draft',
      rawInput,
      structured: structured || undefined,
      selectedSyndrome: selectedSyndrome || undefined,
      prescription: prescription || undefined,
    };
    saveRecord(record);
    setTimeout(() => setSaveStatus('saved'), 800);
  };

  const handleStructuredChange = (field: keyof StructuredRecord, value: string) => {
    if (!structured) return;
    setStructured({ ...structured, [field]: value });
  };

  const handleStructuredArrayChange = (field: 'symptoms' | 'medical_history', value: string) => {
      if (!structured) return;
      const list = value.split(/[,，\s\n]+/).filter(item => item.trim() !== '');
      setStructured({ ...structured, [field]: list });
  };

  const handlePrescriptionChange = (field: keyof Prescription, value: any) => {
    if (!prescription) return;
    setPrescription({ ...prescription, [field]: value });
  };

  const handleHerbChange = (index: number, field: keyof Herb, value: string) => {
    if (!prescription) return;
    const newHerbs = [...prescription.herbs];
    newHerbs[index] = { ...newHerbs[index], [field]: value };
    setPrescription({ ...prescription, herbs: newHerbs });
  };

  const addHerb = () => {
    if (!prescription) return;
    setPrescription({
      ...prescription,
      herbs: [...prescription.herbs, { name: '', dose: '', function: '' }]
    });
  };

  const removeHerb = (index: number) => {
    if (!prescription) return;
    const newHerbs = prescription.herbs.filter((_, i) => i !== index);
    setPrescription({ ...prescription, herbs: newHerbs });
  };
  
  const handleHerbKeyDown = (e: React.KeyboardEvent, index: number, field: keyof Herb) => {
      if (e.key === 'Enter' && field === 'dose') {
          e.preventDefault();
          addHerb();
      }
  };

  const copyPrescriptionToClipboard = () => {
      if (!prescription) return;
      const text = `${prescription.formula_name}\n${prescription.treatment_principle}\n\n${prescription.herbs.map(h => `${h.name} ${h.dose}`).join('，')}\n\n${prescription.modification_note || ''}`;
      navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
  };

  const toggleListening = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return alert("Browser not supported");

    const recognition = new SpeechRecognition();
    recognition.lang = 'zh-CN';
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.onstart = () => setIsListening(true);
    recognition.onend = () => setIsListening(false);
    recognition.onresult = (event: any) => {
      let finalTranscript = '';
      for (let i = event.resultIndex; i < event.results.length; ++i) {
        if (event.results[i].isFinal) finalTranscript += event.results[i][0].transcript;
      }
      if (finalTranscript) {
        setRawInput(prev => {
          const spacer = prev && !prev.endsWith('，') && !prev.endsWith('。') ? '，' : '';
          return prev + spacer + finalTranscript;
        });
      }
    };
    recognitionRef.current = recognition;
    recognition.start();
  };

  const handleAnalyzeAll = async () => {
    if (!rawInput.trim()) return;
    setPhase('review');
    setStructured(null);
    setCandidates([]);
    setSelectedSyndrome(null);
    setPrescription(null);

    try {
      setAnalyzingStructure(true);
      const structRes = await structureMedicalRecord(rawInput);
      setStructured(structRes);
      setAnalyzingStructure(false);

      setAnalyzingSyndrome(true);
      const syndRes = await suggestSyndromes(structRes);
      setCandidates(syndRes);
      
      const topCandidate = syndRes.length > 0 ? syndRes[0] : null;
      setSelectedSyndrome(topCandidate);
      setAnalyzingSyndrome(false);

      if (topCandidate) {
        setAnalyzingPrescription(true);
        const presRes = await generatePrescription(topCandidate, structRes);
        setPrescription(presRes);
        setAnalyzingPrescription(false);
      }

    } catch (e) {
      console.error(e);
      alert("智能分析过程中遇到错误，请检查网络或重试");
      setAnalyzingStructure(false);
      setAnalyzingSyndrome(false);
      setAnalyzingPrescription(false);
    }
  };

  const handleConfirmAndArchive = async () => {
    if (!structured) return;
    const finalSyndrome = selectedSyndrome || { name: '未确诊', confidence: 0, reasoning: '用户强制归档' };
    const finalPrescription = prescription || { formula_name: '暂无', herbs: [], treatment_principle: '', confirmed: true, version: 1 };

    try {
      const record: ConsultationRecord = {
        id: currentRecordId,
        patientId: patient.id,
        date: Date.now(),
        status: 'completed',
        rawInput,
        structured,
        selectedSyndrome: finalSyndrome,
        prescription: {...finalPrescription, confirmed: true},
      };

      if (!patient.constitutionTags.includes(finalSyndrome.name) && finalSyndrome.name !== '未确诊') {
        const updatedPatient = {...patient, constitutionTags: [...patient.constitutionTags, finalSyndrome.name]};
        savePatient(updatedPatient);
      }

      saveRecord(record);
      onClose();
    } catch(e) {
      console.error(e);
    }
  };

  // --- Render Components ---

  const HistorySidebar = () => (
    <div className={`fixed inset-y-0 right-0 w-80 bg-white dark:bg-slate-900 shadow-2xl transform transition-transform duration-300 z-50 border-l border-slate-200 dark:border-slate-800 ${showHistory ? 'translate-x-0' : 'translate-x-full'}`}>
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-slate-50/50 dark:bg-slate-900/50 backdrop-blur">
            <h3 className="font-bold text-slate-800 dark:text-slate-100">历史病历参考</h3>
            <button onClick={() => setShowHistory(false)} className="text-slate-400 hover:text-slate-600">✕</button>
        </div>
        <div className="p-4 space-y-4 overflow-y-auto h-[calc(100%-60px)]">
            {historyRecords.length === 0 ? (
                <div className="text-center text-slate-400 mt-10 text-sm">暂无历史记录</div>
            ) : (
                historyRecords.map(rec => (
                    <div key={rec.id} className="border border-slate-100 dark:border-slate-700 rounded-xl p-3 text-sm hover:shadow-md transition-shadow bg-slate-50 dark:bg-slate-800/50">
                        <div className="flex justify-between text-slate-400 dark:text-slate-500 mb-2 text-xs">
                            <span>{new Date(rec.date).toLocaleDateString()}</span>
                            <span className="font-bold text-teal-600 dark:text-teal-400">{rec.selectedSyndrome?.name}</span>
                        </div>
                        <div className="mb-2">
                             <p className="text-slate-700 dark:text-slate-300 line-clamp-2 text-xs">{rec.structured?.chief_complaint}</p>
                        </div>
                        {rec.prescription && (
                            <div className="bg-white dark:bg-slate-800 p-2 rounded border border-slate-100 dark:border-slate-700">
                                <span className="text-[10px] font-bold text-slate-400 block mb-1">处方: {rec.prescription.formula_name}</span>
                                <p className="text-slate-600 dark:text-slate-400 text-xs leading-relaxed">
                                    {rec.prescription.herbs.map(h => h.name).join(' ')}
                                </p>
                            </div>
                        )}
                    </div>
                ))
            )}
        </div>
    </div>
  );

  const renderListening = () => (
    <div className="h-full flex flex-col max-w-4xl mx-auto py-4 sm:py-6">
      <div className="flex-none mb-6 text-center">
             <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100 mb-2">
                {isListening ? '正在聆听...' : '诊疗录入'}
             </h2>
             <p className="text-slate-500 dark:text-slate-400 text-sm">
                语音自动转文字，亦可手动编辑草稿
             </p>
      </div>

      <div className="flex-1 relative mb-6 group min-h-0">
        <textarea 
          className={`w-full h-full p-6 text-lg leading-relaxed rounded-3xl resize-none outline-none transition-all duration-300 shadow-sm
            ${isListening 
              ? 'bg-red-50/50 dark:bg-red-900/10 border-2 border-red-100 dark:border-red-900/30 text-slate-800 dark:text-slate-100' 
              : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 focus:border-teal-500/50'}`}
          placeholder="在此处输入主诉、现病史等信息..."
          value={rawInput}
          onChange={(e) => setRawInput(e.target.value)}
        />
        {saveStatus === 'saving' && (
             <div className="absolute bottom-6 right-6 flex items-center gap-2 text-xs text-slate-400 bg-white/90 px-3 py-1 rounded-full shadow-sm">
                 <div className="w-2 h-2 bg-teal-500 rounded-full animate-bounce"></div> 保存中
             </div>
        )}
      </div>

      <div className="flex-none flex items-center gap-3 sm:gap-4">
         <button 
            onClick={toggleListening} 
            className={`flex-none w-14 h-14 sm:w-16 sm:h-16 rounded-2xl flex items-center justify-center transition-all shadow-sm border-2 ${isListening ? 'bg-red-500 border-red-500 text-white shadow-red-500/30' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-400 hover:text-teal-600 hover:border-teal-200'}`}
         >
            {isListening ? (
                <div className="flex gap-1 h-6 items-end">
                   {[...Array(3)].map((_, i) => (
                      <div key={i} className="w-1.5 bg-white rounded-full animate-pulse" style={{height: `${Math.random() * 60 + 40}%`, animationDuration: '0.5s', animationDelay: `${i * 0.15}s`}}></div>
                   ))}
                </div>
            ) : (
               <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" /></svg>
            )}
         </button>

        <button 
          onClick={handleAnalyzeAll}
          disabled={!rawInput.trim()}
          className={`flex-1 h-14 sm:h-16 rounded-2xl font-bold text-lg shadow-md flex items-center justify-center gap-2 transition-all transform active:scale-[0.99]
            ${!rawInput.trim() ? 'bg-slate-200 dark:bg-slate-800 text-slate-400 cursor-not-allowed' : 'bg-teal-600 dark:bg-teal-500 text-white hover:bg-teal-700 hover:shadow-teal-500/30'}`}
        >
          <span>AI 智能分析</span>
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
        </button>
      </div>
    </div>
  );

  const renderReview = () => (
    <div className="h-full flex flex-col animate-fade-in relative">
       {/* Toolbar */}
       <div className="flex-none flex justify-between items-center mb-6 pb-4 border-b border-slate-100 dark:border-slate-800">
         <div className="flex items-center gap-3">
           <div className="bg-teal-100 dark:bg-teal-900/30 p-2 rounded-lg text-teal-600 dark:text-teal-400">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" /></svg>
           </div>
           <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white leading-tight">诊疗复核</h2>
              {(analyzingStructure || analyzingSyndrome || analyzingPrescription) && (
                 <span className="text-xs text-teal-600 animate-pulse flex items-center gap-1">
                    <span className="w-1.5 h-1.5 bg-teal-500 rounded-full"></span> AI 正在思考...
                 </span>
              )}
           </div>
         </div>
         <div className="flex gap-3">
           <button onClick={() => setPhase('listening')} className="hidden sm:block px-4 py-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 dark:text-slate-400 rounded-lg text-sm font-medium transition-colors">
             ← 返回修改
           </button>
           <button 
             onClick={handleConfirmAndArchive}
             className="px-6 py-2 bg-teal-600 dark:bg-teal-500 text-white rounded-xl font-bold shadow-lg shadow-teal-600/20 hover:bg-teal-700 transition-all text-sm flex items-center gap-2 transform active:scale-95"
           >
             <span>确认归档</span>
             <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
           </button>
         </div>
       </div>

       <div className="flex-1 overflow-y-auto pr-2 pb-20">
         <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            
            {/* Column 1: Structured Data (Width 4/12) */}
            <div className="xl:col-span-4 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700/50 shadow-sm overflow-hidden flex flex-col">
                <div className="p-4 border-b border-slate-100 dark:border-slate-700/50 bg-slate-50/50 dark:bg-slate-900/30">
                    <h3 className="font-bold text-slate-700 dark:text-slate-200 flex items-center gap-2 text-sm">
                        <span className="w-1.5 h-1.5 bg-blue-500 rounded-full"></span> 四诊摘要
                    </h3>
                </div>
                
                <div className="p-5 space-y-5">
                    {analyzingStructure ? (
                        <div className="space-y-4">
                           <LoadingSkeleton lines={2} height="h-12" />
                           <LoadingSkeleton lines={3} height="h-10" />
                        </div>
                    ) : structured ? (
                      <div className="space-y-5 animate-fade-in">
                        <div className="group">
                          <label className="text-xs font-bold text-slate-400 mb-1.5 block uppercase tracking-wider">主诉</label>
                          <textarea
                            className="w-full bg-slate-50 dark:bg-slate-700/30 rounded-xl p-3 text-sm text-slate-800 dark:text-slate-100 border border-transparent focus:bg-white dark:focus:bg-slate-800 focus:border-blue-200 focus:ring-4 focus:ring-blue-50/50 outline-none resize-none min-h-[70px] transition-all"
                            value={structured.chief_complaint}
                            onChange={(e) => handleStructuredChange('chief_complaint', e.target.value)}
                          />
                        </div>

                        <div className="group">
                           <label className="text-xs font-bold text-slate-400 mb-1.5 block uppercase tracking-wider">主要症状</label>
                           <textarea 
                             className="w-full bg-slate-50 dark:bg-slate-700/30 rounded-xl p-3 text-sm text-slate-800 dark:text-slate-100 border border-transparent focus:bg-white dark:focus:bg-slate-800 focus:border-blue-200 focus:ring-4 focus:ring-blue-50/50 outline-none resize-none min-h-[100px] transition-all"
                             defaultValue={structured.symptoms.join('，')}
                             onBlur={(e) => handleStructuredArrayChange('symptoms', e.target.value)}
                             key={structured.symptoms.join('，')} 
                           />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <label className="text-xs font-bold text-slate-400 mb-1.5 block uppercase tracking-wider">舌象</label>
                            <input
                                className="w-full bg-slate-50 dark:bg-slate-700/30 rounded-xl p-3 text-sm text-slate-800 dark:text-slate-100 border border-transparent focus:bg-white dark:focus:bg-slate-800 focus:border-blue-200 outline-none transition-all"
                                value={structured.tongue}
                                onChange={(e) => handleStructuredChange('tongue', e.target.value)}
                            />
                          </div>
                          <div>
                            <label className="text-xs font-bold text-slate-400 mb-1.5 block uppercase tracking-wider">脉象</label>
                            <input
                                className="w-full bg-slate-50 dark:bg-slate-700/30 rounded-xl p-3 text-sm text-slate-800 dark:text-slate-100 border border-transparent focus:bg-white dark:focus:bg-slate-800 focus:border-blue-200 outline-none transition-all"
                                value={structured.pulse}
                                onChange={(e) => handleStructuredChange('pulse', e.target.value)}
                            />
                          </div>
                        </div>
                      </div>
                    ) : (
                        <div className="text-center py-10 text-slate-400 text-sm">暂无数据</div>
                    )}
                </div>
            </div>

            {/* Column 2: Diagnosis (Width 3/12) */}
            <div className="xl:col-span-3 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700/50 shadow-sm overflow-hidden flex flex-col">
                <div className="p-4 border-b border-slate-100 dark:border-slate-700/50 bg-slate-50/50 dark:bg-slate-900/30">
                    <h3 className="font-bold text-slate-700 dark:text-slate-200 flex items-center gap-2 text-sm">
                        <span className="w-1.5 h-1.5 bg-amber-500 rounded-full"></span> 辨证结论
                    </h3>
                </div>
                
                <div className="p-4 space-y-3">
                    {analyzingSyndrome ? (
                       <div className="space-y-3">
                          <LoadingSkeleton lines={1} height="h-24" />
                          <LoadingSkeleton lines={1} height="h-24" />
                       </div>
                    ) : candidates.length > 0 ? (
                       <div className="space-y-3 animate-fade-in">
                          {candidates.map((cand, idx) => (
                            <div 
                              key={idx}
                              onClick={() => setSelectedSyndrome(cand)}
                              className={`p-4 rounded-xl border-2 cursor-pointer transition-all relative group ${selectedSyndrome?.name === cand.name ? 'border-amber-400 bg-amber-50 dark:bg-amber-900/10' : 'border-transparent bg-slate-50 dark:bg-slate-800 hover:border-amber-200'}`}
                            >
                              {selectedSyndrome?.name === cand.name && (
                                <div className="absolute top-3 right-3 w-2.5 h-2.5 rounded-full bg-amber-500 shadow-sm"></div>
                              )}
                              <div className="flex justify-between items-center mb-2">
                                <span className="font-bold text-slate-800 dark:text-slate-100">{cand.name}</span>
                              </div>
                              <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-4 leading-relaxed opacity-90">{cand.reasoning}</p>
                              
                              <div className="mt-3 pt-2 border-t border-slate-200/50 dark:border-slate-700/50 flex justify-between items-center">
                                  <span className="text-[10px] text-slate-400 font-bold uppercase">置信度</span>
                                  <span className="text-xs font-mono font-bold text-amber-600 dark:text-amber-500">{(cand.confidence * 100).toFixed()}%</span>
                              </div>
                            </div>
                          ))}
                       </div>
                    ) : (
                       <div className="text-center py-10 text-slate-400 text-sm">
                          {analyzingStructure ? "等待分析..." : "暂无结论"}
                       </div>
                    )}
                </div>
            </div>

            {/* Column 3: Prescription (Width 5/12) - Paper Style */}
            <div className="xl:col-span-5 bg-[#fdfbf7] dark:bg-[#1c1917] rounded-2xl border border-stone-200 dark:border-stone-800 shadow-md flex flex-col relative overflow-hidden h-full min-h-[500px]">
                {/* Texture Overlay */}
                <div className="absolute inset-0 opacity-50 pointer-events-none" style={{backgroundImage: 'url("data:image/svg+xml,%3Csvg width=\'6\' height=\'6\' viewBox=\'0 0 6 6\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cg fill=\'%239C92AC\' fill-opacity=\'0.05\' fill-rule=\'evenodd\'%3E%3Cpath d=\'M5 0h1L0 6V5zM6 5v1H5z\'/%3E%3C/g%3E%3C/svg%3E")'}}></div>

                <div className="p-4 border-b border-stone-200 dark:border-stone-800 flex justify-between items-center bg-stone-50/80 dark:bg-stone-900/80 backdrop-blur relative z-10">
                   <h3 className="font-bold text-stone-700 dark:text-stone-300 flex items-center gap-2 font-serif">
                     处方笺
                   </h3>
                   {prescription && !analyzingPrescription && (
                       <button 
                           onClick={copyPrescriptionToClipboard}
                           className="text-xs font-medium text-stone-500 hover:text-teal-600 transition-colors px-3 py-1.5 rounded-lg hover:bg-stone-100 dark:hover:bg-stone-800"
                       >
                           {copied ? '已复制' : '复制文本'}
                       </button>
                   )}
                </div>

                <div className="p-6 flex-1 flex flex-col gap-6 relative z-10">
                    {analyzingPrescription ? (
                        <div className="space-y-6">
                            <LoadingSkeleton lines={1} height="h-10" />
                            <LoadingSkeleton lines={1} height="h-6" />
                            <div className="grid grid-cols-4 gap-4 pt-4">
                                {[...Array(12)].map((_, i) => (
                                   <LoadingSkeleton key={i} lines={1} height="h-16" />
                                ))}
                            </div>
                        </div>
                    ) : prescription ? (
                        <div className="flex-1 flex flex-col gap-8 animate-scale-in origin-top">
                            {/* Prescription Header */}
                            <div className="text-center relative pb-6 after:absolute after:bottom-0 after:left-1/2 after:-translate-x-1/2 after:w-24 after:h-px after:bg-stone-300 dark:after:bg-stone-700">
                               <input 
                                   className="w-full text-center text-3xl font-serif font-bold text-stone-900 dark:text-stone-100 bg-transparent outline-none placeholder-stone-300"
                                   placeholder="方剂名称"
                                   value={prescription.formula_name}
                                   onChange={(e) => handlePrescriptionChange('formula_name', e.target.value)}
                               />
                               <div className="mt-3 flex justify-center">
                                 <input 
                                     className="w-3/4 text-center text-sm font-medium text-stone-600 dark:text-stone-400 bg-transparent outline-none"
                                     placeholder="治法 / 功效"
                                     value={prescription.treatment_principle}
                                     onChange={(e) => handlePrescriptionChange('treatment_principle', e.target.value)}
                                 />
                               </div>
                            </div>
                            
                            {/* Herbs Grid */}
                            <div className="flex-1">
                                <div className="grid grid-cols-3 sm:grid-cols-4 gap-x-2 gap-y-8">
                                    {prescription.herbs.map((h, i) => (
                                        <div key={i} className="relative group flex flex-col items-center p-2 rounded-lg hover:bg-stone-100/50 dark:hover:bg-stone-800/50 transition-colors">
                                            <input 
                                               ref={i === prescription.herbs.length - 1 ? lastHerbRef : null}
                                               className="font-serif font-bold text-xl text-stone-800 dark:text-stone-200 text-center bg-transparent outline-none w-full p-0 mb-1"
                                               value={h.name}
                                               onChange={(e) => handleHerbChange(i, 'name', e.target.value)}
                                               onKeyDown={(e) => handleHerbKeyDown(e, i, 'name')}
                                               placeholder="药名"
                                            />
                                            <div className="w-12 h-px bg-stone-300 dark:bg-stone-700 my-1"></div>
                                            <input 
                                               className="font-mono text-sm font-medium text-stone-500 dark:text-stone-400 text-center bg-transparent outline-none w-full p-0"
                                               value={h.dose}
                                               onChange={(e) => handleHerbChange(i, 'dose', e.target.value)}
                                               onKeyDown={(e) => handleHerbKeyDown(e, i, 'dose')}
                                               placeholder="剂量"
                                            />
                                            <button 
                                               onClick={() => removeHerb(i)}
                                               className="absolute -top-1 -right-1 text-red-400 hover:text-red-600 opacity-0 group-hover:opacity-100 transition-opacity p-1"
                                               tabIndex={-1}
                                            >
                                               <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                                            </button>
                                        </div>
                                    ))}
                                    <button 
                                       onClick={addHerb}
                                       className="flex flex-col items-center justify-center text-stone-300 hover:text-stone-500 hover:bg-stone-100/50 rounded-lg transition-all min-h-[80px]"
                                    >
                                       <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 4v16m8-8H4" /></svg>
                                    </button>
                                </div>
                            </div>

                            {/* Footer Note */}
                            <div className="border-t border-stone-200 dark:border-stone-800 pt-4 mt-auto">
                                <label className="text-[10px] font-bold text-stone-400 uppercase tracking-wider mb-2 block">医嘱 / 加减</label>
                                <textarea 
                                    className="w-full bg-stone-50 dark:bg-stone-900/30 rounded-lg p-3 text-sm text-stone-700 dark:text-stone-300 resize-none outline-none h-20 leading-relaxed border border-stone-200 dark:border-stone-800 focus:border-stone-400 transition-colors"
                                    value={prescription.modification_note || ''}
                                    onChange={(e) => handlePrescriptionChange('modification_note', e.target.value)}
                                    placeholder="输入医嘱..."
                                />
                            </div>
                        </div>
                    ) : (
                      <div className="text-center text-stone-400 py-20 flex flex-col items-center justify-center h-full">
                         <div className="w-16 h-16 rounded-full bg-stone-100 dark:bg-stone-800/50 mb-4 flex items-center justify-center text-stone-300">
                            <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                         </div>
                         {analyzingStructure || analyzingSyndrome ? "AI 正在分析以生成处方..." : "暂无处方信息"}
                      </div>
                    )}
                </div>
            </div>
         </div>
       </div>
    </div>
  );

  return (
    <div className="fixed inset-0 bg-white dark:bg-slate-950 z-50 flex flex-col transition-colors duration-300">
      {/* Top Bar */}
      <div className="flex-none border-b border-slate-100 dark:border-slate-800 px-6 py-4 flex justify-between items-center bg-white/80 dark:bg-slate-950/80 backdrop-blur z-20">
         <div className="flex items-center gap-3">
             <div className="w-10 h-10 rounded-full bg-teal-50 dark:bg-teal-900/30 text-teal-700 dark:text-teal-400 flex items-center justify-center font-bold">
                {patient.name.charAt(0)}
             </div>
             <div>
                 <h1 className="font-bold text-slate-800 dark:text-slate-100">当前接诊: {patient.name}</h1>
                 <div className="flex items-center gap-2">
                     <span className={`w-2 h-2 rounded-full ${phase === 'listening' ? 'bg-red-500 animate-pulse' : 'bg-teal-500'}`}></span>
                     <span className="text-xs text-slate-500 dark:text-slate-400">
                        {phase === 'listening' ? '录入阶段' : '复核阶段'}
                     </span>
                 </div>
             </div>
         </div>
         <div className="flex items-center gap-4">
            <button 
                onClick={() => setShowHistory(!showHistory)}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${showHistory ? 'bg-teal-50 text-teal-700 dark:bg-teal-900/20 dark:text-teal-400' : 'text-slate-500 hover:bg-slate-50 dark:text-slate-400 dark:hover:bg-slate-800'}`}
            >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                历史病历
            </button>
            <div className="h-6 w-px bg-slate-200 dark:bg-slate-700"></div>
            <button onClick={onClose} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
         </div>
      </div>
      
      <div className="flex-1 overflow-hidden bg-white dark:bg-slate-950 relative">
        <HistorySidebar />
        <div className="absolute inset-0 p-4 sm:p-8 overflow-y-auto">
             {phase === 'listening' && renderListening()}
             {phase === 'review' && renderReview()}
        </div>
      </div>
    </div>
  );
};