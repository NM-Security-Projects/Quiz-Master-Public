import React, { useState, useEffect, useMemo } from 'react';
import { X, Key, Sparkles, Check, Trash2, Eye, EyeOff, ShieldCheck, ExternalLink, Globe, Cpu, RefreshCw, Loader2, RotateCcw } from 'lucide-react';
import {
  AIProvider,
  ApiKeyStatus,
  ModelOption,
  DEFAULT_GEMINI_MODEL,
  DEFAULT_OPENAI_MODEL,
  RECOMMENDED_MODELS,
  getApiKeyStatus,
  saveApiKey,
  clearApiKey,
  setPreferredProvider,
  saveSelectedModel,
  fetchAvailableModels,
} from '../services/aiService';

interface AISettingsModalProps {
  onClose: () => void;
}

export const AISettingsModal: React.FC<AISettingsModalProps> = ({ onClose }) => {
  const [status, setStatus] = useState<ApiKeyStatus>(() => getApiKeyStatus());
  const [selectedTab, setSelectedTab] = useState<AIProvider>(() => getApiKeyStatus().activeProvider || 'GEMINI');
  const [keyInput, setKeyInput] = useState('');
  const [showInput, setShowInput] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  // Model selection state
  const [fetchedModels, setFetchedModels] = useState<Record<AIProvider, ModelOption[]>>({ GEMINI: [], OPENAI: [] });
  const [isLoadingModels, setIsLoadingModels] = useState(false);
  const [modelFetchError, setModelFetchError] = useState<string | null>(null);
  const [customModelInput, setCustomModelInput] = useState('');
  const [showCustomModel, setShowCustomModel] = useState(false);

  const refreshStatus = () => {
    setStatus(getApiKeyStatus());
  };

  useEffect(() => {
    const onUpdate = () => refreshStatus();
    window.addEventListener('qm_key_updated', onUpdate);
    return () => window.removeEventListener('qm_key_updated', onUpdate);
  }, []);

  const flashNotice = (msg: string) => {
    setSavedNotice(msg);
    setTimeout(() => setSavedNotice(null), 2500);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!keyInput.trim()) return;
    saveApiKey(selectedTab, keyInput.trim());
    setKeyInput('');
    setShowInput(false);
    setModelFetchError(null);
    refreshStatus();
    flashNotice(`${selectedTab === 'GEMINI' ? 'Gemini' : 'OpenAI'} API key saved and set as active.`);
  };

  const handleClear = (provider: AIProvider) => {
    clearApiKey(provider);
    refreshStatus();
    flashNotice(`${provider === 'GEMINI' ? 'Gemini' : 'OpenAI'} key removed from this browser.`);
  };

  const handleActivate = (provider: AIProvider) => {
    setPreferredProvider(provider);
    refreshStatus();
    flashNotice(`Switched active provider to ${provider === 'GEMINI' ? 'Google Gemini' : 'OpenAI'}.`);
  };

  const handleModelChange = (modelId: string) => {
    saveSelectedModel(selectedTab, modelId);
    refreshStatus();
    flashNotice(`Model updated to ${modelId}.`);
  };

  const handleCustomModelSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customModelInput.trim()) return;
    const cleaned = customModelInput.trim().replace(/^models\//, '');
    saveSelectedModel(selectedTab, cleaned);
    setCustomModelInput('');
    setShowCustomModel(false);
    refreshStatus();
    flashNotice(`Custom model set to ${cleaned}.`);
  };

  const handleResetDefaultModel = () => {
    const defaultModel = selectedTab === 'GEMINI' ? DEFAULT_GEMINI_MODEL : DEFAULT_OPENAI_MODEL;
    saveSelectedModel(selectedTab, '');
    refreshStatus();
    flashNotice(`Reset model to default (${defaultModel}).`);
  };

  const handleLoadLiveModels = async () => {
    setIsLoadingModels(true);
    setModelFetchError(null);
    try {
      const models = await fetchAvailableModels(selectedTab);
      if (models.length === 0) {
        setModelFetchError('No compatible text models were returned for this API key.');
      } else {
        setFetchedModels(prev => ({ ...prev, [selectedTab]: models }));
        flashNotice(`Loaded ${models.length} live ${selectedTab === 'GEMINI' ? 'Gemini' : 'OpenAI'} models.`);
      }
    } catch (err: any) {
      setModelFetchError(err?.message || 'Failed to fetch available models.');
    } finally {
      setIsLoadingModels(false);
    }
  };

  const isSelectedConfigured = selectedTab === 'GEMINI' ? status.geminiConfigured : status.openaiConfigured;
  const selectedMasked = selectedTab === 'GEMINI' ? status.geminiMasked : status.openaiMasked;
  const selectedSource = selectedTab === 'GEMINI' ? status.geminiSource : status.openaiSource;
  const isSelectedActive = status.activeProvider === selectedTab;
  const currentModel = selectedTab === 'GEMINI' ? status.geminiModel : status.openaiModel;
  const defaultModel = selectedTab === 'GEMINI' ? DEFAULT_GEMINI_MODEL : DEFAULT_OPENAI_MODEL;

  const modelOptions = useMemo(() => {
    const base = RECOMMENDED_MODELS[selectedTab];
    const live = fetchedModels[selectedTab];
    const map = new Map<string, ModelOption>();
    base.forEach(m => map.set(m.id, m));
    live.forEach(m => {
      if (!map.has(m.id)) map.set(m.id, m);
    });
    if (currentModel && !map.has(currentModel)) {
      map.set(currentModel, { id: currentModel, label: `${currentModel} (Custom)` });
    }
    return Array.from(map.values());
  }, [selectedTab, fetchedModels, currentModel]);

  return (
    <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-300">
      <div className="bg-white dark:bg-slate-900 w-full max-w-xl max-h-[90vh] rounded-[2.5rem] shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden animate-in zoom-in-95 duration-300">
        {/* Header */}
        <div className="px-8 py-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-800/20">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-brand-600 rounded-2xl text-white shadow-lg shadow-brand-500/20">
              <Key size={22} />
            </div>
            <div>
              <h2 className="text-xl font-black text-slate-800 dark:text-white uppercase tracking-tight">AI Settings</h2>
              <p className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest flex items-center gap-1.5 mt-0.5">
                <span className={`w-2 h-2 rounded-full ${status.activeProvider ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                {status.activeProvider
                  ? `Active: ${status.activeProvider === 'GEMINI' ? `Gemini (${status.geminiModel})` : `OpenAI (${status.openaiModel})`}`
                  : 'No API Key Configured'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close AI Settings"
            className="p-2 rounded-xl hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-400 transition-colors"
          >
            <X size={22} />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 md:p-8 space-y-6 overflow-y-auto scrollbar-thin scrollbar-thumb-slate-200 dark:scrollbar-thumb-slate-700">
          {/* Provider Switcher */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => { setSelectedTab('GEMINI'); setKeyInput(''); setModelFetchError(null); setShowCustomModel(false); }}
              className={`p-4 rounded-2xl border-2 text-left transition-all ${
                selectedTab === 'GEMINI'
                  ? 'border-brand-500 bg-brand-50 dark:bg-brand-900/20 shadow-sm'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-black uppercase tracking-tight text-slate-800 dark:text-white flex items-center gap-1.5">
                  <Sparkles size={13} className="text-brand-500" /> Google Gemini
                </span>
                {status.geminiConfigured && (
                  <span className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded ${status.activeProvider === 'GEMINI' ? 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'}`}>
                    {status.activeProvider === 'GEMINI' ? 'Active' : 'Saved'}
                  </span>
                )}
              </div>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold leading-snug flex items-center gap-1">
                <Globe size={10} className="shrink-0 text-cyan-500" /> Supports live Web Grounding
              </p>
            </button>

            <button
              type="button"
              onClick={() => { setSelectedTab('OPENAI'); setKeyInput(''); setModelFetchError(null); setShowCustomModel(false); }}
              className={`p-4 rounded-2xl border-2 text-left transition-all ${
                selectedTab === 'OPENAI'
                  ? 'border-brand-500 bg-brand-50 dark:bg-brand-900/20 shadow-sm'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-black uppercase tracking-tight text-slate-800 dark:text-white">
                  OpenAI
                </span>
                {status.openaiConfigured && (
                  <span className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded ${status.activeProvider === 'OPENAI' ? 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'}`}>
                    {status.activeProvider === 'OPENAI' ? 'Active' : 'Saved'}
                  </span>
                )}
              </div>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold leading-snug">
                Explanations, roadmaps &amp; analysis
              </p>
            </button>
          </div>

          {/* Current Key Status Card */}
          {isSelectedConfigured && (
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-0.5">
                  Saved Key ({selectedSource === 'local' ? 'Browser Storage' : 'Environment'})
                </div>
                <div className="font-mono text-xs font-bold text-slate-700 dark:text-slate-200 truncate">
                  {selectedMasked}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {!isSelectedActive && (
                  <button
                    type="button"
                    onClick={() => handleActivate(selectedTab)}
                    className="px-3 py-1.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-[10px] font-black uppercase tracking-wider transition-colors"
                  >
                    Use This
                  </button>
                )}
                {selectedSource === 'local' && (
                  <button
                    type="button"
                    onClick={() => handleClear(selectedTab)}
                    title="Remove saved key"
                    className="p-2 rounded-xl text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                  >
                    <Trash2 size={15} />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Input Form */}
          <form onSubmit={handleSave} className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <label className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500 dark:text-slate-300">
                {isSelectedConfigured ? 'Replace' : 'Enter'} {selectedTab === 'GEMINI' ? 'Gemini' : 'OpenAI'} API Key
              </label>
              <a
                href={selectedTab === 'GEMINI' ? 'https://aistudio.google.com/apikey' : 'https://platform.openai.com/api-keys'}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[10px] font-bold text-brand-600 dark:text-brand-400 hover:underline flex items-center gap-1"
              >
                Get API Key <ExternalLink size={10} />
              </a>
            </div>
            <div className="flex gap-2">
              <div className="relative flex-grow">
                <input
                  type={showInput ? 'text' : 'password'}
                  value={keyInput}
                  onChange={(e) => setKeyInput(e.target.value)}
                  placeholder={selectedTab === 'GEMINI' ? 'AIzaSy...' : 'sk-...'}
                  className="w-full pl-4 pr-10 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono text-slate-800 dark:text-slate-100 focus:outline-none focus:border-brand-500"
                />
                <button
                  type="button"
                  onClick={() => setShowInput(!showInput)}
                  aria-label={showInput ? 'Hide API Key' : 'Show API Key'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  {showInput ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
              <button
                type="submit"
                disabled={!keyInput.trim()}
                className="px-5 py-3 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-black uppercase tracking-wider transition-colors flex items-center gap-1.5 shrink-0"
              >
                <Check size={14} /> Save
              </button>
            </div>
          </form>

          {/* Model Selection Section */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between px-1">
              <label className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500 dark:text-slate-300 flex items-center gap-1.5">
                <Cpu size={12} className="text-brand-500" /> Model Selection
              </label>
              <div className="flex items-center gap-2">
                {currentModel !== defaultModel && (
                  <button
                    type="button"
                    onClick={handleResetDefaultModel}
                    className="text-[10px] font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 flex items-center gap-1"
                    title={`Reset to ${defaultModel}`}
                  >
                    <RotateCcw size={10} /> Reset
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleLoadLiveModels}
                  disabled={!isSelectedConfigured || isLoadingModels}
                  className="text-[10px] font-bold text-brand-600 dark:text-brand-400 hover:underline disabled:opacity-40 disabled:no-underline flex items-center gap-1"
                  title="Query live models available on your API key"
                >
                  {isLoadingModels ? <Loader2 size={10} className="animate-spin" /> : <RefreshCw size={10} />}
                  Fetch Live Models
                </button>
              </div>
            </div>

            <div className="flex gap-2">
              <select
                value={currentModel}
                onChange={(e) => handleModelChange(e.target.value)}
                aria-label="Select AI Model"
                className="flex-grow px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:border-brand-500"
              >
                {modelOptions.map(opt => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => { setShowCustomModel(!showCustomModel); setCustomModelInput(currentModel); }}
                className="px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-brand-500 text-[10px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-300 transition-colors shrink-0"
              >
                Custom
              </button>
            </div>

            {showCustomModel && (
              <form onSubmit={handleCustomModelSave} className="flex gap-2 animate-in fade-in duration-150">
                <input
                  type="text"
                  value={customModelInput}
                  onChange={(e) => setCustomModelInput(e.target.value)}
                  placeholder={selectedTab === 'GEMINI' ? 'e.g. gemini-5-...' : 'e.g. gpt-5-...'}
                  className="flex-grow px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono text-slate-800 dark:text-slate-100 focus:outline-none focus:border-brand-500"
                />
                <button
                  type="submit"
                  disabled={!customModelInput.trim()}
                  className="px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-40 text-white text-[10px] font-black uppercase tracking-wider"
                >
                  Apply
                </button>
              </form>
            )}

            {modelFetchError && (
              <p className="text-[11px] font-medium text-red-500 dark:text-red-400 px-1">
                {modelFetchError}
              </p>
            )}
          </div>

          {savedNotice && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center gap-2 animate-in fade-in duration-200">
              <Check size={14} /> {savedNotice}
            </div>
          )}

          {/* Privacy Note */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 flex items-start gap-3">
            <ShieldCheck size={16} className="text-brand-500 shrink-0 mt-0.5" />
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed font-medium">
              Your API key and model preference are stored only in this browser&apos;s local storage and sent directly to Google or OpenAI when you invoke an AI feature. Quiz Master has no backend server.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
