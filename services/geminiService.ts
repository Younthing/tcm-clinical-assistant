import { GoogleGenAI, Type, Schema } from "@google/genai";
import { StructuredRecord, SyndromeCandidate, Prescription, ConsultationRecord } from '../types';

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
const MODEL_NAME = 'gemini-3-flash-preview';

const SYSTEM_INSTRUCTION = `
You are a highly experienced Traditional Chinese Medicine (TCM) assistant designed to help licensed practitioners. 
Your role is to structure data, suggest syndromes (Bian Zheng), and propose prescriptions (Fang Yao). 
You MUST NOT make final medical decisions. Always act as a drafting assistant.
Output must be in Chinese (Simplified).
`;

// Schema Definitions
const structuredRecordSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    chief_complaint: { type: Type.STRING, description: "Main symptom and duration" },
    symptoms: { type: Type.ARRAY, items: { type: Type.STRING } },
    tongue: { type: Type.STRING },
    pulse: { type: Type.STRING },
    sleep: { type: Type.STRING },
    diet: { type: Type.STRING },
    emotion: { type: Type.STRING },
    bowel_urine: { type: Type.STRING },
    menstruation: { type: Type.STRING },
    medical_history: { type: Type.ARRAY, items: { type: Type.STRING } },
    key_points: { type: Type.ARRAY, items: { type: Type.STRING }, description: "Key differentiation points extracted" }
  },
  required: ["chief_complaint", "symptoms"],
};

const syndromeSchema: Schema = {
  type: Type.ARRAY,
  items: {
    type: Type.OBJECT,
    properties: {
      name: { type: Type.STRING, description: "TCM Syndrome Name (e.g., 肝郁脾虚证)" },
      confidence: { type: Type.NUMBER, description: "Confidence score 0.0 to 1.0" },
      reasoning: { type: Type.STRING, description: "Why this syndrome matches the symptoms" }
    }
  }
};

const prescriptionSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    formula_name: { type: Type.STRING },
    treatment_principle: { type: Type.STRING, description: "Zhi Ze (e.g., 疏肝健脾)" },
    herbs: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          dose: { type: Type.STRING, description: "e.g., 15g" },
          function: { type: Type.STRING, description: "Role in this formula" }
        }
      }
    },
    modification_note: { type: Type.STRING, description: "Explanation of modifications based on patient specifics" }
  }
};

export const structureMedicalRecord = async (rawInput: string): Promise<StructuredRecord> => {
  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: `Extract the following raw clinical notes into a structured TCM medical record JSON. 
    If information is missing for a field, leave it as empty string or empty array.
    
    Raw Notes:
    ${rawInput}`,
    config: {
      systemInstruction: SYSTEM_INSTRUCTION,
      responseMimeType: "application/json",
      responseSchema: structuredRecordSchema,
    }
  });

  return JSON.parse(response.text || "{}") as StructuredRecord;
};

export const suggestSyndromes = async (record: StructuredRecord): Promise<SyndromeCandidate[]> => {
  const prompt = `Based on the following structured medical record, suggest up to 5 potential TCM Syndromes (Bian Zheng).
  Provide a confidence score and reasoning for each.
  
  Record:
  ${JSON.stringify(record)}`;

  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: prompt,
    config: {
      systemInstruction: SYSTEM_INSTRUCTION,
      responseMimeType: "application/json",
      responseSchema: syndromeSchema,
    }
  });

  return JSON.parse(response.text || "[]") as SyndromeCandidate[];
};

export const generatePrescription = async (syndrome: SyndromeCandidate, record: StructuredRecord): Promise<Prescription> => {
  const prompt = `Based on the diagnosed syndrome "${syndrome.name}" and the patient's specific symptoms, suggest a standard TCM prescription.
  Include specific herbs, dosages (in grams), and their functions.
  Explain any modifications (Jia Jian) made based on the patient's unique symptoms.
  
  Patient Record Context:
  ${JSON.stringify(record)}`;

  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: prompt,
    config: {
      systemInstruction: SYSTEM_INSTRUCTION,
      responseMimeType: "application/json",
      responseSchema: prescriptionSchema,
    }
  });

  const partial = JSON.parse(response.text || "{}");
  // Hydrate local-only fields
  return {
    ...partial,
    confirmed: false,
    version: 1,
  } as Prescription;
};

export const generateMedicalAdvice = async (record: ConsultationRecord): Promise<string> => {
  const prompt = `Generate patient-friendly medical advice (Yi Zhu) based on this consultation.
  Avoid jargon. Include advice on diet, emotion, lifestyle, and how to take the medicine.
  
  Diagnosis: ${record.selectedSyndrome?.name}
  Prescription: ${record.prescription?.formula_name}
  `;

  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents: prompt,
    config: {
      systemInstruction: SYSTEM_INSTRUCTION,
    }
  });
  
  return response.text || "";
};