import type { Destination, GrowthFilter } from './types';

const GRAPH_BASE = 'https://graph.facebook.com/v21.0';

export interface GraphPageSummary {
  id: string;
  name: string;
  accessToken?: string;
}

export async function fetchManagedPages(
  userAccessToken: string,
  fetchImpl: typeof fetch = fetch,
): Promise<{ ok: boolean; pages: GraphPageSummary[]; error?: string }> {
  if (!userAccessToken.trim()) {
    return { ok: false, pages: [], error: 'Token de acceso vacío.' };
  }
  try {
    const url = `${GRAPH_BASE}/me/accounts?fields=id,name,access_token&access_token=${encodeURIComponent(userAccessToken)}`;
    const res = await fetchImpl(url);
    const json = (await res.json()) as {
      data?: { id: string; name: string; access_token?: string }[];
      error?: { message?: string };
    };
    if (!res.ok || json.error) {
      return { ok: false, pages: [], error: json.error?.message ?? `HTTP ${res.status}` };
    }
    return {
      ok: true,
      pages: (json.data ?? []).map((p) => ({
        id: p.id,
        name: p.name,
        accessToken: p.access_token,
      })),
    };
  } catch (err) {
    return { ok: false, pages: [], error: err instanceof Error ? err.message : 'Error de red.' };
  }
}

export async function publishToPageGraphApi(
  pageId: string,
  pageAccessToken: string,
  message: string,
  link?: string,
  fetchImpl: typeof fetch = fetch,
): Promise<{ ok: boolean; postId?: string; error?: string }> {
  try {
    const params = new URLSearchParams({
      message,
      access_token: pageAccessToken,
    });
    if (link?.trim()) {
      params.set('link', link.trim());
    }
    const res = await fetchImpl(`${GRAPH_BASE}/${encodeURIComponent(pageId)}/feed`, {
      method: 'POST',
      body: params,
    });
    const json = (await res.json()) as { id?: string; error?: { message?: string } };
    if (!res.ok || json.error) {
      return { ok: false, error: json.error?.message ?? `HTTP ${res.status}` };
    }
    return { ok: true, postId: json.id };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Error de red.' };
  }
}

export function buildGroupSearchAssistUrl(topic: string): string {
  return `https://www.facebook.com/search/groups/?q=${encodeURIComponent(topic.trim())}`;
}

export function filterDestinationsForGrowth(
  groups: Destination[],
  filter: GrowthFilter,
): Destination[] {
  return groups
    .filter((g) => g.kind === 'group')
    .filter((g) => {
      if (filter.minMembers > 0 && (g.memberCount ?? 0) < filter.minMembers) return false;
      if (filter.maxMembers > 0 && (g.memberCount ?? Infinity) > filter.maxMembers) return false;
      if (filter.activeOnly && (g.postsPerDay ?? 0) < 10) return false;
      return true;
    })
    .slice(0, Math.max(1, filter.maxCount));
}
