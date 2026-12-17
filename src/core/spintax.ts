/**
 * Resolves nested Spintax expressions like `{Hola|Buenas|{Qué tal|Saludos}}`.
 * Preserves line breaks, emojis, and non-spintax braces when unbalanced.
 */
export function resolveSpintax(input: string, rng: () => number = Math.random): string {
  if (!input || !input.includes('{')) return input;

  let current = input;
  const pattern = /\{([^{}]+)\}/g;
  let guard = 0;

  while (pattern.test(current) && guard < 20) {
    guard += 1;
    current = current.replace(pattern, (_, group: string) => {
      const options = group.split('|');
      if (options.length <= 1) return group;
      const idx = Math.min(options.length - 1, Math.floor(rng() * options.length));
      return options[idx];
    });
  }

  return current;
}

export function countSpintaxCombinations(input: string): number {
  const matches = input.match(/\{([^{}]+)\}/g);
  if (!matches) return 1;
  return matches.reduce((acc, m) => {
    const parts = m.slice(1, -1).split('|');
    return acc * Math.max(1, parts.length);
  }, 1);
}
