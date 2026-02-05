import React, { useEffect, useMemo, useState } from 'react';
import type { AiProvider, AiSettings } from '../services/aiSettings';
import {
  clearAiSettings,
  getAiSettings,
  getEnvAiDefaults,
  setAiSettings,
} from '../services/aiSettings';

type Props = {
  open: boolean;
  onClose: () => void;
};

const PROVIDER_LABEL: Record<AiProvider, string> = {
  openai: 'OpenAI 兼容',
  anthropic: 'Anthropic',
  'google-genai': 'Gemini (google-genai)',
};

const MODEL_PRESETS: Record<AiProvider, string[]> = {
  openai: ['gpt-4o-mini', 'deepseek-chat', 'deepseek-reasoner'],
  anthropic: ['claude-3-5-sonnet-latest', 'claude-3-5-haiku-latest'],
  'google-genai': ['gemini-2.5-flash-lite', 'gemini-2.5-flash', 'gemini-2.5-pro'],
};

const trimToEmpty = (value: string): string => value.trim();

const numberOrEmpty = (value: number | undefined): string =>
  typeof value === 'number' && Number.isFinite(value) ? String(value) : '';

export const SettingsModal: React.FC<Props> = ({ open, onClose }) => {
  const envDefaults = useMemo(() => getEnvAiDefaults(), []);

  const [provider, setProvider] = useState<AiProvider | ''>('');
  const [model, setModel] = useState('');
  const [temperature, setTemperature] = useState('');

  const [openaiApiKey, setOpenaiApiKey] = useState('');
  const [openaiBaseUrl, setOpenaiBaseUrl] = useState('');
  const [anthropicApiKey, setAnthropicApiKey] = useState('');
  const [anthropicBaseUrl, setAnthropicBaseUrl] = useState('');
  const [googleApiKey, setGoogleApiKey] = useState('');

  const [showKey, setShowKey] = useState(false);

  const effectiveProvider = (provider || envDefaults.provider) ?? undefined;
  const effectiveModel = trimToEmpty(model) || envDefaults.model || '';
  const effectiveModelId =
    effectiveProvider && effectiveModel ? `${effectiveProvider}:${effectiveModel}` : '未配置';

  useEffect(() => {
    if (!open) return;

    const stored = getAiSettings();
    setProvider(stored.provider ?? '');
    setModel(stored.model ?? '');
    setTemperature(numberOrEmpty(stored.temperature));

    setOpenaiApiKey(stored.openaiApiKey ?? '');
    setOpenaiBaseUrl(stored.openaiBaseUrl ?? '');
    setAnthropicApiKey(stored.anthropicApiKey ?? '');
    setAnthropicBaseUrl(stored.anthropicBaseUrl ?? '');
    setGoogleApiKey(stored.googleApiKey ?? '');

    setShowKey(false);
  }, [open]);

  if (!open) return null;

  const save = () => {
    const parsedTempRaw = trimToEmpty(temperature);
    const parsedTemp = parsedTempRaw ? Number(parsedTempRaw) : undefined;

    const next: AiSettings = {
      provider: provider || undefined,
      model: trimToEmpty(model) || undefined,
      temperature: Number.isFinite(parsedTemp as number) ? (parsedTemp as number) : undefined,

      openaiApiKey: trimToEmpty(openaiApiKey) || undefined,
      openaiBaseUrl: trimToEmpty(openaiBaseUrl) || undefined,
      anthropicApiKey: trimToEmpty(anthropicApiKey) || undefined,
      anthropicBaseUrl: trimToEmpty(anthropicBaseUrl) || undefined,
      googleApiKey: trimToEmpty(googleApiKey) || undefined,
    };

    setAiSettings(next);
    onClose();
  };

  const resetToEnv = () => {
    clearAiSettings();
    setProvider('');
    setModel('');
    setTemperature('');
    setOpenaiApiKey('');
    setOpenaiBaseUrl('');
    setAnthropicApiKey('');
    setAnthropicBaseUrl('');
    setGoogleApiKey('');
    setShowKey(false);
  };

  const providerForKey: AiProvider | undefined = effectiveProvider;
  const activeKeyValue =
    providerForKey === 'openai'
      ? openaiApiKey
      : providerForKey === 'anthropic'
        ? anthropicApiKey
        : providerForKey === 'google-genai'
          ? googleApiKey
          : '';

  const setActiveKeyValue = (value: string) => {
    if (providerForKey === 'openai') return setOpenaiApiKey(value);
    if (providerForKey === 'anthropic') return setAnthropicApiKey(value);
    if (providerForKey === 'google-genai') return setGoogleApiKey(value);
  };

  const activeBaseUrlValue =
    providerForKey === 'openai'
      ? openaiBaseUrl
      : providerForKey === 'anthropic'
        ? anthropicBaseUrl
        : '';

  const setActiveBaseUrlValue = (value: string) => {
    if (providerForKey === 'openai') return setOpenaiBaseUrl(value);
    if (providerForKey === 'anthropic') return setAnthropicBaseUrl(value);
  };

  const envKeyExists =
    providerForKey === 'openai'
      ? !!envDefaults.openaiApiKey
      : providerForKey === 'anthropic'
        ? !!envDefaults.anthropicApiKey
        : providerForKey === 'google-genai'
          ? !!envDefaults.googleApiKey
          : false;

  const envBaseUrl = providerForKey === 'openai' ? envDefaults.openaiBaseUrl : envDefaults.anthropicBaseUrl;

  const modelPresets = providerForKey ? MODEL_PRESETS[providerForKey] : [];

  return (
    <div className="fixed inset-0 z-[120]">
      <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm" onClick={onClose} />

      <div className="absolute inset-x-0 top-16 mx-auto w-full max-w-2xl px-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden animate-fade-in-up">
          {/* Header */}
          <div className="px-6 py-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-extrabold text-slate-800 dark:text-slate-100 tracking-tight">系统设置</h2>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                AI 配置优先使用此处设置；留空则回退到 <code className="font-mono">.env.local</code>
              </div>
            </div>
            <button
              onClick={onClose}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              aria-label="关闭"
            >
              ✕
            </button>
          </div>

          {/* Body */}
          <div className="px-6 py-6 space-y-6 max-h-[70vh] overflow-y-auto">
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
              <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">当前模型</div>
              <div className="mt-1 font-mono text-sm text-slate-700 dark:text-slate-200">{effectiveModelId}</div>
            </div>

            <section>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-extrabold text-slate-700 dark:text-slate-200 tracking-tight">AI 服务</h3>
                <button
                  onClick={resetToEnv}
                  className="text-xs font-bold text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 px-3 py-2 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  清除覆盖
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-500 dark:text-slate-400">Provider</label>
                  <select
                    value={provider}
                    onChange={(e) => {
                      const next = e.target.value as AiProvider | '';
                      setProvider(next);
                      setShowKey(false);
                      if (!trimToEmpty(model) && next) {
                        const preset = MODEL_PRESETS[next]?.[0];
                        if (preset) setModel(preset);
                      }
                    }}
                    className="w-full bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500 transition-colors"
                  >
                    <option value="">跟随 .env.local</option>
                    <option value="openai">{PROVIDER_LABEL.openai}</option>
                    <option value="anthropic">{PROVIDER_LABEL.anthropic}</option>
                    <option value="google-genai">{PROVIDER_LABEL['google-genai']}</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-500 dark:text-slate-400">Model</label>
                  <input
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    list="ai-model-suggestions"
                    placeholder={envDefaults.model ? `跟随 .env.local（${envDefaults.model}）` : '例如：gpt-4o-mini'}
                    className="w-full bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500 transition-colors font-mono"
                  />
                  <datalist id="ai-model-suggestions">
                    {modelPresets.map((m) => (
                      <option key={m} value={m} />
                    ))}
                  </datalist>
                </div>

                <div className="space-y-2 sm:col-span-2">
                  <label className="text-xs font-bold text-slate-500 dark:text-slate-400">Temperature</label>
                  <div className="flex items-center gap-3">
                    <input
                      type="range"
                      min={0}
                      max={2}
                      step={0.1}
                      value={temperature || '0.2'}
                      onChange={(e) => setTemperature(e.target.value)}
                      className="flex-1 accent-teal-600"
                    />
                    <input
                      value={temperature}
                      onChange={(e) => setTemperature(e.target.value)}
                      placeholder={envDefaults.temperature !== undefined ? String(envDefaults.temperature) : '0.2'}
                      className="w-24 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500 transition-colors font-mono"
                      inputMode="decimal"
                    />
                  </div>
                </div>

                <div className="space-y-2 sm:col-span-2">
                  <label className="text-xs font-bold text-slate-500 dark:text-slate-400">API Key</label>
                  <div className="flex gap-2">
                    <input
                      type={showKey ? 'text' : 'password'}
                      value={activeKeyValue}
                      onChange={(e) => setActiveKeyValue(e.target.value)}
                      placeholder={
                        envKeyExists ? '留空则使用 .env.local（已设置）' : '留空则使用 .env.local（未设置）'
                      }
                      className="flex-1 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500 transition-colors font-mono"
                    />
                    <button
                      onClick={() => setShowKey((v) => !v)}
                      className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                      type="button"
                    >
                      {showKey ? '隐藏' : '显示'}
                    </button>
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    API Key 将保存到浏览器 <code className="font-mono">localStorage</code>（仅建议本地使用）
                  </div>
                </div>

                {(providerForKey === 'openai' || providerForKey === 'anthropic') && (
                  <div className="space-y-2 sm:col-span-2">
                    <label className="text-xs font-bold text-slate-500 dark:text-slate-400">API URL / Base URL</label>
                    <input
                      value={activeBaseUrlValue}
                      onChange={(e) => setActiveBaseUrlValue(e.target.value)}
                      placeholder={envBaseUrl ? `跟随 .env.local（${envBaseUrl}）` : '例如：https://api.deepseek.com/v1'}
                      className="w-full bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-500 transition-colors font-mono"
                    />
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      OpenAI 兼容接口请填写完整 base url（如含 <code className="font-mono">/v1</code>）
                    </div>
                  </div>
                )}
              </div>
            </section>
          </div>

          {/* Footer */}
          <div className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-3 bg-white/70 dark:bg-slate-900/50 backdrop-blur">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              type="button"
            >
              取消
            </button>
            <button
              onClick={save}
              className="px-4 py-2 rounded-xl text-sm font-bold text-white bg-teal-600 hover:bg-teal-700 transition-colors shadow-sm"
              type="button"
            >
              保存
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

