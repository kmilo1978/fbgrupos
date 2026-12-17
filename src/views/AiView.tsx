import React, { useState } from 'react';
import { Save, Zap, RefreshCw, Eye, EyeOff } from 'lucide-react';
import type { AppSnapshot } from '../services/bridge';
import { bridge } from '../services/bridge';
import { AI_PROVIDER_PRESETS } from '../core/aiClient';
import type { AiConfig } from '../core/types';

interface AiViewProps {
  snapshot: AppSnapshot;
  onRefresh: () => Promise<void>;
}

export const AiView: React.FC<AiViewProps> = ({ snapshot, onRefresh }) => {
  const [config, setConfig] = useState<AiConfig>(snapshot.aiConfig);
  const [showKey, setShowKey] = useState(false);
  const [loadedModels, setLoadedModels] = useState<string[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const activePreset = AI_PROVIDER_PRESETS.find((p) => p.name === config.provider);

  const handleSelectProvider = (preset: (typeof AI_PROVIDER_PRESETS)[number]) => {
    setConfig((prev) => ({
      ...prev,
      provider: preset.name,
      endpoint: preset.endpoint,
      model: preset.models[0]?.id ?? prev.model,
    }));
  };

  const handleSave = async () => {
    await bridge.data.saveAiConfig(config);
    await onRefresh();
    setStatusMsg('Configuración de IA guardada localmente.');
  };

  const handleTest = async () => {
    setStatusMsg('Probando conexión…');
    const res = await bridge.ai.test(config);
    setStatusMsg(res.message);
  };

  const handleLoadModels = async () => {
    setStatusMsg('Cargando modelos de tu cuenta…');
    const res = await bridge.ai.models(config);
    if (res.ok) {
      setLoadedModels(res.models);
      setStatusMsg(`Se cargaron ${res.models.length} modelo(s).`);
    } else {
      setStatusMsg(`Error: ${res.error}`);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-white">Inteligencia IA</h1>
          <p className="text-sm text-slate-400">
            Conecta tu propia API compatible con OpenAI para generar variaciones únicas de cada publicación.
          </p>
        </div>
        <button
          type="button"
          onClick={handleSave}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 text-xs font-semibold"
        >
          <Save className="w-4 h-4" />
          Guardar cambios
        </button>
      </div>

      {statusMsg && (
        <div className="bg-[#121A1F] border border-[#1E2A31] text-slate-200 text-xs px-4 py-2.5 rounded-lg">
          {statusMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-[#121A1F] border border-[#1E2A31] rounded-xl p-5 space-y-4">
          <div className="space-y-2">
            <label className="block text-xs uppercase tracking-wider text-slate-400">
              Proveedor
            </label>
            <div className="flex flex-wrap gap-2">
              {AI_PROVIDER_PRESETS.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => handleSelectProvider(p)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
                    config.provider === p.name
                      ? 'bg-emerald-500/15 border-emerald-500 text-emerald-400'
                      : 'bg-[#0B1114] border-[#1E2A31] text-slate-300'
                  }`}
                >
                  {p.name}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs uppercase tracking-wider text-slate-400 mb-1.5">
              Endpoint (compatible OpenAI)
            </label>
            <input
              type="url"
              value={config.endpoint}
              onChange={(e) => setConfig({ ...config, endpoint: e.target.value })}
              className="w-full bg-[#0B1114] border border-[#1E2A31] rounded-lg px-3 py-2 text-xs font-mono text-slate-100"
            />
          </div>

          {activePreset && (
            <div className="space-y-1.5">
              <div className="text-xs uppercase tracking-wider text-slate-400">
                Modelos recomendados
              </div>
              <div className="flex flex-wrap gap-2">
                {activePreset.models.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setConfig({ ...config, model: m.id })}
                    className={`px-3 py-1.5 rounded-lg text-xs border text-left ${
                      config.model === m.id
                        ? 'bg-emerald-500/15 border-emerald-500 text-emerald-400'
                        : 'bg-[#0B1114] border-[#1E2A31] text-slate-300'
                    }`}
                  >
                    <div className="font-medium">{m.label}</div>
                    <div className="text-[10px] font-mono text-slate-500">{m.id}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs uppercase tracking-wider text-slate-400 mb-1.5">
                Modelo
              </label>
              <input
                type="text"
                value={config.model}
                onChange={(e) => setConfig({ ...config, model: e.target.value })}
                className="w-full bg-[#0B1114] border border-[#1E2A31] rounded-lg px-3 py-2 text-xs font-mono text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs uppercase tracking-wider text-slate-400 mb-1.5">
                API Key
              </label>
              <div className="relative">
                <input
                  type={showKey ? 'text' : 'password'}
                  value={config.apiKey}
                  onChange={(e) => setConfig({ ...config, apiKey: e.target.value })}
                  placeholder="sk-..."
                  className="w-full bg-[#0B1114] border border-[#1E2A31] rounded-lg pl-3 pr-9 py-2 text-xs font-mono text-slate-100"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((s) => !s)}
                  className="absolute right-2.5 top-2 text-slate-400"
                >
                  {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>

          {loadedModels.length > 0 && (
            <select
              value={config.model}
              onChange={(e) => setConfig({ ...config, model: e.target.value })}
              className="w-full bg-[#0B1114] border border-[#1E2A31] rounded-lg px-3 py-2 text-xs text-slate-200 font-mono"
            >
              {loadedModels.map((id) => (
                <option key={id} value={id}>
                  {id}
                </option>
              ))}
            </select>
          )}

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={handleLoadModels}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0B1114] border border-[#1E2A31] text-xs text-slate-200"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Cargar modelos de mi cuenta
            </button>
            <button
              type="button"
              onClick={handleTest}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0B1114] border border-emerald-500/40 text-xs text-emerald-400"
            >
              <Zap className="w-3.5 h-3.5" />
              Probar conexión
            </button>
          </div>
        </div>

        <div className="bg-[#121A1F] border border-[#1E2A31] rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-semibold text-white">¿Cómo funciona?</h2>
          <ol className="text-xs text-slate-400 space-y-2 list-decimal list-inside">
            <li>Escribes tu mensaje base una sola vez en «Publicar».</li>
            <li>Antes de cada destino, la IA genera una variación natural manteniendo enlaces y tono.</li>
            <li>Tu API key se guarda únicamente en este equipo.</li>
          </ol>
        </div>
      </div>
    </div>
  );
};
