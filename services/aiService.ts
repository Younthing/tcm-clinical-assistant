import * as z from 'zod';
import type { ConsultationRecord, Prescription, StructuredRecord, SyndromeCandidate } from '../types';
import { ChatOpenAI } from '@langchain/openai';
import { ChatAnthropic } from '@langchain/anthropic';
import { ChatGoogleGenerativeAI } from '@langchain/google-genai';

const SYSTEM_INSTRUCTION = `
You are a highly experienced Traditional Chinese Medicine (TCM) assistant designed to help licensed practitioners. 
Your role is to structure data, suggest syndromes (Bian Zheng), and propose prescriptions (Fang Yao). 
You MUST NOT make final medical decisions. Always act as a drafting assistant.
Output must be in Chinese (Simplified).
`;

const structuredRecordSchema = z.object({
  chief_complaint: z.string().describe('主诉（症状与病程）'),
  symptoms: z.array(z.string()).describe('症状列表'),
  tongue: z.string().describe('舌象'),
  pulse: z.string().describe('脉象'),
  sleep: z.string().describe('睡眠'),
  diet: z.string().describe('饮食'),
  emotion: z.string().describe('情志'),
  bowel_urine: z.string().describe('二便'),
  menstruation: z.string().describe('月经'),
  medical_history: z.array(z.string()).describe('既往史/相关病史'),
  key_points: z.array(z.string()).describe('辨证要点'),
});

const syndromeCandidateSchema = z.object({
  name: z.string().describe('证候名称（如：肝郁脾虚证）'),
  confidence: z.number().min(0).max(1).describe('置信度 0~1'),
  reasoning: z.string().describe('理由'),
});

const syndromesEnvelopeSchema = z.object({
  syndromes: z.array(syndromeCandidateSchema).max(5).describe('候选证候列表（最多 5 个）'),
});

const prescriptionSchema = z.object({
  formula_name: z.string().describe('方名/方剂名'),
  treatment_principle: z.string().describe('治则治法（如：疏肝健脾）'),
  herbs: z
    .array(
      z.object({
        name: z.string().describe('药名'),
        dose: z.string().describe('剂量（如：15g）'),
        function: z.string().describe('在本方中的作用'),
      })
    )
    .describe('药味与剂量'),
  modification_note: z.string().optional().describe('加减说明/医嘱'),
});

type ModelInfo = {
  modelId: string;
  provider: 'openai' | 'anthropic' | 'google-genai';
  model: string;
};

const extractJsonText = (text: string): string => {
  const trimmed = text.trim();
  if (!trimmed) return trimmed;

  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fenced?.[1]) return fenced[1].trim();

  const startObj = trimmed.indexOf('{');
  const endObj = trimmed.lastIndexOf('}');
  if (startObj >= 0 && endObj > startObj) return trimmed.slice(startObj, endObj + 1);

  const startArr = trimmed.indexOf('[');
  const endArr = trimmed.lastIndexOf(']');
  if (startArr >= 0 && endArr > startArr) return trimmed.slice(startArr, endArr + 1);

  return trimmed;
};

const parseJsonWithSchema = <T>(schema: z.ZodType<T>, text: string): T => {
  const jsonText = extractJsonText(text);
  const parsed = JSON.parse(jsonText);
  return schema.parse(parsed);
};

const isStructuredOutputUnsupportedError = (err: unknown): boolean => {
  const message = err instanceof Error ? err.message : String(err);
  return /response_format|json_schema|tools|tool_choice|tool_call|function_call|functions|This response_format type is unavailable now/i.test(message);
};

const getModelInfo = (): ModelInfo => {
  const value = (process.env.AI_MODEL || '').trim();
  if (!value) {
    throw new Error('Missing AI_MODEL. Set AI_MODEL to "{provider}:{model}", e.g. "openai:gpt-4o-mini".');
  }

  const idx = value.indexOf(':');
  if (idx <= 0 || idx === value.length - 1) {
    throw new Error('Invalid AI_MODEL. Expected "{provider}:{model}", e.g. "google-genai:gemini-2.5-flash-lite".');
  }

  const provider = value.slice(0, idx).trim();
  const model = value.slice(idx + 1).trim();

  if (provider !== 'openai' && provider !== 'anthropic' && provider !== 'google-genai') {
    throw new Error(`Unsupported AI provider "${provider}". Use one of: openai | anthropic | google-genai.`);
  }
  if (!model) throw new Error('Invalid AI_MODEL. Model name is empty.');

  return { modelId: value, provider, model };
};

const getApiKeyForProvider = (provider: ModelInfo['provider']): string => {
  if (provider === 'google-genai') return (process.env.GOOGLE_API_KEY || '').trim();
  if (provider === 'openai') return (process.env.OPENAI_API_KEY || '').trim();
  return (process.env.ANTHROPIC_API_KEY || '').trim();
};

const getInitFieldsForProvider = (provider: ModelInfo['provider']): Record<string, any> => {
  const temperatureRaw = (process.env.AI_TEMPERATURE || '').trim();
  const temperature = temperatureRaw ? Number(temperatureRaw) : 0.2;

  const fields: Record<string, any> = {
    temperature: Number.isFinite(temperature) ? temperature : 0.2,
  };

  const apiKey = getApiKeyForProvider(provider);
  if (!apiKey) {
    const keyName = provider === 'google-genai' ? 'GOOGLE_API_KEY' : provider === 'openai' ? 'OPENAI_API_KEY' : 'ANTHROPIC_API_KEY';
    throw new Error(`Missing ${keyName} for provider "${provider}".`);
  }
  fields.apiKey = apiKey;

  if (provider === 'openai') {
    const baseURL = (process.env.OPENAI_BASE_URL || '').trim();
    if (baseURL) fields.configuration = { baseURL };
  }

  if (provider === 'anthropic') {
    const anthropicApiUrl = (process.env.ANTHROPIC_BASE_URL || '').trim();
    if (anthropicApiUrl) fields.anthropicApiUrl = anthropicApiUrl;
  }

  return fields;
};

