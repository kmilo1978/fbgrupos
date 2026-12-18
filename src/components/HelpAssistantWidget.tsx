import React, { useState } from 'react';
import { MessageCircleQuestion, X, Send } from 'lucide-react';
import type { AppSnapshot } from '../services/bridge';
import { bridge } from '../services/bridge';
import manualMd from '../../docs/MANUAL_DE_USUARIO.md?raw';

interface HelpMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  source?: 'ai' | 'local';
}

interface HelpAssistantWidgetProps {
  snapshot: AppSnapshot;
}

const QUICK_QUESTIONS = [
  '¿Cómo conecto mi Facebook?',
  '¿Para qué sirve el Modo prueba?',
  '¿Cómo escaneo y me uno a grupos?',
  '¿Cómo uso Oportunidades IA y UTM?',
];

export const HelpAssistantWidget: React.FC<HelpAssistantWidgetProps> = ({ snapshot }) => {
  const [open, setOpen] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<HelpMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Hola, soy tu asistente de FBGrupos. Conozco todas las secciones, switches y agentes del sistema. ¿En qué te ayudo?',
      source: 'local',
    },
  ]);

  const sendQuestion = async (raw: string) => {
    const q = raw.trim();
    if (!q || loading) return;
    setInput('');
    setMessages((prev) => [...prev, { id: crypto.randomUUID(), role: 'user', text: q }]);
    setLoading(true);
    const ctx = {
      accountsCount: snapshot.accounts.length,
      connectedAccounts: snapshot.accounts.filter((a) => a.status === 'connected').length,
      groupsCount: snapshot.destinations.filter((d) => d.kind === 'group').length,
      pagesCount: snapshot.destinations.filter((d) => d.kind === 'page').length,
      campaignsCount: snapshot.campaigns.length,
      aiConfigured: Boolean(snapshot.aiConfig.apiKey.trim()),
    };
    const res = await bridge.ai.askHelp(snapshot.aiConfig, q, manualMd, ctx);
    setLoading(false);
    setMessages((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        role: 'assistant',
        text: res.answer,
        source: res.source,
      },
    ]);
  };

  if (dismissed) return null;

  return (
    <>
      {!open && (
        <div className="fixed bottom-4 right-4 z-40">
          <button
            type="button"
            onClick={() => setOpen(true)}
            title="Abrir Asistente FBGrupos"
            className="w-11 h-11 rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 flex items-center justify-center transition-transform hover:scale-105"
          >
            <MessageCircleQuestion className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setDismissed(true);
            }}
            title="Cerrar burbuja"
            className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-[#121A1F] border border-[#1E2A31] hover:bg-red-500 text-slate-300 hover:text-white flex items-center justify-center"
          >
            <X className="w-2.5 h-2.5" />
          </button>
        </div>
      )}

      {open && (
        <div className="fixed bottom-5 right-5 z-50 w-[340px] max-w-[calc(100vw-2rem)] h-[460px] bg-[#121A1F] border border-[#1E2A31] rounded-xl flex flex-col overflow-hidden view-enter">
          <div className="px-4 py-3 border-b border-[#1E2A31] bg-[#0E1519] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MessageCircleQuestion className="w-4 h-4 text-emerald-400" />
              <div>
                <div className="text-xs font-semibold text-white">Asistente FBGrupos</div>
                <div className="text-[10px] text-slate-400">
                  {snapshot.aiConfig.apiKey.trim() ? 'IA + Manual del sistema' : 'Modo local (Manual)'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="p-1 rounded hover:bg-slate-800 text-slate-400"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`text-xs rounded-lg p-2.5 whitespace-pre-wrap leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-100 ml-6'
                    : 'bg-[#0B1114] border border-[#1E2A31] text-slate-200 mr-4'
                }`}
              >
                {m.text}
                {m.role === 'assistant' && m.source && (
                  <div className="text-[9px] text-slate-500 mt-1 uppercase">
                    {m.source === 'ai' ? 'Respuesta IA' : 'Manual local'}
                  </div>
                )}
              </div>
            ))}
            {loading && (
              <div className="text-xs text-slate-400 px-2">Pensando…</div>
            )}
          </div>

          <div className="px-3 pb-2 flex flex-wrap gap-1">
            {QUICK_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => void sendQuestion(q)}
                className="text-[10px] px-2 py-1 rounded bg-[#0B1114] border border-[#1E2A31] hover:border-emerald-500/40 text-slate-300"
              >
                {q}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendQuestion(input);
            }}
            className="p-3 border-t border-[#1E2A31] flex gap-2 bg-[#0E1519]"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Escribe tu duda…"
              className="flex-1 bg-[#0B1114] border border-[#1E2A31] rounded-lg px-3 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              disabled={!input.trim() || loading}
              className="p-2 rounded-lg bg-emerald-500 disabled:opacity-40 text-slate-950"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}
    </>
  );
};
