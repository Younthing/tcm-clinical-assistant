import React, { useState, useRef, useEffect } from 'react';
import { Patient, ConsultationRecord, FeedbackRecord } from '../types';
import { getRecordsByPatientId, saveFeedbackToRecord, generateId } from '../services/db';

interface Props {
  patient: Patient;
  onBack: () => void;
  onStartConsultation: () => void;
}

export const PatientDetail: React.FC<Props> = ({ patient, onBack, onStartConsultation }) => {
  const [records, setRecords] = useState(getRecordsByPatientId(patient.id));
  const [editingFeedbackId, setEditingFeedbackId] = useState<string | null>(null);
  
  // Feedback Form State
  const [feedbackEffect, setFeedbackEffect] = useState<FeedbackRecord['curative_effect']>('unknown');
  const [feedbackPatient, setFeedbackPatient] = useState('');
  const [feedbackDoctor, setFeedbackDoctor] = useState('');

  // Voice Recognition State
  const [listeningField, setListeningField] = useState<'patient' | 'doctor' | null>(null);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, []);

  const refreshRecords = () => {
    setRecords(getRecordsByPatientId(patient.id));
  };

  const startFeedback = (record: ConsultationRecord) => {
    setEditingFeedbackId(record.id);
    if (record.feedback) {
      setFeedbackEffect(record.feedback.curative_effect);
      setFeedbackPatient(record.feedback.patient_feedback);
      setFeedbackDoctor(record.feedback.doctor_reflection);
    } else {
      setFeedbackEffect('unknown');
      setFeedbackPatient('');
      setFeedbackDoctor('');
    }
  };

  const saveFeedback = (recordId: string) => {
    const feedback: FeedbackRecord = {
      id: generateId(),
      consultationId: recordId,
      date: Date.now(),
      curative_effect: feedbackEffect,
      patient_feedback: feedbackPatient,
      doctor_reflection: feedbackDoctor,
    };
    saveFeedbackToRecord(recordId, feedback);
    setEditingFeedbackId(null);
    setListeningField(null);
    refreshRecords();
  };

  const toggleVoiceInput = (field: 'patient' | 'doctor') => {
    if (listeningField === field) {
      recognitionRef.current?.stop();
      setListeningField(null);
      return;
    }
    if (listeningField && recognitionRef.current) {
      recognitionRef.current.stop();
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return alert("您的浏览器不支持语音识别");

    const recognition = new SpeechRecognition();
    recognition.lang = 'zh-CN';
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onstart = () => setListeningField(field);
    recognition.onend = () => setListeningField(null);
    
    recognition.onresult = (event: any) => {
      let finalTranscript = '';
      for (let i = event.resultIndex; i < event.results.length; ++i) {
        if (event.results[i].isFinal) finalTranscript += event.results[i][0].transcript;
      }
      if (finalTranscript) {
        const appendText = (prev: string) => {
           const spacer = prev && !/[，。！？、]$/.test(prev) ? '，' : '';
           return prev + spacer + finalTranscript;
        };
        if (field === 'patient') setFeedbackPatient(prev => appendText(prev));
        else setFeedbackDoctor(prev => appendText(prev));
      }
    };

    recognitionRef.current = recognition;
    recognition.start();
  };

  return (
    <div className="max-w-6xl mx-auto p-4 sm:p-8 animate-fade-in-up">
      {/* Back Button */}
      <button onClick={onBack} className="group flex items-center text-slate-500 dark:text-slate-400 hover:text-teal-600 dark:hover:text-teal-400 mb-6 transition-colors font-medium">
        <div className="w-8 h-8 rounded-full bg-white dark:bg-slate-800 shadow-sm flex items-center justify-center mr-2 group-hover:bg-teal-50 dark:group-hover:bg-teal-900/30 transition-colors">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
        </div>
        返回列表
      </button>

      {/* Patient Header Card - Simplified & Cleaned */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm border border-slate-200 dark:border-slate-700 mb-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
        <div className="w-full md:w-auto">
          <div className="flex items-center gap-4 mb-3">
            <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white tracking-tight">{patient.name}</h1>
            <span className={`px-3 py-1 rounded-full text-xs font-semibold ${patient.gender === '男' ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300' : 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300'}`}>
                {patient.gender}
            </span>
          </div>
          
          <div className="flex flex-wrap items-center gap-4 text-sm font-medium text-slate-500 dark:text-slate-400 mb-5">
            <span className="flex items-center gap-1.5">
                <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                {patient.age} 岁
            </span>
            <span className="w-px h-3 bg-slate-300 dark:bg-slate-600"></span>
            <span className="flex items-center gap-1.5">
                <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" /></svg>
                {patient.phone}
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            {patient.constitutionTags.map((t, i) => (
              <span key={i} className="bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 px-3 py-1 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-600">
                {t}
              </span>
            ))}
          </div>
        </div>

        <button
          onClick={onStartConsultation}
          className="w-full md:w-auto justify-center bg-teal-600 hover:bg-teal-700 dark:bg-teal-500 dark:hover:bg-teal-600 text-white px-8 py-3.5 rounded-xl font-bold shadow-md hover:shadow-lg transition-all flex items-center gap-2 transform active:scale-95 whitespace-nowrap"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
          开始接诊
        </button>
      </div>

      <div className="flex items-center gap-3 mb-8">
        <h2 className="text-xl font-bold text-slate-800 dark:text-slate-200">诊疗时间轴</h2>
        <div className="h-px flex-1 bg-slate-200 dark:bg-slate-700"></div>
      </div>
      
      {records.length === 0 ? (
        <div className="text-center py-20 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-700">
          <div className="w-16 h-16 bg-slate-100 dark:bg-slate-700 rounded-full flex items-center justify-center mx-auto mb-4 text-slate-400">
             <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" /></svg>
          </div>
          <p className="text-slate-500 dark:text-slate-400 font-medium">暂无历史记录</p>
          <p className="text-slate-400 text-sm mt-1">点击右上角开始首次接诊</p>
        </div>
      ) : (
        <div className="relative space-y-8 before:absolute before:inset-0 before:ml-5 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-slate-200 before:to-transparent dark:before:via-slate-700">
          {records.map((record, index) => (
            <div key={record.id} className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">
              
              {/* Timeline Dot */}
              <div className="flex items-center justify-center w-10 h-10 rounded-full border-4 border-white dark:border-slate-900 bg-slate-200 dark:bg-slate-700 group-hover:bg-teal-500 transition-colors shadow-sm shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 z-10 ml-0 md:ml-auto md:mr-auto absolute left-0 md:static">
                 <svg className="w-4 h-4 text-white opacity-0 group-hover:opacity-100 transition-opacity" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
              </div>

              {/* Card */}
              <div className="w-[calc(100%-3rem)] md:w-[calc(50%-2rem)] ml-auto md:ml-0 p-6 bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700 shadow-sm hover:shadow-lg transition-all duration-300 relative">
                 {/* Date Badge */}
                 <div className="absolute -top-3 left-4 bg-slate-100 dark:bg-slate-700 px-3 py-1 rounded-full text-xs font-bold text-slate-500 dark:text-slate-300 border border-white dark:border-slate-600 shadow-sm">
                    {new Date(record.date).toLocaleDateString()}
                 </div>

                 {/* Status Badge */}
                 <div className="absolute top-4 right-4">
                    {record.status === 'draft' ? (
                        <span className="bg-yellow-100 text-yellow-700 text-xs font-bold px-2 py-1 rounded">草稿</span>
                    ) : record.feedback ? (
                         <span className={`text-xs font-bold px-2 py-1 rounded flex items-center gap-1 ${
                           record.feedback.curative_effect === 'cured' ? 'bg-green-100 text-green-700' :
                           record.feedback.curative_effect === 'effective' ? 'bg-teal-100 text-teal-700' :
                           'bg-slate-100 text-slate-600'
                         }`}>
                           {record.feedback.curative_effect === 'cured' ? '🌟 痊愈' : record.feedback.curative_effect === 'effective' ? '✅ 有效' : '📝 已反馈'}
                         </span>
                    ) : null}
                 </div>

                 {/* Content */}
                 <div className="mt-2">
                    <h3 className="text-lg font-bold text-teal-700 dark:text-teal-400 mb-2">
                        {record.selectedSyndrome?.name || '未确诊'}
                    </h3>
                    
                    <div className="space-y-4">
                        <div>
                            <p className="text-sm text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                                <span className="font-bold text-slate-400 mr-1">主诉:</span>
                                {record.structured?.chief_complaint || record.rawInput}
                            </p>
                        </div>
                        
                        {record.prescription && (
                            <div className="bg-amber-50 dark:bg-amber-900/10 p-3 rounded-xl border border-amber-100 dark:border-amber-800/30">
                                <div className="flex justify-between items-center mb-1">
                                    <span className="text-xs font-serif font-bold text-amber-800 dark:text-amber-500">
                                        {record.prescription.formula_name}
                                    </span>
                                </div>
                                <p className="text-xs text-amber-900/70 dark:text-amber-100/70 leading-relaxed font-serif">
                                    {record.prescription.herbs.map(h => h.name).join(' ')}
                                </p>
                            </div>
                        )}
                    </div>

                    {/* Feedback Area */}
                    <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-700/50">
                        {editingFeedbackId === record.id ? (
                           <div className="bg-slate-50 dark:bg-slate-700/30 rounded-xl p-4 animate-fade-in border border-slate-200 dark:border-slate-600">
                               <h4 className="text-xs font-bold text-slate-500 uppercase mb-3">更新疗效反馈</h4>
                               
                               <div className="space-y-3">
                                  <select 
                                    className="w-full text-sm border-slate-200 dark:border-slate-600 rounded-lg p-2 bg-white dark:bg-slate-800 text-slate-800 dark:text-white"
                                    value={feedbackEffect} 
                                    onChange={(e) => setFeedbackEffect(e.target.value as any)}
                                  >
                                    <option value="unknown">未定 / 复诊前</option>
                                    <option value="effective">有效 (症状改善)</option>
                                    <option value="cured">痊愈 (症状消失)</option>
                                    <option value="ineffective">无效 / 加重</option>
                                  </select>

                                  <div className="relative">
                                     <input 
                                        className={`w-full text-sm p-2 pr-9 rounded-lg border bg-white dark:bg-slate-800 dark:text-white dark:border-slate-600 outline-none focus:ring-1 focus:ring-teal-500 ${listeningField === 'patient' ? 'border-red-400' : 'border-slate-200'}`}
                                        placeholder="患者自述..."
                                        value={feedbackPatient}
                                        onChange={(e) => setFeedbackPatient(e.target.value)}
                                     />
                                     <button onClick={() => toggleVoiceInput('patient')} className={`absolute right-2 top-2 ${listeningField === 'patient' ? 'text-red-500 animate-pulse' : 'text-slate-400 hover:text-teal-600'}`}>
                                        <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M7 4a3 3 0 016 0v4a3 3 0 11-6 0V4zm4 10.93A7.001 7.001 0 0017 8a1 1 0 10-2 0A5 5 0 015 8a1 1 0 00-2 0 7.001 7.001 0 006 6.93V17H6a1 1 0 100 2h8a1 1 0 100-2h-3v-2.07z" clipRule="evenodd" /></svg>
                                     </button>
                                  </div>

                                  <div className="relative">
                                     <textarea 
                                        className={`w-full text-sm p-2 pr-9 rounded-lg border bg-white dark:bg-slate-800 dark:text-white dark:border-slate-600 outline-none focus:ring-1 focus:ring-teal-500 h-20 resize-none ${listeningField === 'doctor' ? 'border-red-400' : 'border-slate-200'}`}
                                        placeholder="医生心得..."
                                        value={feedbackDoctor}
                                        onChange={(e) => setFeedbackDoctor(e.target.value)}
                                     />
                                     <button onClick={() => toggleVoiceInput('doctor')} className={`absolute right-2 top-2 ${listeningField === 'doctor' ? 'text-red-500 animate-pulse' : 'text-slate-400 hover:text-teal-600'}`}>
                                        <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M7 4a3 3 0 016 0v4a3 3 0 11-6 0V4zm4 10.93A7.001 7.001 0 0017 8a1 1 0 10-2 0A5 5 0 015 8a1 1 0 00-2 0 7.001 7.001 0 006 6.93V17H6a1 1 0 100 2h8a1 1 0 100-2h-3v-2.07z" clipRule="evenodd" /></svg>
                                     </button>
                                  </div>

                                  <div className="flex justify-end gap-2 pt-1">
                                    <button onClick={() => { setEditingFeedbackId(null); setListeningField(null); }} className="text-xs px-3 py-1.5 text-slate-500 hover:bg-slate-100 rounded">取消</button>
                                    <button onClick={() => saveFeedback(record.id)} className="text-xs px-3 py-1.5 bg-teal-600 text-white rounded font-medium shadow hover:bg-teal-700">保存</button>
                                  </div>
                               </div>
                           </div>
                        ) : (
                           <div className="flex items-center justify-between">
                               {record.feedback ? (
                                   <div className="flex-1">
                                      {record.feedback.patient_feedback && <p className="text-xs text-slate-500 dark:text-slate-400 mb-1"><span className="font-bold">患:</span> {record.feedback.patient_feedback}</p>}
                                      {record.feedback.doctor_reflection && <p className="text-xs text-slate-500 dark:text-slate-400 italic"><span className="font-bold">按:</span> {record.feedback.doctor_reflection}</p>}
                                      {!record.feedback.patient_feedback && !record.feedback.doctor_reflection && <span className="text-xs text-slate-400 italic">仅记录疗效，无文字反馈</span>}
                                   </div>
                               ) : (
                                   <span className="text-xs text-slate-400">暂无反馈记录</span>
                               )}
                               <button 
                                 onClick={() => startFeedback(record)}
                                 className="ml-4 text-xs font-semibold text-teal-600 hover:text-teal-800 dark:text-teal-400 dark:hover:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-900/30 px-3 py-1.5 rounded-lg transition-colors border border-transparent hover:border-teal-100"
                               >
                                 {record.feedback ? '修改' : '添加反馈'}
                               </button>
                           </div>
                        )}
                    </div>
                 </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};