let modelInstance: ChatOpenAI | ChatAnthropic | ChatGoogleGenerativeAI | null = null;
let modelInfoCache: ModelInfo | null = null;

const getModel = async () => {
  if (modelInstance) return modelInstance;

  const info = getModelInfo();
  modelInfoCache = info;
  const initFields = getInitFieldsForProvider(info.provider);

  if (info.provider === 'openai') {
    modelInstance = new ChatOpenAI({ model: info.model, ...initFields });
    return modelInstance;
  }

  if (info.provider === 'anthropic') {
    modelInstance = new ChatAnthropic({ model: info.model, ...initFields });
    return modelInstance;
  }

  modelInstance = new ChatGoogleGenerativeAI({ model: info.model, ...initFields });
  return modelInstance;
};

const asMessages = (userPrompt: string) => [
  { role: 'system' as const, content: SYSTEM_INSTRUCTION.trim() },
  { role: 'user' as const, content: userPrompt },
];

export const structureMedicalRecord = async (rawInput: string): Promise<StructuredRecord> => {
  const model = await getModel();
  const structuredOptions =
    modelInfoCache?.provider === 'openai' ? ({ method: 'functionCalling' } as const) : undefined;
  const runnable = model.withStructuredOutput(structuredRecordSchema, structuredOptions);

  const prompt = `请将以下“原始临床记录”整理为结构化病历。\n\n要求：\n- 缺失信息用空字符串 \"\" 或空数组 []\n- 仅依据提供内容，不要编造\n\n原始临床记录：\n${rawInput}`;

  try {
    const parsed = await runnable.invoke(asMessages(prompt));
    return parsed as unknown as StructuredRecord;
  } catch (err) {
    if (modelInfoCache?.provider !== 'openai' || !isStructuredOutputUnsupportedError(err)) throw err;

    const response = await model.invoke(
      asMessages(`${prompt}\n\n请只输出 JSON，不要输出任何额外文字。`)
    );
    return parseJsonWithSchema(structuredRecordSchema, String((response as any)?.text ?? ''));
  }
};

export const suggestSyndromes = async (record: StructuredRecord): Promise<SyndromeCandidate[]> => {
  const model = await getModel();
  const structuredOptions =
    modelInfoCache?.provider === 'openai' ? ({ method: 'functionCalling' } as const) : undefined;
  const runnable = model.withStructuredOutput(syndromesEnvelopeSchema, structuredOptions);

  const prompt = `基于以下结构化病历，给出最多 5 个可能的中医证候（辨证），并为每个证候给出置信度(0~1)与理由。\n\n结构化病历：\n${JSON.stringify(record)}`;

  try {
    const parsed = await runnable.invoke(asMessages(prompt));
    const syndromes = (parsed as any)?.syndromes;
    return Array.isArray(syndromes) ? (syndromes as SyndromeCandidate[]) : [];
  } catch (err) {
    if (modelInfoCache?.provider !== 'openai' || !isStructuredOutputUnsupportedError(err)) throw err;

    const response = await model.invoke(
      asMessages(`${prompt}\n\n请只输出 JSON，格式为 {\"syndromes\": [...]}，不要输出任何额外文字。`)
    );
    const parsed = parseJsonWithSchema(syndromesEnvelopeSchema, String((response as any)?.text ?? ''));
    return parsed.syndromes;
  }
};

export const generatePrescription = async (syndrome: SyndromeCandidate, record: StructuredRecord): Promise<Prescription> => {
  const model = await getModel();
  const structuredOptions =
    modelInfoCache?.provider === 'openai' ? ({ method: 'functionCalling' } as const) : undefined;
  const runnable = model.withStructuredOutput(prescriptionSchema, structuredOptions);

  const prompt = `基于辨证“${syndrome.name}”以及患者具体情况，给出建议方药方案。\n\n要求：\n- 给出方名（如未知可用“拟方”）\n- herbs 每味包含 name/dose/function\n- 用量用克数，如 15g\n\n患者病历：\n${JSON.stringify(record)}`;

  try {
    const parsed = await runnable.invoke(asMessages(prompt));
    return {
      ...(parsed as any),
      confirmed: false,
      version: 1,
    } as Prescription;
  } catch (err) {
    if (modelInfoCache?.provider !== 'openai' || !isStructuredOutputUnsupportedError(err)) throw err;

    const response = await model.invoke(
      asMessages(`${prompt}\n\n请只输出 JSON，不要输出任何额外文字。`)
    );
    const parsed = parseJsonWithSchema(prescriptionSchema, String((response as any)?.text ?? ''));
    return { ...(parsed as any), confirmed: false, version: 1 } as Prescription;
  }
};

export const generateMedicalAdvice = async (record: ConsultationRecord): Promise<string> => {
  const model = await getModel();

  const prompt = `请基于本次接诊，生成“患者可理解”的医嘱建议（避免术语堆砌），包含：饮食、情志、作息、用药方法与注意事项。\n\n辨证：${record.selectedSyndrome?.name || ''}\n方剂：${record.prescription?.formula_name || ''}`;

  const response = await model.invoke(asMessages(prompt));
  return (response as any)?.text?.trim?.() || '';
};
