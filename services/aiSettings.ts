import * as z from 'zod';

export type AiProvider = 'openai' | 'anthropic' | 'google-genai';

const aiProviderSchema = z.enum(['openai', 'anthropic', 'google-genai']);

const aiSettingsSchema = z
  .object({
    provider: aiProviderSchema.optional(),
    model: z.string().optional(),
    temperature: z.number().min(0).max(2).optional(),

    openaiApiKey: z.string().optional(),
    openaiBaseUrl: z.string().optional(),

    anthropicApiKey: z.string().optional(),
    anthropicBaseUrl: z.string().optional(),

    googleApiKey: z.string().optional(),
  })
  .strict();

export type AiSettings = z.infer<typeof aiSettingsSchema>;

const STORAGE_KEY = 'tcm_ai_settings_v1';

const trimOrUndefined = (value: unknown): string | undefined => {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed ? trimmed : undefined;
};

const numberOrUndefined = (value: unknown): number | undefined => {
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined;
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : undefined;
};

const normalizeAiSettings = (settings: AiSettings): AiSettings => ({
  provider: settings.provider,
  model: trimOrUndefined(settings.model),
  temperature:
    typeof settings.temperature === 'number' &&
    Number.isFinite(settings.temperature) &&
    settings.temperature >= 0 &&
    settings.temperature <= 2
      ? settings.temperature
      : undefined,
  openaiApiKey: trimOrUndefined(settings.openaiApiKey),
  openaiBaseUrl: trimOrUndefined(settings.openaiBaseUrl),
  anthropicApiKey: trimOrUndefined(settings.anthropicApiKey),
  anthropicBaseUrl: trimOrUndefined(settings.anthropicBaseUrl),
  googleApiKey: trimOrUndefined(settings.googleApiKey),
});

const getEnvString = (value: unknown): string => (typeof value === 'string' ? value : '');

const ENV_DEFAULTS: AiSettings = (() => {
  const modelId = getEnvString(process.env.AI_MODEL).trim();
  let provider: AiProvider | undefined;
  let model: string | undefined;

  if (modelId) {
    const idx = modelId.indexOf(':');
    if (idx > 0 && idx < modelId.length - 1) {
      const maybeProvider = modelId.slice(0, idx).trim();
      const maybeModel = modelId.slice(idx + 1).trim();
      if (aiProviderSchema.safeParse(maybeProvider).success) {
        provider = maybeProvider as AiProvider;
      }
      model = maybeModel || undefined;
    }
  }

  return normalizeAiSettings({
    provider,
    model,
    temperature: numberOrUndefined(getEnvString(process.env.AI_TEMPERATURE)),
    googleApiKey: trimOrUndefined(getEnvString(process.env.GOOGLE_API_KEY)),
    openaiApiKey: trimOrUndefined(getEnvString(process.env.OPENAI_API_KEY)),
    openaiBaseUrl: trimOrUndefined(getEnvString(process.env.OPENAI_BASE_URL)),
    anthropicApiKey: trimOrUndefined(getEnvString(process.env.ANTHROPIC_API_KEY)),
    anthropicBaseUrl: trimOrUndefined(getEnvString(process.env.ANTHROPIC_BASE_URL)),
  });
})();

export const getEnvAiDefaults = (): AiSettings => ENV_DEFAULTS;

export const getAiSettings = (): AiSettings => {
  if (typeof localStorage === 'undefined') return {};
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return {};

  try {
    const json = JSON.parse(raw);
    const parsed = aiSettingsSchema.safeParse(json);
    if (!parsed.success) return {};
    return normalizeAiSettings(parsed.data);
  } catch {
    return {};
  }
};

export const setAiSettings = (settings: AiSettings): void => {
  if (typeof localStorage === 'undefined') return;
  const normalized = normalizeAiSettings(settings);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
};

export const clearAiSettings = (): void => {
  if (typeof localStorage === 'undefined') return;
  localStorage.removeItem(STORAGE_KEY);
};

export type ResolvedAiModelInfo = {
  provider: AiProvider;
  model: string;
  modelId: string;
};

export const resolveAiModelInfo = (): ResolvedAiModelInfo => {
  const env = getEnvAiDefaults();
  const overrides = getAiSettings();

  const provider = overrides.provider ?? env.provider;
  const model = trimOrUndefined(overrides.model) ?? env.model;

  if (!provider || !model) {
    throw new Error('Missing AI model. Configure it in 系统设置 → AI 服务, or set AI_MODEL in .env.local.');
  }

  return { provider, model, modelId: `${provider}:${model}` };
};

export const resolveAiTemperature = (): number => {
  const env = getEnvAiDefaults();
  const overrides = getAiSettings();
  const candidate = numberOrUndefined(overrides.temperature) ?? numberOrUndefined(env.temperature);
  const temperature = candidate ?? 0.2;
  return Number.isFinite(temperature) ? temperature : 0.2;
};

export const resolveAiApiKey = (provider: AiProvider): string => {
  const env = getEnvAiDefaults();
  const overrides = getAiSettings();

  const key =
    provider === 'google-genai'
      ? trimOrUndefined(overrides.googleApiKey) ?? trimOrUndefined(env.googleApiKey)
      : provider === 'openai'
        ? trimOrUndefined(overrides.openaiApiKey) ?? trimOrUndefined(env.openaiApiKey)
        : trimOrUndefined(overrides.anthropicApiKey) ?? trimOrUndefined(env.anthropicApiKey);

  if (!key) {
    const keyName =
      provider === 'google-genai'
        ? 'GOOGLE_API_KEY'
        : provider === 'openai'
          ? 'OPENAI_API_KEY'
          : 'ANTHROPIC_API_KEY';
    throw new Error(`Missing ${keyName} for provider "${provider}".`);
  }

  return key;
};

export const resolveOpenAiBaseUrl = (): string | undefined => {
  const env = getEnvAiDefaults();
  const overrides = getAiSettings();
  return trimOrUndefined(overrides.openaiBaseUrl) ?? trimOrUndefined(env.openaiBaseUrl);
};

export const resolveAnthropicBaseUrl = (): string | undefined => {
  const env = getEnvAiDefaults();
  const overrides = getAiSettings();
  return trimOrUndefined(overrides.anthropicBaseUrl) ?? trimOrUndefined(env.anthropicBaseUrl);
};
