export enum Gender {
  Male = '男',
  Female = '女',
}

export interface Patient {
  id: string;
  name: string;
  gender: Gender;
  age: number;
  phone: string;
  constitutionTags: string[]; // 体质标签
  createdAt: number;
}

export interface StructuredRecord {
  chief_complaint: string;
  symptoms: string[];
  tongue: string;
  pulse: string;
  sleep: string;
  diet: string;
  emotion: string;
  bowel_urine: string;
  menstruation: string;
  medical_history: string[];
  key_points: string[]; // 辨证要点
}

export interface SyndromeCandidate {
  name: string;
  confidence: number; // 0-1
  reasoning: string;
}

export interface Herb {
  name: string;
  dose: string;
  function: string;
}

export interface Prescription {
  formula_name: string;
  herbs: Herb[];
  treatment_principle: string;
  modification_note?: string; // 加减说明
  confirmed: boolean;
  version: number;
}

export interface FeedbackRecord {
  id: string;
  consultationId: string;
  date: number;
  curative_effect: 'cured' | 'effective' | 'ineffective' | 'unknown'; // 疗效
  patient_feedback: string; // 患者自述
  doctor_reflection: string; // 医生心得
}

export interface ConsultationRecord {
  id: string;
  patientId: string;
  date: number;
  status: 'draft' | 'completed';
  rawInput: string;
  structured?: StructuredRecord; // Optional for drafts
  selectedSyndrome?: SyndromeCandidate; // The confirmed syndrome
  prescription?: Prescription;
  doctorNotes?: string;
  feedback?: FeedbackRecord; // Linked feedback
}

export interface AppState {
  view: 'dashboard' | 'patient_detail' | 'consultation';
  activePatientId: string | null;
  activeConsultationId: string | null;
}