import type { Account, ActivityLog } from './types';

const META_INTERNAL_HOSTS = [
  'wa.me',
  'whatsapp.com',
  'api.whatsapp.com',
  'instagram.com',
  'www.instagram.com',
  'threads.net',
  'www.threads.net',
  'facebook.com',
  'www.facebook.com',
  'fb.me',
  'fb.watch',
];

export function isMetaInternalLink(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  try {
    const u = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    const host = u.hostname.toLowerCase();
    return META_INTERNAL_HOSTS.some((h) => host === h || host.endsWith(`.${h}`));
  } catch {
    return false;
  }
}

export function extractExternalUrls(text: string, explicitLink?: string): string[] {
  const found = new Set<string>();
  const urlRegex = /https?:\/\/[^\s<>"{}|\\^`[\]]+/gi;
  for (const m of text.match(urlRegex) ?? []) {
    if (!isMetaInternalLink(m)) found.add(m);
  }
  if (explicitLink?.trim() && !isMetaInternalLink(explicitLink)) {
    found.add(explicitLink.trim());
  }
  return Array.from(found);
}

export function stripExternalLinks(text: string): string {
  return text
    .replace(/https?:\/\/[^\s<>"{}|\\^`[\]]+/gi, (url) => (isMetaInternalLink(url) ? url : ''))
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function getAccountLimits(account: Account): {
  monthlyLinkLimit: number | null;
  dailyPostLimit: number;
} {
  const plan = account.metaPlan ?? 'free';
  let monthlyLinkLimit: number | null = 2;
  if (plan === 'unlimited') monthlyLinkLimit = null;
  else if (plan === 'custom') monthlyLinkLimit = Math.max(0, account.monthlyLinkLimit ?? 8);

  const maturity = account.maturity ?? 'growing';
  const dailyPostLimit = maturity === 'new' ? 15 : maturity === 'established' ? 80 : 40;

  return { monthlyLinkLimit, dailyPostLimit };
}

export interface AccountUsageSummary {
  monthlyExternalLinks: number;
  monthlyLinkLimit: number | null;
  dailyPosts: number;
  dailyPostLimit: number;
  linkQuotaReached: boolean;
  dailyLimitReached: boolean;
  warning: string | null;
}

export function computeAccountUsage(
  account: Account,
  logs: ActivityLog[],
  now = Date.now(),
): AccountUsageSummary {
  const nowDate = new Date(now);
  const monthStart = new Date(nowDate.getFullYear(), nowDate.getMonth(), 1).getTime();
  const dayStart = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate()).getTime();

  let monthlyExternalLinks = 0;
  let dailyPosts = 0;

  for (const log of logs) {
    if (log.kind !== 'publish') continue;
    if (log.status !== 'success' && log.status !== 'pending_approval') continue;
    if (log.accountName && log.accountName !== account.name) continue;

    if (log.createdAt >= monthStart && log.hasExternalLink) {
      monthlyExternalLinks += 1;
    }
    if (log.createdAt >= dayStart) {
      dailyPosts += 1;
    }
  }

  const { monthlyLinkLimit, dailyPostLimit } = getAccountLimits(account);
  const linkQuotaReached =
    monthlyLinkLimit !== null && monthlyExternalLinks >= monthlyLinkLimit;
  const dailyLimitReached = dailyPosts >= dailyPostLimit;

  let warning: string | null = null;
  if (dailyLimitReached) {
    warning = `Límite diario sugerido alcanzado (${dailyPosts}/${dailyPostLimit}). Te recomendamos esperar hasta mañana para evitar sanciones.`;
  } else if (linkQuotaReached && monthlyLinkLimit !== null) {
    warning = `Cuota mensual de enlaces externos alcanzada (${monthlyExternalLinks}/${monthlyLinkLimit}). Se omitirán enlaces externos o usa WhatsApp/Instagram.`;
  }

  return {
    monthlyExternalLinks,
    monthlyLinkLimit,
    dailyPosts,
    dailyPostLimit,
    linkQuotaReached,
    dailyLimitReached,
    warning,
  };
}
