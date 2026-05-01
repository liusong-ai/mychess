import { Globe, Lock, Server, Cpu } from 'lucide-react';
import type { ModelInfo } from '../api/lsStudio';
import { translations, type Lang, type TKey } from '../i18n';
import type { AiConfig, WarmupStatus } from '../types';

interface Props {
  label: string;
  config: AiConfig;
  onChange: (c: AiConfig) => void;
  models: ModelInfo[];
  modelsError: string | null;
  loadingModels: boolean;
  onRefresh: () => void;
  warmupStatus: WarmupStatus;
  lang: Lang;
}

export function ModelSelector({ label, config, onChange, models, modelsError, loadingModels, onRefresh, warmupStatus, lang }: Props) {
  const t = (key: TKey) => translations[lang][key];

  return (
    <div className="space-y-6">
      <div className="text-sm font-black text-slate-300 uppercase tracking-widest border-b border-slate-800 pb-3 flex items-center justify-between">
        <span>{label}</span>
        {warmupStatus === 'loading' && (
          <span className="text-[11px] font-bold text-yellow-400 animate-pulse normal-case tracking-normal">
            ⏳ {lang === 'zh' ? '模型加载中...' : 'Loading model...'}
          </span>
        )}
        {warmupStatus === 'ready' && (
          <span className="text-[11px] font-bold text-emerald-400 normal-case tracking-normal">
            ✓ {lang === 'zh' ? '模型就绪' : 'Model ready'}
          </span>
        )}
        {warmupStatus === 'error' && (
          <span className="text-[11px] font-bold text-red-400 normal-case tracking-normal">
            ✗ {lang === 'zh' ? '连接失败' : 'Connection failed'}
          </span>
        )}
      </div>

      <div className="space-y-3">
        <label className="text-[11px] font-black text-slate-500 flex items-center gap-2 uppercase tracking-[0.2em]">
          <Server size={12} /> {t('engine_type')}
        </label>
        <div className="grid grid-cols-3 gap-3">
          {(['LM Studio', 'Ollama', 'Custom'] as const).map(p => {
            const key = p.toLowerCase().replace(' ', '-');
            return (
              <button key={p} onClick={() => onChange({ ...config, provider: key })}
                className={`py-3 rounded-xl border-2 font-black text-xs uppercase tracking-widest transition-all ${
                  config.provider === key
                    ? 'border-indigo-600 bg-indigo-600/10 text-white'
                    : 'border-slate-800 bg-slate-950 text-slate-600 hover:text-slate-400 hover:border-slate-700'
                }`}>{p}</button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2">
        <label className="text-[11px] font-black text-slate-500 flex items-center gap-2 uppercase tracking-[0.2em]">
          <Globe size={12} /> {t('endpoint_label')}
        </label>
        <input type="text" value={config.endpoint}
          onChange={e => onChange({ ...config, endpoint: e.target.value })}
          className="w-full bg-slate-950 border-2 border-slate-800 px-4 py-3 rounded-xl focus:border-indigo-500 outline-none font-mono text-sm text-indigo-400 transition-colors"
          placeholder="http://localhost:1234/v1"
        />
      </div>

      <div className="space-y-2">
        <label className="text-[11px] font-black text-slate-500 flex items-center gap-2 uppercase tracking-[0.2em]">
          <Lock size={12} /> {t('api_token_label')}
        </label>
        <input type="password" value={config.apiKey}
          onChange={e => onChange({ ...config, apiKey: e.target.value })}
          className="w-full bg-slate-950 border-2 border-slate-800 px-4 py-3 rounded-xl focus:border-indigo-500 outline-none font-mono text-sm transition-colors"
          placeholder={t('api_token_placeholder')}
        />
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="text-[11px] font-black text-slate-500 flex items-center gap-2 uppercase tracking-[0.2em]">
            <Cpu size={12} /> {t('model_label')}
          </label>
          <button onClick={onRefresh} disabled={loadingModels}
            className="text-[11px] text-indigo-400 hover:text-indigo-300 font-bold uppercase tracking-wider disabled:opacity-40"
          >{loadingModels ? t('loading') : t('refresh_models')}</button>
        </div>
        {modelsError ? (
          <div className="text-red-400 text-xs p-3 bg-red-500/10 border border-red-500/20 rounded-xl">
            {t('connect_failed')}{modelsError}
            <input type="text" value={config.model}
              onChange={e => onChange({ ...config, model: e.target.value })}
              className="mt-2 w-full bg-slate-950 border border-slate-800 px-3 py-2 rounded-lg outline-none font-mono text-sm text-indigo-400"
              placeholder={t('manual_model_placeholder')}
            />
          </div>
        ) : models.length > 0 ? (
          <select value={config.model} onChange={e => onChange({ ...config, model: e.target.value })}
            className="w-full bg-slate-950 border-2 border-slate-800 px-4 py-3 rounded-xl focus:border-indigo-500 outline-none font-mono text-sm text-indigo-400 cursor-pointer"
          >
            <option value="" disabled>{t('select_model_placeholder')}</option>
            {models.map((m: ModelInfo) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        ) : (
          <input type="text" value={config.model}
            onChange={e => onChange({ ...config, model: e.target.value })}
            className="w-full bg-slate-950 border-2 border-slate-800 px-4 py-3 rounded-xl focus:border-indigo-500 outline-none font-mono text-sm text-indigo-400"
            placeholder={t('click_refresh_placeholder')}
          />
        )}
      </div>
    </div>
  );
}
