import React, { useMemo, useState } from 'react';
import {
  Shuffle,
  Sparkles,
  Plus,
  X,
  Check,
  Trash2,
  Copy,
  Globe,
  Link2,
  Clock,
} from 'lucide-react';
import type { AppSnapshot } from '../services/bridge';
import { bridge } from '../services/bridge';
import { buildRandomSearchUrl, buildUtmUrl } from '../core/opportunities';
import { findFollowUpCandidates, generateFollowUpMessage } from '../core/agents';
import { computeAccountUsage, isMetaInternalLink } from '../core/metaQuotas';
import type { OpportunityItem, OpportunityStatus, OpportunityTargetKind } from '../core/types';
import { Switch } from '../components/Switch';

interface OpportunitiesViewProps {
  snapshot: AppSnapshot;
  onRefresh: () => Promise<void>;
}

export const OpportunitiesView: React.FC<OpportunitiesViewProps> = ({
  snapshot,
  onRefresh,
}) => {
  const [targetKind, setTargetKind] = useState<OpportunityTargetKind>('post');
  const [keywordInput, setKeywordInput] = useState('');
  const [lastSearchKeyword, setLastSearchKeyword] = useState('');
  const [minComments, setMinComments] = useState(5);
  const [commentCount, setCommentCount] = useState(5);
  const [postUrl, setPostUrl] = useState('');
  const [postText, setPostText] = useState('');
  const [commentsText, setCommentsText] = useState('');
  const [businessContext, setBusinessContext] = useState('');
  const [includeLink, setIncludeLink] = useState(true);
  const [baseUrl, setBaseUrl] = useState('');
  const [utmCampaign, setUtmCampaign] = useState('oportunidades');
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [statusTab, setStatusTab] = useState<OpportunityStatus | 'all'>('pending');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [followUpMinHours, setFollowUpMinHours] = useState(0);
  const [followUpDrafts, setFollowUpDrafts] = useState<Record<string, string>>({});

  const followUpCandidates = useMemo(
    () => findFollowUpCandidates(snapshot.opportunities ?? [], followUpMinHours),
    [snapshot.opportunities, followUpMinHours],
  );

  const activeAccount = snapshot.accounts.find((a) => a.id === snapshot.activeAccountId);
  const activeUsage = useMemo(
    () => (activeAccount ? computeAccountUsage(activeAccount, snapshot.activityLogs) : null),
    [activeAccount, snapshot.activityLogs],
  );

  const keywords = snapshot.opportunityKeywords ?? [];

  const utmPreview = useMemo(
    () =>
      includeLink && baseUrl.trim()
        ? buildUtmUrl(baseUrl, {
            medium: targetKind,
            campaign: utmCampaign,
          })
        : '',
    [includeLink, baseUrl, targetKind, utmCampaign],
  );

  const filteredOpportunities = useMemo(() => {
    const list = snapshot.opportunities ?? [];
    if (statusTab === 'all') return list;
    return list.filter((o) => o.status === statusTab);
  }, [snapshot.opportunities, statusTab]);

  const handleAddKeyword = async (e: React.FormEvent) => {
    e.preventDefault();
    const k = keywordInput.trim();
    if (!k || keywords.includes(k)) return;
    await bridge.data.saveOpportunityKeywords([...keywords, k]);
    setKeywordInput('');
    await onRefresh();
  };

  const handleRandomSearch = async () => {
    const pick = buildRandomSearchUrl(keywords, targetKind);
    if (!pick) {
      setFeedback('Agrega al menos una palabra clave para buscar.');
      return;
    }
    setLastSearchKeyword(pick.keyword);
    await bridge.fb.openBrowser(snapshot.activeAccountId, pick.url);
    setFeedback(
      `Búsqueda aleatoria abierta (${targetKind === 'group' ? 'Grupos' : 'Posts'}): "${pick.keyword}".`,
    );
  };

  const handleAnalyze = async () => {
    setFeedback(null);
    setLoading(true);
    const id = crypto.randomUUID();
    const utmUrl =
      includeLink && baseUrl.trim()
        ? buildUtmUrl(baseUrl, {
            medium: targetKind,
            campaign: utmCampaign,
            content: id.slice(0, 8),
          })
        : '';

    const res = await bridge.ai.analyzeOpportunity(snapshot.aiConfig, {
      targetKind,
      postText,
      commentsText,
      commentCount,
      minComments,
      businessContext,
      includeLink,
      utmUrl,
    });
    setLoading(false);

    if (!res.ok) {
      setFeedback(res.error ?? res.reason);
      return;
    }

    const item: OpportunityItem = {
      id,
      targetKind,
      searchQuery: lastSearchKeyword,
      postUrl: postUrl.trim(),
      postText: postText.trim(),
      commentsText: commentsText.trim(),
      commentCount,
      intent: res.intent,
      intentReason: res.reason,
      suggestedReply: res.suggestedReply,
      includeLink,
      utmUrl,
      status: 'pending',
      createdAt: Date.now(),
    };
    await bridge.data.saveOpportunity(item);
    setPostText('');
    setCommentsText('');
    setPostUrl('');
    setStatusTab('pending');
    setFeedback(`Oportunidad clasificada como "${res.intent.toUpperCase()}" y enviada a aprobación.`);
    await onRefresh();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-white">Oportunidades IA</h1>
          <p className="text-sm text-slate-400">
            Búsquedas aleatorias en grupos o posts, filtro por mínimo de comentarios, respuestas IA con o sin UTM y cola de aprobación.
          </p>
        </div>
        <div className="inline-flex rounded-lg bg-[#121A1F] border border-[#1E2A31] p-1">
          <button
            type="button"
            onClick={() => setTargetKind('post')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium ${
              targetKind === 'post' ? 'bg-emerald-500 text-slate-950' : 'text-slate-300'
            }`}
          >
            Posts
          </button>
          <button
            type="button"
            onClick={() => setTargetKind('group')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium ${
              targetKind === 'group' ? 'bg-emerald-500 text-slate-950' : 'text-slate-300'
            }`}
          >
            Grupos
          </button>
        </div>
      </div>

      {feedback && (
        <div className="bg-[#121A1F] border border-emerald-500/40 text-emerald-300 text-xs px-4 py-2.5 rounded-lg">
          {feedback}
        </div>
      )}

      <div className="bg-[#121A1F] border border-[#1E2A31] rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-semibold text-white">
            Búsquedas aleatorias ({targetKind === 'group' ? 'Grupos' : 'Posts'})
          </div>
          <button
            type="button"
            disabled={keywords.length === 0}
            onClick={() => void handleRandomSearch()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 disabled:opacity-40 text-slate-950 text-xs font-semibold"
          >
            <Shuffle className="w-3.5 h-3.5" />
            Búsqueda aleatoria en FB
          </button>
        </div>
        <form onSubmit={handleAddKeyword} className="flex gap-2">
          <input
            type="text"
            value={keywordInput}
            onChange={(e) => setKeywordInput(e.target.value)}
            placeholder="Palabra clave (ej. busco proveedor, cotización, alguien recomienda)…"
            className="flex-1 bg-[#0B1114] border border-[#1E2A31] rounded-lg px-3 py-2 text-xs text-slate-100"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-[#0B1114] border border-[#1E2A31] text-xs text-slate-200"
          >
            <Plus className="w-3.5 h-3.5" />
            Agregar
          </button>
        </form>
        {keywords.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {keywords.map((k) => (
              <span
                key={k}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0B1114] border border-[#1E2A31] text-xs text-slate-200"
              >
                {k}
                <button
                  type="button"
                  onClick={async () => {
                    await bridge.data.saveOpportunityKeywords(keywords.filter((x) => x !== k));
                    await onRefresh();
                  }}
                  className="text-slate-500 hover:text-red-400"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-[#121A1F] border border-[#1E2A31] rounded-xl p-5 space-y-3">
          <div className="text-sm font-semibold text-white">Analizar publicación / grupo</div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              type="text"
              value={businessContext}
              onChange={(e) => setBusinessContext(e.target.value)}
              placeholder="Tu oferta / negocio"
              className="md:col-span-2 bg-[#0B1114] border border-[#1E2A31] rounded-lg px-3 py-2 text-xs text-slate-100"
            />
            <div className="flex items-center gap-2 bg-[#0B1114] border border-[#1E2A31] rounded-lg px-3 py-2 text-xs">
              <span className="text-slate-400 shrink-0">Mín. coment.:</span>
              <input
                type="number"
                min={0}
                value={minComments}
                onChange={(e) => setMinComments(Number(e.target.value) || 0)}
                className="w-full bg-transparent text-right font-mono text-white focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <input
              type="url"
              value={postUrl}
              onChange={(e) => setPostUrl(e.target.value)}
              placeholder="URL del post o grupo (opcional)"
              className="flex-1 bg-[#0B1114] border border-[#1E2A31] rounded-lg px-3 py-2 text-xs text-slate-100"
            />
            <div className="flex items-center gap-1.5 bg-[#0B1114] border border-[#1E2A31] rounded-lg px-3 py-2 text-xs">
              <span className="text-slate-400">Comentarios:</span>
              <input
                type="number"
                min={0}
                value={commentCount}
                onChange={(e) => setCommentCount(Number(e.target.value) || 0)}
                className="w-12 bg-transparent text-right font-mono text-white focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={async () => {
                const res = await bridge.fb.getCurrentDestination(snapshot.activeAccountId);
                if (res.ok && res.url) {
                  setPostUrl(res.url);
                } else {
                  setFeedback(res.error ?? 'Abre Facebook primero.');
                }
              }}
              className="px-3 py-2 rounded-lg bg-[#0B1114] border border-[#1E2A31] text-xs text-emerald-400"
            >
              Capturar URL abierta
            </button>
          </div>

          <textarea
            rows={3}
            value={postText}
            onChange={(e) => setPostText(e.target.value)}
            placeholder="Pega aquí el texto de la publicación encontrada…"
            className="w-full bg-[#0B1114] border border-[#1E2A31] rounded-lg p-3 text-xs text-slate-100"
          />
          <textarea
            rows={3}
            value={commentsText}
            onChange={(e) => setCommentsText(e.target.value)}
            placeholder="Pega lo que dicen los comentarios relevantes (para que la IA responda con contexto)…"
            className="w-full bg-[#0B1114] border border-[#1E2A31] rounded-lg p-3 text-xs text-slate-100"
          />

          <button
            type="button"
            disabled={loading || !postText.trim()}
            onClick={() => void handleAnalyze()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-emerald-500 disabled:opacity-40 text-slate-950 text-xs font-semibold"
          >
            <Sparkles className="w-4 h-4" />
            {loading ? 'Analizando con IA…' : 'Analizar y generar respuesta pendiente'}
          </button>
        </div>

        <div className="bg-[#121A1F] border border-[#1E2A31] rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Link2 className="w-4 h-4 text-emerald-400" />
            Enlace UTM en comentarios
          </div>
          <Switch
            checked={includeLink}
            onChange={setIncludeLink}
            label="Incluir enlace UTM"
            description="Actívalo para medir visitas y conversiones, o apágalo para conversar primero."
          />
          {includeLink && (
            <div className="space-y-2.5">
              <input
                type="url"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                placeholder="https://tu-sitio.com/oferta"
                className="w-full bg-[#0B1114] border border-[#1E2A31] rounded-lg px-3 py-2 text-xs text-slate-100"
              />
              <input
                type="text"
                value={utmCampaign}
                onChange={(e) => setUtmCampaign(e.target.value)}
                placeholder="Nombre de campaña UTM"
                className="w-full bg-[#0B1114] border border-[#1E2A31] rounded-lg px-3 py-2 text-xs text-slate-100"
              />
              {utmPreview && (
                <div className="text-[11px] font-mono text-emerald-300 bg-[#0B1114] border border-[#1E2A31] rounded-lg p-2.5 break-all">
                  {utmPreview}
                </div>
              )}
              {activeUsage?.linkQuotaReached && baseUrl.trim() && !isMetaInternalLink(baseUrl) && (
                <div className="text-[11px] text-amber-300 bg-amber-950/30 border border-amber-500/30 rounded-lg p-2.5">
                  Cuota mensual Meta One alcanzada ({activeUsage.monthlyExternalLinks}/{activeUsage.monthlyLinkLimit}). Apaga el enlace o usa uno de WhatsApp/Instagram.
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="bg-[#121A1F] border border-[#1E2A31] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-sm font-semibold text-white">Cola de aprobación</div>
          <div className="flex gap-1.5">
            {[
              { id: 'pending', label: 'Pendientes' },
              { id: 'approved', label: 'Aprobadas' },
              { id: 'discarded', label: 'Descartadas' },
              { id: 'all', label: 'Todas' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setStatusTab(t.id as typeof statusTab)}
                className={`px-3 py-1 rounded-lg text-xs border ${
                  statusTab === t.id
                    ? 'bg-emerald-500/15 border-emerald-500 text-emerald-400'
                    : 'bg-[#0B1114] border-[#1E2A31] text-slate-400'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {filteredOpportunities.length === 0 ? (
          <p className="text-xs text-slate-500 py-6 text-center">
            No hay oportunidades en esta bandeja.
          </p>
        ) : (
          <div className="space-y-3">
            {filteredOpportunities.map((item) => (
              <div
                key={item.id}
                className="bg-[#0B1114] border border-[#1E2A31] rounded-xl p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 uppercase">
                      {item.targetKind === 'group' ? 'Grupo' : 'Post'}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded font-semibold uppercase ${
                        item.intent === 'alta'
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : item.intent === 'media'
                            ? 'bg-amber-500/15 text-amber-300'
                            : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      Intención: {item.intent}
                    </span>
                    <span className="text-slate-400">{item.intentReason}</span>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await bridge.data.deleteOpportunity(item.id);
                      await onRefresh();
                    }}
                    className="text-slate-500 hover:text-red-400"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <p className="text-xs text-slate-400 line-clamp-2">{item.postText}</p>

                <textarea
                  rows={3}
                  defaultValue={item.suggestedReply}
                  onBlur={async (e) => {
                    if (e.target.value !== item.suggestedReply) {
                      await bridge.data.saveOpportunity({
                        ...item,
                        suggestedReply: e.target.value,
                      });
                      await onRefresh();
                    }
                  }}
                  className="w-full bg-[#121A1F] border border-[#1E2A31] rounded-lg p-2.5 text-xs text-slate-100"
                />

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await bridge.clipboard.write(item.suggestedReply);
                      await bridge.data.saveOpportunity({ ...item, status: 'approved' });
                      setCopiedId(item.id);
                      setTimeout(() => setCopiedId(null), 1500);
                      await onRefresh();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 text-slate-950 text-xs font-semibold"
                  >
                    <Check className="w-3.5 h-3.5" />
                    {copiedId === item.id ? 'Copiado y aprobado' : 'Aprobar y copiar'}
                  </button>
                  {item.postUrl && (
                    <button
                      type="button"
                      onClick={() => void bridge.fb.openBrowser(snapshot.activeAccountId, item.postUrl)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#121A1F] border border-[#1E2A31] text-xs text-slate-200"
                    >
                      <Globe className="w-3.5 h-3.5 text-emerald-400" />
                      Abrir en Facebook
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={async () => {
                      await bridge.clipboard.write(item.suggestedReply);
                      setCopiedId(item.id);
                      setTimeout(() => setCopiedId(null), 1500);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#121A1F] border border-[#1E2A31] text-xs text-slate-300"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    Copiar
                  </button>
                  {item.status !== 'discarded' && (
                    <button
                      type="button"
                      onClick={async () => {
                        await bridge.data.saveOpportunity({ ...item, status: 'discarded' });
                        await onRefresh();
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-500/15 text-red-300 text-xs"
                    >
                      <X className="w-3.5 h-3.5" />
                      Descartar
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="bg-[#121A1F] border border-[#1E2A31] rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Clock className="w-4 h-4 text-emerald-400" />
              Agente de Seguimiento (Follow-up)
            </div>
            <p className="text-xs text-slate-400">
              Retoma oportunidades aprobadas con un mensaje corto y amable.
            </p>
          </div>
          <select
            value={followUpMinHours}
            onChange={(e) => setFollowUpMinHours(Number(e.target.value))}
            className="bg-[#0B1114] border border-[#1E2A31] rounded-lg px-2.5 py-1.5 text-xs text-slate-200"
          >
            <option value={0}>Todas las aprobadas</option>
            <option value={24}>Aprobadas hace +24h</option>
            <option value={48}>Aprobadas hace +48h</option>
          </select>
        </div>

        {followUpCandidates.length === 0 ? (
          <p className="text-xs text-slate-500">
            No hay oportunidades aprobadas que cumplan el criterio actual.
          </p>
        ) : (
          <div className="space-y-2.5">
            {followUpCandidates.map((item) => (
              <div
                key={`fu_${item.id}`}
                className="bg-[#0B1114] border border-[#1E2A31] rounded-lg p-3 space-y-2 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-300 truncate">{item.postText}</span>
                  <button
                    type="button"
                    onClick={async () => {
                      const msg = await generateFollowUpMessage(snapshot.aiConfig, item);
                      setFollowUpDrafts((prev) => ({ ...prev, [item.id]: msg }));
                    }}
                    className="px-2.5 py-1 rounded bg-[#121A1F] border border-emerald-500/40 text-emerald-400 shrink-0"
                  >
                    Generar seguimiento
                  </button>
                </div>
                {followUpDrafts[item.id] && (
                  <div className="flex items-center justify-between gap-2 bg-[#121A1F] border border-[#1E2A31] rounded p-2">
                    <span className="text-slate-200">{followUpDrafts[item.id]}</span>
                    <button
                      type="button"
                      onClick={async () => {
                        await bridge.clipboard.write(followUpDrafts[item.id]);
                        setCopiedId(`fu_${item.id}`);
                        setTimeout(() => setCopiedId(null), 1500);
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-500 text-slate-950 font-semibold shrink-0"
                    >
                      <Copy className="w-3 h-3" />
                      {copiedId === `fu_${item.id}` ? 'Copiado' : 'Copiar'}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
