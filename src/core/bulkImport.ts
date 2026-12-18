export interface ParsedDestinationInput {
  name: string;
  url: string;
}

/**
 * Parses bulk text or CSV/TSV lines containing URLs or `Name,URL` pairs.
 * Deduplicates by normalized URL and skips invalid lines.
 */
export function parseBulkDestinations(raw: string): ParsedDestinationInput[] {
  const seen = new Set<string>();
  const results: ParsedDestinationInput[] = [];

  for (const rawLine of raw.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;

    let name = '';
    let url = '';

    const parts = line.split(/[,;\t]/).map((p) => p.trim()).filter(Boolean);
    if (parts.length >= 2 && /^https?:\/\//i.test(parts[1])) {
      name = parts[0];
      url = parts[1];
    } else if (/^https?:\/\//i.test(parts[0])) {
      url = parts[0];
    } else {
      const match = line.match(/https?:\/\/[^\s,;]+/i);
      if (match) {
        url = match[0];
        name = line.replace(url, '').replace(/[,;|\-]+/g, ' ').trim();
      }
    }

    if (!url || !/^https?:\/\//i.test(url)) continue;
    const normalized = url.replace(/\/+$/, '');
    if (seen.has(normalized)) continue;
    seen.add(normalized);

    if (!name) {
      const segments = normalized.split('/').filter(Boolean);
      name = segments[segments.length - 1] || 'Destino';
    }

    results.push({ name, url: normalized });
  }

  return results;
}
