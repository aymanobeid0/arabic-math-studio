import type { NotationMode, NumeralSystem } from '../../types/exam';
import { renderMathToHtml } from '../math/mathRenderer';

export const AMATH_ALT_PREFIX = 'AMATH_EQ_V1:';

export interface MathImageMetadata {
  latex: string;
  notationMode: NotationMode;
  numeralSystem: NumeralSystem;
  displayMode: boolean;
  fontSizePt: number;
}

export interface RenderedMathPng {
  bytes: Uint8Array;
  widthPx: number;
  heightPx: number;
}

/**
 * Encode equation metadata into an Alt-Text string stored inside Word images
 * so the Word Add-in can re-open and edit any exported Arabic equation.
 */
export function encodeMathAltText(meta: MathImageMetadata): string {
  return `${AMATH_ALT_PREFIX}${JSON.stringify(meta)}`;
}

/**
 * Decode equation metadata from a Word picture's Alt-Text description.
 * Returns null if the picture is not an Arabic Math Studio equation.
 */
export function decodeMathAltText(
  altText: string | undefined | null,
): MathImageMetadata | null {
  if (!altText) return null;
  const idx = altText.indexOf(AMATH_ALT_PREFIX);
  if (idx === -1) return null;
  const jsonPart = altText.slice(idx + AMATH_ALT_PREFIX.length).trim();
  if (!jsonPart) return null;
  try {
    const parsed = JSON.parse(jsonPart) as Partial<MathImageMetadata>;
    if (!parsed || typeof parsed.latex !== 'string') return null;
    return {
      latex: parsed.latex,
      notationMode: parsed.notationMode === 'latin' ? 'latin' : 'arabic',
      numeralSystem: parsed.numeralSystem === 'western' ? 'western' : 'eastern',
      displayMode: Boolean(parsed.displayMode),
      fontSizePt:
        typeof parsed.fontSizePt === 'number' && Number.isFinite(parsed.fontSizePt)
          ? parsed.fontSizePt
          : 13,
    };
  } catch {
    return null;
  }
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

/**
 * Build a self-contained SVG with `<foreignObject>` wrapping native RTL Arabic MathML
 * (zero external font/stylesheet links so `<canvas>` rasterization stays untainted).
 */
export function buildArabicMathSvg(
  latex: string,
  opts: {
    displayMode: boolean;
    numeralSystem: NumeralSystem;
    fontSizePt: number;
    widthPx: number;
    heightPx: number;
  },
): string {
  const { html } = renderMathToHtml(latex, {
    displayMode: opts.displayMode,
    notationMode: 'arabic',
    numeralSystem: opts.numeralSystem,
  });

  const safeW = Math.max(16, Math.ceil(opts.widthPx));
  const safeH = Math.max(16, Math.ceil(opts.heightPx));
  const pxSize = Math.max(10, Math.round((opts.fontSizePt * 96) / 72));

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${safeW}" height="${safeH}" viewBox="0 0 ${safeW} ${safeH}">
  <foreignObject x="0" y="0" width="${safeW}" height="${safeH}">
    <div xmlns="http://www.w3.org/1999/xhtml" dir="rtl" style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:#ffffff;color:#0f172a;font-size:${pxSize}px;line-height:1.45;white-space:nowrap;">
      <style>
        .arabic-mathml {
          direction: rtl;
          font-family: 'Cambria Math', 'STIX Two Math', 'Noto Sans Math', 'Latin Modern Math', math, 'Traditional Arabic', 'Tahoma', serif;
          font-size: 1.12em;
          line-height: 1.45;
          color: #0f172a;
        }
        .arabic-mathml mi,
        .arabic-mathml mn,
        .arabic-mathml mtext {
          font-family: 'Amiri', 'IBM Plex Sans Arabic', 'Traditional Arabic', 'Tahoma', serif;
          font-style: normal;
        }
        .arabic-mathml mo.rtl-mirror {
          display: inline-block;
          transform: scaleX(-1);
        }
      </style>
      ${html}
    </div>
  </foreignObject>
</svg>`;
}

function loadImg(src: string): Promise<HTMLImageElement> {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('فشل تحميل صورة المعادلة العربية'));
    img.src = src;
  });
}

function decodeBase64Bytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Measure and render an Arabic RTL LaTeX equation to a high-DPI PNG byte array (~384 DPI at scale 4).
 */
export async function renderArabicMathToPng(
  latex: string,
  opts: {
    displayMode: boolean;
    numeralSystem: NumeralSystem;
    fontSizePt?: number;
    scale?: number;
  },
): Promise<RenderedMathPng> {
  if (typeof document === 'undefined') {
    throw new Error('DOM unavailable for Arabic math rasterization');
  }

  const fontSizePt = opts.fontSizePt ?? 13;
  const scale = opts.scale ?? 4;
  const pxSize = Math.max(10, Math.round((fontSizePt * 96) / 72));
  const { html } = renderMathToHtml(latex, {
    displayMode: opts.displayMode,
    notationMode: 'arabic',
    numeralSystem: opts.numeralSystem,
  });

  // Measure tight rendered MathML bounding box off-screen
  const probe = document.createElement('div');
  probe.setAttribute('dir', 'rtl');
  probe.style.position = 'fixed';
  probe.style.left = '-9999px';
  probe.style.top = '-9999px';
  probe.style.visibility = 'hidden';
  probe.style.display = 'inline-flex';
  probe.style.alignItems = 'center';
  probe.style.justifyContent = 'center';
  probe.style.padding = '3px 6px';
  probe.style.fontSize = `${pxSize}px`;
  probe.style.lineHeight = '1.45';
  probe.style.whiteSpace = 'nowrap';
  probe.innerHTML = html;
  document.body.appendChild(probe);

  let widthPx = 40;
  let heightPx = 24;
  try {
    const rect = probe.getBoundingClientRect();
    widthPx = Math.max(18, Math.ceil(rect.width) + 6);
    heightPx = Math.max(18, Math.ceil(rect.height) + 4);
  } finally {
    probe.remove();
  }

  const svg = buildArabicMathSvg(latex, {
    displayMode: opts.displayMode,
    numeralSystem: opts.numeralSystem,
    fontSizePt,
    widthPx,
    heightPx,
  });

  const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  let img: HTMLImageElement;
  let blobUrlToRevoke: string | null = null;
  try {
    try {
      img = await loadImg(dataUrl);
    } catch {
      const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
      blobUrlToRevoke = URL.createObjectURL(blob);
      img = await loadImg(blobUrlToRevoke);
    }
  } finally {
    if (blobUrlToRevoke) URL.revokeObjectURL(blobUrlToRevoke);
  }

  const canvas = document.createElement('canvas');
  canvas.width = widthPx * scale;
  canvas.height = heightPx * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('تعذر تهيئة Canvas لتحويل المعادلة إلى صورة');
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.scale(scale, scale);
  ctx.drawImage(img, 0, 0, widthPx, heightPx);

  const pngBlob = await new Promise<Blob | null>((resolve) => {
    if (typeof canvas.toBlob === 'function') {
      canvas.toBlob((b) => resolve(b), 'image/png');
    } else {
      resolve(null);
    }
  });

  if (pngBlob) {
    return {
      bytes: new Uint8Array(await pngBlob.arrayBuffer()),
      widthPx,
      heightPx,
    };
  }

  const dataUri = canvas.toDataURL('image/png');
  const base64 = dataUri.split(',')[1];
  if (!base64) {
    throw new Error('فشل إنشاء صورة PNG للمعادلة');
  }
  return {
    bytes: decodeBase64Bytes(base64),
    widthPx,
    heightPx,
  };
}
