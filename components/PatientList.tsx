import React, { useState } from 'react';
import { Patient, Gender } from '../types';
import { generateId, savePatient } from '../services/db';

interface Props {
  patients: Patient[];
  onSelectPatient: (id: string) => void;
  onRefresh: () => void;
}

export const PatientList: React.FC<Props> = ({ patients, onSelectPatient, onRefresh }) => {
  const [isCreating, setIsCreating] = useState(false);
  const [newPatientName, setNewPatientName] = useState('');
  const [newPatientGender, setNewPatientGender] = useState<Gender>(Gender.Male);
  const [newPatientAge, setNewPatientAge] = useState('');
  const [newPatientPhone, setNewPatientPhone] = useState('');

  const handleCreate = () => {
    if (!newPatientName) return;
    const newP: Patient = {
      id: generateId(),
      name: newPatientName,
      gender: newPatientGender,
      age: parseInt(newPatientAge) || 0,
      phone: newPatientPhone,
      constitutionTags: [],
      createdAt: Date.now(),
    };
    savePatient(newP);
    onRefresh();
    setIsCreating(false);
    resetForm();
  };

  const resetForm = () => {
    setNewPatientName('');
    setNewPatientAge('');
    setNewPatientPhone('');
  };

  return (
    <div className="max-w-6xl mx-auto p-4 sm:p-8 animate-fade-in-up">
      {/* Header Section */}
      <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-white tracking-tight">患者列表</h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">管理您的患者档案与历史诊疗记录</p>
        </div>
        <button
          onClick={() => setIsCreating(true)}
          className="w-full md:w-auto bg-teal-600 hover:bg-teal-700 dark:bg-teal-500 dark:hover:bg-teal-600 text-white px-6 py-2.5 rounded-xl font-semibold transition-all shadow-md hover:shadow-lg flex items-center justify-center gap-2 active:scale-95"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
          新建档案
        </button>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {patients.map((patient) => (
          <div
            key={patient.id}
            onClick={() => onSelectPatient(patient.id)}
            className="group bg-white dark:bg-slate-800 rounded-2xl p-6 border border-slate-100 dark:border-slate-700/50 shadow-sm hover:shadow-xl hover:border-teal-100 dark:hover:border-teal-900/30 cursor-pointer transition-all duration-300 relative overflow-hidden"
          >
            <div className="flex justify-between items-start mb-4 relative z-10">
              <div className="flex items-center gap-4">
                <div className={`w-12 h-12 rounded-full flex items-center justify-center text-lg font-bold shadow-inner ${patient.gender === Gender.Male ? 'bg-blue-50 text-blue-600 dark:bg-blue-900/20 dark:text-blue-400' : 'bg-rose-50 text-rose-600 dark:bg-rose-900/20 dark:text-rose-400'}`}>
                  {patient.name.charAt(0)}
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100 group-hover:text-teal-700 dark:group-hover:text-teal-400 transition-colors">
                    {patient.name}
                  </h3>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-2">
                     <span>{patient.gender}</span>
                     <span className="w-1 h-1 bg-slate-300 rounded-full"></span>
                     <span>{patient.age}岁</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="relative z-10">
              <div className="flex flex-wrap gap-2 min-h-[1.5rem] mb-4">
                {patient.constitutionTags.length > 0 ? (
                  patient.constitutionTags.map((tag, idx) => (
                    <span key={idx} className="px-2.5 py-1 bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400 text-xs font-medium rounded-md border border-amber-100 dark:border-amber-800/30">
                      {tag}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-slate-400 italic">暂无体质分析</span>
                )}
              </div>
              
              <div className="pt-4 border-t border-slate-50 dark:border-slate-700/50 flex justify-between items-center text-xs text-slate-400 dark:text-slate-500">
                <span>就诊时间: {new Date(patient.createdAt).toLocaleDateString()}</span>
                <span className="group-hover:translate-x-1 transition-transform text-teal-600 dark:text-teal-400 font-medium">查看详情 →</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Create Patient Modal */}
      {isCreating && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity animate-fade-in" onClick={() => setIsCreating(false)}></div>
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl w-full max-w-md relative z-10 overflow-hidden animate-scale-in border border-slate-100 dark:border-slate-700">
             <div className="bg-slate-50 dark:bg-slate-800/50 px-6 py-4 border-b border-slate-100 dark:border-slate-700">
               <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100">新建患者档案</h3>
             </div>
             
             <div className="p-6 space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">姓名</label>
                  <input
                    autoFocus
                    type="text"
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-600 rounded-xl p-3 focus:ring-2 focus:ring-teal-500/50 focus:border-teal-500 outline-none transition-all dark:text-white"
                    placeholder="输入患者姓名"
                    value={newPatientName}
                    onChange={(e) => setNewPatientName(e.target.value)}
                  />
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                   <div>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">性别</label>
                    <select
                      className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-600 rounded-xl p-3 focus:ring-2 focus:ring-teal-500/50 focus:border-teal-500 outline-none transition-all dark:text-white appearance-none"
                      value={newPatientGender}
                      onChange={(e) => setNewPatientGender(e.target.value as Gender)}
                    >
                      <option value={Gender.Male}>男</option>
                      <option value={Gender.Female}>女</option>
                    </select>
                   </div>
                   <div>
                    <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">年龄</label>
                    <input
                      type="number"
                      className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-600 rounded-xl p-3 focus:ring-2 focus:ring-teal-500/50 focus:border-teal-500 outline-none transition-all dark:text-white"
                      placeholder="0"
                      value={newPatientAge}
                      onChange={(e) => setNewPatientAge(e.target.value)}
                    />
                   </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5">联系电话</label>
                  <input
                    type="tel"
                    className="w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-600 rounded-xl p-3 focus:ring-2 focus:ring-teal-500/50 focus:border-teal-500 outline-none transition-all dark:text-white"
                    placeholder="138..."
                    value={newPatientPhone}
                    onChange={(e) => setNewPatientPhone(e.target.value)}
                  />
                </div>
             </div>

             <div className="p-4 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-100 dark:border-slate-700 flex justify-end gap-3">
               <button
                  onClick={() => setIsCreating(false)}
                  className="px-5 py-2.5 text-slate-600 dark:text-slate-400 font-medium hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors"
               >
                  取消
               </button>
               <button
                  onClick={handleCreate}
                  disabled={!newPatientName}
                  className={`px-6 py-2.5 bg-teal-600 text-white rounded-lg font-semibold shadow-md transition-all ${!newPatientName ? 'opacity-50 cursor-not-allowed' : 'hover:bg-teal-700 hover:shadow-lg transform active:scale-95'}`}
               >
                  建立档案
               </button>
             </div>
          </div>
        </div>
      )}
    </div>
  );
};