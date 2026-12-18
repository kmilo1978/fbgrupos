import type { ActivityLog, AiConfig, Destination, OpportunityItem } from './types';
import { countSpintaxCombinations } from './spintax';
import { generateAiVariant } from './aiClient';

export interface AntiSpamReport {
  score: number; // 0..100 (100 = cleanest)
  risk: 'Bajo' | 'Medio' | 'Alto';
  warnings: string[];
  cleanedText: string;
}

const SPAM_PATTERNS: { regex: RegExp; label: string }[] = [
  { regex: /gana dinero (f[aá]cil|r[aá]pido)/i, label: 'Frase sensible: "gana dinero fácil/rápido"' },
  { regex: /hazte rico/i, label: 'Frase sensible: "hazte rico"' },
  { regex: /100%\s*gratis/i, label: 'Frase promocional agresiva: "100% gratis"' },
  { regex: /clic aqu[ií] ahora/i, label: 'Llamado agresivo: "clic aquí ahora"' },
  { regex: /(!|\?){3,}/, label: 'Exceso de signos de exclamación/interrogación (!!!)' },
];

export function auditPostAntiSpam(
  text: string,
  link: string,
  destinationCount: number,
  useAi = false,
  extraLinksCount = 0,
  randomOmitLink = false,
): AntiSpamReport {
  const warnings: string[] = [];
  let penalty = 0;

  const letters = text.replace(/[^a-zA-ZáéíóúÁÉÍÓÚñÑ]/g, '');
  const upper = letters.replace(/[^A-ZÁÉÍÓÚÑ]/g, '');
  if (letters.length >= 12 && upper.length / letters.length > 0.35) {
    warnings.push('Exceso de MAYÚSCULAS (>35% del texto); suele activar filtros antispam.');
    penalty += 25;
  }

  for (const p of SPAM_PATTERNS) {
    if (p.regex.test(text)) {
      warnings.push(p.label);
      penalty += 15;
    }
  }

  if (destinationCount > 3 && !useAi && countSpintaxCombinations(text) <= 1) {
    warnings.push(
      `Publicar el mismo texto exacto en ${destinationCount} destinos aumenta el riesgo; activa IA por destino o usa {Spintax|variantes}.`,
    );
    penalty += 20;
  }

  const totalLinks = (link.trim() ? 1 : 0) + extraLinksCount;
  if (totalLinks === 1 && !randomOmitLink && destinationCount > 5) {
    warnings.push(
      'Mismo enlace en muchos destinos; agrega más enlaces personalizados o activa enlace aleatorio.',
    );
    penalty += 10;
  }

  const score = Math.max(0, 100 - penalty);
  const risk: AntiSpamReport['risk'] = score >= 80 ? 'Bajo' : score >= 55 ? 'Medio' : 'Alto';

  const cleanedText = text
    .replace(/!{2,}/g, '!')
    .replace(/\?{2,}/g, '?')
    .replace(/\b[A-ZÁÉÍÓÚÑ]{5,}\b/g, (w) => w[0] + w.slice(1).toLowerCase());

  return { score, risk, warnings, cleanedText };
}

export interface NicheStat {
  niche: string;
  total: number;
  success: number;
  pendingAdmin: number;
  error: number;
  successRate: number;
}

export interface HourStat {
  hour: number;
  total: number;
  success: number;
  successRate: number;
}

export interface PerformanceReport {
  totalLogs: number;
  bestHours: HourStat[];
  nicheStats: NicheStat[];
  recommendations: string[];
}

export function analyzePerformanceMetrics(
  logs: ActivityLog[],
  destinations: Destination[],
): PerformanceReport {
  const publishLogs = logs.filter((l) => l.kind === 'publish');
  const destNicheMap = new Map<string, string>();
  for (const d of destinations) {
    destNicheMap.set(d.name, (d.niche || '').trim() || 'Sin nicho');
  }

  const byHour = new Map<number, { total: number; success: number }>();
  const byNiche = new Map<
    string,
    { total: number; success: number; pendingAdmin: number; error: number }
  >();

  for (const log of publishLogs) {
    const h = new Date(log.createdAt).getHours();
    const hEntry = byHour.get(h) ?? { total: 0, success: 0 };
    hEntry.total += 1;
    if (log.status === 'success') hEntry.success += 1;
    byHour.set(h, hEntry);

    const niche = log.destinationName ? (destNicheMap.get(log.destinationName) ?? 'Sin nicho') : 'Sin nicho';
    const nEntry = byNiche.get(niche) ?? { total: 0, success: 0, pendingAdmin: 0, error: 0 };
    nEntry.total += 1;
    if (log.status === 'success') nEntry.success += 1;
    else if (log.status === 'pending_approval') nEntry.pendingAdmin += 1;
    else if (log.status === 'error') nEntry.error += 1;
    byNiche.set(niche, nEntry);
  }

  const bestHours: HourStat[] = Array.from(byHour.entries())
    .map(([hour, v]) => ({
      hour,
      total: v.total,
      success: v.success,
      successRate: Math.round((v.success / v.total) * 100),
    }))
    .sort((a, b) => b.successRate - a.successRate || b.total - a.total)
    .slice(0, 3);

  const nicheStats: NicheStat[] = Array.from(byNiche.entries())
    .map(([niche, v]) => ({
      niche,
      total: v.total,
      success: v.success,
      pendingAdmin: v.pendingAdmin,
      error: v.error,
      successRate: Math.round((v.success / v.total) * 100),
    }))
    .sort((a, b) => b.total - a.total);

  const recommendations: string[] = [];
  if (bestHours.length > 0) {
    const top = bestHours[0];
    recommendations.push(
      `Tu mejor horario observado es alrededor de las ${String(top.hour).padStart(2, '0')}:00 (${top.successRate}% de éxito en ${top.total} intento(s)).`,
    );
  }
  for (const ns of nicheStats) {
    if (ns.total >= 2 && ns.pendingAdmin / ns.total >= 0.4) {
      recommendations.push(
        `El nicho "${ns.niche}" tiene ${Math.round((ns.pendingAdmin / ns.total) * 100)}% en "Pendiente de admin": prueba publicar sin enlace directo o con texto más conversacional.`,
      );
    }
  }
  if (recommendations.length === 0) {
    recommendations.push('Aún hay pocos datos de publicación; lanza más tandas para detectar patrones de horario y nicho.');
  }

  return {
    totalLogs: publishLogs.length,
    bestHours,
    nicheStats,
    recommendations,
  };
}

export function findFollowUpCandidates(
  opportunities: OpportunityItem[],
  minAgeHours = 24,
  now = Date.now(),
): OpportunityItem[] {
  const cutoff = now - minAgeHours * 3_600_000;
  return opportunities.filter((o) => o.status === 'approved' && o.createdAt <= cutoff);
}

export async function generateFollowUpMessage(
  aiConfig: AiConfig,
  item: OpportunityItem,
  fetchImpl: typeof fetch = fetch,
): Promise<string> {
  const fallback = `Hola, te escribo por tu comentario anterior sobre "${item.postText.slice(0, 45).trim()}…". ¿Pudiste resolverlo o te gustaría que te comparta más detalles?`;
  if (!aiConfig.apiKey.trim()) return fallback;

  const res = await generateAiVariant(
    aiConfig,
    `Redacta un mensaje corto y amable de seguimiento (máximo 2 frases) para retomar esta conversación en Facebook sin sonar insistente:\nPublicación original: ${item.postText}\nRespuesta previa: ${item.suggestedReply}`,
    fetchImpl,
  );
  return res.ok ? res.text : fallback;
}
