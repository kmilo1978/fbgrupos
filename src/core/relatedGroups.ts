export type GroupDiscoveryMode = 'manual' | 'semi' | 'auto';

export function shuffleArray<T>(items: T[], rng: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function computeJitterDelayMs(
  baseSeconds: number,
  useJitter: boolean,
  rng: () => number = Math.random,
): number {
  const safeBase = Math.max(1, baseSeconds);
  if (!useJitter) return safeBase * 1000;
  // +/- 30% variation to avoid fixed robotic intervals
  const factor = 0.7 + rng() * 0.6;
  return Math.max(1000, Math.round(safeBase * factor * 1000));
}

const RELATED_MODIFIERS = [
  'compra y venta',
  'emprendedores',
  'ofertas',
  'negocios',
  'clasificados',
  'recomendaciones',
  'servicios',
];

export function buildRelatedGroupQueries(topic: string, count = 5): string[] {
  const clean = topic.trim();
  if (!clean) return [];
  const candidates = [clean, ...RELATED_MODIFIERS.map((m) => `${clean} ${m}`)];
  return shuffleArray(candidates).slice(0, Math.max(1, count));
}
