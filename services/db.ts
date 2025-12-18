import { Patient, ConsultationRecord, Gender, FeedbackRecord } from '../types';

const PATIENTS_KEY = 'tcm_patients';
const RECORDS_KEY = 'tcm_records';

// Initialize with some dummy data if empty
const init = () => {
  if (!localStorage.getItem(PATIENTS_KEY)) {
    const dummyPatients: Patient[] = [
      {
        id: 'p1',
        name: '张伟',
        gender: Gender.Male,
        age: 45,
        phone: '13800138000',
        constitutionTags: ['痰湿质'],
        createdAt: Date.now() - 10000000,
      },
      {
        id: 'p2',
        name: '李秀英',
        gender: Gender.Female,
        age: 32,
        phone: '13900139000',
        constitutionTags: ['气虚质', '阳虚质'],
        createdAt: Date.now() - 5000000,
      },
    ];
    localStorage.setItem(PATIENTS_KEY, JSON.stringify(dummyPatients));
  }
};

init();

export const getPatients = (): Patient[] => {
  const data = localStorage.getItem(PATIENTS_KEY);
  return data ? JSON.parse(data) : [];
};

export const savePatient = (patient: Patient): void => {
  const patients = getPatients();
  const existingIndex = patients.findIndex((p) => p.id === patient.id);
  if (existingIndex >= 0) {
    patients[existingIndex] = patient;
  } else {
    patients.unshift(patient);
  }
  localStorage.setItem(PATIENTS_KEY, JSON.stringify(patients));
};

export const getAllRecords = (): ConsultationRecord[] => {
  const data = localStorage.getItem(RECORDS_KEY);
  return data ? JSON.parse(data) : [];
};

export const getRecordsByPatientId = (patientId: string): ConsultationRecord[] => {
  const allRecords = getAllRecords();
  return allRecords.filter((r) => r.patientId === patientId).sort((a, b) => b.date - a.date);
};

export const getRecordById = (id: string): ConsultationRecord | undefined => {
  const allRecords = getAllRecords();
  return allRecords.find((r) => r.id === id);
};

export const saveRecord = (record: ConsultationRecord): void => {
  const allRecords = getAllRecords();
  const existingIndex = allRecords.findIndex((r) => r.id === record.id);
  
  if (existingIndex >= 0) {
    allRecords[existingIndex] = record;
  } else {
    allRecords.push(record);
  }
  localStorage.setItem(RECORDS_KEY, JSON.stringify(allRecords));
};

export const saveFeedbackToRecord = (consultationId: string, feedback: FeedbackRecord): void => {
  const record = getRecordById(consultationId);
  if (record) {
    record.feedback = feedback;
    saveRecord(record);
  }
};

export const generateId = (): string => {
  return Math.random().toString(36).substring(2, 9);
};