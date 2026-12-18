export interface BrandKit {
  brandName: string;
  handle: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  logoDataUrl: string;
  brandMd: string;
  brandMdFileName?: string;
}

export const DEFAULT_BRAND_KIT: BrandKit = {
  brandName: '',
  handle: '',
  primaryColor: '#10B981',
  secondaryColor: '#0B1114',
  accentColor: '#F8FAFC',
  logoDataUrl: '',
  brandMd: '',
  brandMdFileName: '',
};

const STORAGE_KEY = 'fbgrupos_brand_kit_v1';

export function loadBrandKit(): BrandKit {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_BRAND_KIT };
    const parsed = JSON.parse(raw) as Partial<BrandKit>;
    return {
      ...DEFAULT_BRAND_KIT,
      ...parsed,
    };
  } catch {
    return { ...DEFAULT_BRAND_KIT };
  }
}

export function saveBrandKit(kit: BrandKit): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(kit));
  } catch {
    // ignore quota errors
  }
}

export function buildBrandPromptContext(kit: BrandKit): string {
  const parts: string[] = [];
  if (kit.brandName.trim()) parts.push(`Marca: ${kit.brandName.trim()}`);
  if (kit.handle.trim()) parts.push(`Usuario/handle: ${kit.handle.trim()}`);
  parts.push(
    `Paleta de colores de marca: principal ${kit.primaryColor}, fondo/secundario ${kit.secondaryColor}, acento/texto ${kit.accentColor}`,
  );
  if (kit.brandMd.trim()) {
    const trimmed = kit.brandMd.trim().slice(0, 1800);
    parts.push(`Guía de identidad de marca (.md):\n${trimmed}`);
  }
  return parts.join('\n');
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
      if (lines.length >= maxLines - 1) {
        break;
      }
    } else {
      current = test;
    }
  }

  if (current) {
    const usedWords = lines.join(' ').split(' ').filter(Boolean).length;
    const remaining = words.slice(usedWords).join(' ');
    let last = remaining || current;
    while (ctx.measureText(last).width > maxWidth && last.length > 4) {
      last = last.slice(0, -4).trimEnd() + '…';
    }
    lines.push(last);
  }

  return lines.slice(0, maxLines);
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const r = parseInt(full.slice(0, 2), 16) || 16;
  const g = parseInt(full.slice(2, 4), 16) || 185;
  const b = parseInt(full.slice(4, 6), 16) || 129;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export async function renderBrandedTrendCards(params: {
  kit: BrandKit;
  headline: string;
  subline: string;
  badge?: string;
}): Promise<string[]> {
  if (typeof document === 'undefined') return [];

  const { kit, headline, subline, badge = 'TENDENCIA HOY' } = params;
  const primary = kit.primaryColor || '#10B981';
  const secondary = kit.secondaryColor || '#0B1114';
  const accent = kit.accentColor || '#F8FAFC';
  const brandLabel = kit.brandName.trim() || 'Tu marca';
  const handleLabel = kit.handle.trim();
  const logoImg = await loadImage(kit.logoDataUrl);

  const size = 1080;

  // --- OPTION 1: Editorial dark gradient card ---
  const c1 = document.createElement('canvas');
  c1.width = size;
  c1.height = size;
  const ctx1 = c1.getContext('2d');
  if (ctx1) {
    const grad = ctx1.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, secondary);
    grad.addColorStop(1, '#040709');
    ctx1.fillStyle = grad;
    ctx1.fillRect(0, 0, size, size);

    // Subtle accent glow orb
    const orb = ctx1.createRadialGradient(size - 160, 160, 40, size - 160, 160, 500);
    orb.addColorStop(0, hexToRgba(primary, 0.32));
    orb.addColorStop(1, hexToRgba(primary, 0));
    ctx1.fillStyle = orb;
    ctx1.fillRect(0, 0, size, size);

    // Outer frame line
    ctx1.strokeStyle = hexToRgba(primary, 0.28);
    ctx1.lineWidth = 3;
    drawRoundedRect(ctx1, 56, 56, size - 112, size - 112, 32);
    ctx1.stroke();

    // Top eyebrow badge
    ctx1.font = '700 24px system-ui, -apple-system, sans-serif';
    const badgeW = Math.min(460, ctx1.measureText(badge.toUpperCase()).width + 52);
    ctx1.fillStyle = hexToRgba(primary, 0.16);
    drawRoundedRect(ctx1, 96, 108, badgeW, 54, 27);
    ctx1.fill();
    ctx1.strokeStyle = hexToRgba(primary, 0.5);
    ctx1.lineWidth = 2;
    ctx1.stroke();
    ctx1.fillStyle = primary;
    ctx1.fillText(badge.toUpperCase(), 122, 144);

    // Headline
    ctx1.fillStyle = accent;
    ctx1.font = '800 58px system-ui, -apple-system, sans-serif';
    const hLines = wrapText(ctx1, headline, size - 192, 5);
    let y = 260;
    for (const line of hLines) {
      ctx1.fillText(line, 96, y);
      y += 74;
    }

    // Divider bar
    ctx1.fillStyle = primary;
    drawRoundedRect(ctx1, 96, Math.max(y + 18, 560), 120, 8, 4);
    ctx1.fill();

    // Subline / key takeaway
    ctx1.fillStyle = hexToRgba(accent, 0.8);
    ctx1.font = '500 32px system-ui, -apple-system, sans-serif';
    const sLines = wrapText(ctx1, subline, size - 192, 3);
    let sy = Math.max(y + 82, 624);
    for (const line of sLines) {
      ctx1.fillText(line, 96, sy);
      sy += 46;
    }

    // Footer bar with logo + brand name
    ctx1.strokeStyle = hexToRgba(accent, 0.12);
    ctx1.lineWidth = 2;
    ctx1.beginPath();
    ctx1.moveTo(96, size - 178);
    ctx1.lineTo(size - 96, size - 178);
    ctx1.stroke();

    let textX = 96;
    if (logoImg) {
      const box = 76;
      const ratio = Math.min(box / logoImg.width, box / logoImg.height);
      const dw = logoImg.width * ratio;
      const dh = logoImg.height * ratio;
      ctx1.save();
      drawRoundedRect(ctx1, 96, size - 148, box, box, 16);
      ctx1.clip();
      ctx1.drawImage(logoImg, 96 + (box - dw) / 2, size - 148 + (box - dh) / 2, dw, dh);
      ctx1.restore();
      textX = 192;
    }
    ctx1.fillStyle = accent;
    ctx1.font = '700 30px system-ui, -apple-system, sans-serif';
    ctx1.fillText(brandLabel, textX, size - 114);
    if (handleLabel) {
      ctx1.fillStyle = primary;
      ctx1.font = '500 24px system-ui, -apple-system, sans-serif';
      ctx1.fillText(handleLabel, textX, size - 82);
    }
  }

  // --- OPTION 2: High-contrast primary/split card ---
  const c2 = document.createElement('canvas');
  c2.width = size;
  c2.height = size;
  const ctx2 = c2.getContext('2d');
  if (ctx2) {
    ctx2.fillStyle = primary;
    ctx2.fillRect(0, 0, size, size);

    // Inner dark content block
    ctx2.fillStyle = secondary;
    drawRoundedRect(ctx2, 52, 52, size - 104, size - 104, 40);
    ctx2.fill();

    // Top accent bar
    ctx2.fillStyle = primary;
    drawRoundedRect(ctx2, 52, 52, size - 104, 210, 40);
    ctx2.fill();
    ctx2.fillRect(52, 200, size - 104, 62);

    // Top logo or brand name
    if (logoImg) {
      const box = 92;
      const ratio = Math.min(box / logoImg.width, box / logoImg.height);
      const dw = logoImg.width * ratio;
      const dh = logoImg.height * ratio;
      ctx2.fillStyle = accent;
      drawRoundedRect(ctx2, 96, 108, box, box, 20);
      ctx2.fill();
      ctx2.save();
      drawRoundedRect(ctx2, 96, 108, box, box, 20);
      ctx2.clip();
      ctx2.drawImage(logoImg, 96 + (box - dw) / 2, 108 + (box - dh) / 2, dw, dh);
      ctx2.restore();
      ctx2.fillStyle = secondary;
      ctx2.font = '800 34px system-ui, -apple-system, sans-serif';
      ctx2.fillText(brandLabel, 210, 152);
      if (handleLabel) {
        ctx2.font = '600 24px system-ui, -apple-system, sans-serif';
        ctx2.fillText(handleLabel, 210, 186);
      }
    } else {
      ctx2.fillStyle = secondary;
      ctx2.font = '800 40px system-ui, -apple-system, sans-serif';
      ctx2.fillText(brandLabel, 96, 156);
      if (handleLabel) {
        ctx2.font = '600 26px system-ui, -apple-system, sans-serif';
        ctx2.fillText(handleLabel, 96, 194);
      }
    }

    // Center big headline
    ctx2.fillStyle = accent;
    ctx2.font = '800 54px system-ui, -apple-system, sans-serif';
    const lines2 = wrapText(ctx2, headline, size - 196, 5);
    let y2 = 382;
    for (const line of lines2) {
      ctx2.fillText(line, 98, y2);
      y2 += 70;
    }

    // Bottom pill CTA / question
    const ctaText = subline.length > 88 ? subline.slice(0, 85).trimEnd() + '…' : subline;
    ctx2.fillStyle = hexToRgba(primary, 0.16);
    drawRoundedRect(ctx2, 98, size - 246, size - 196, 128, 24);
    ctx2.fill();
    ctx2.strokeStyle = primary;
    ctx2.lineWidth = 3;
    ctx2.stroke();

    ctx2.fillStyle = accent;
    ctx2.font = '600 28px system-ui, -apple-system, sans-serif';
    const cLines = wrapText(ctx2, ctaText, size - 252, 2);
    let cy = size - 190;
    for (const line of cLines) {
      ctx2.fillText(line, 126, cy);
      cy += 38;
    }
  }

  return [c1.toDataURL('image/png'), c2.toDataURL('image/png')];
}
