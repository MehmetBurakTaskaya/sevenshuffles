export interface Palette {
  paper: string;
  surface: string;
  ink: string;
  muted: string;
  line: string;
  accent: string;
  lanes: [string, string, string];
  fontSans: string;
  dark: boolean;
}

export function readPalette(): Palette {
  const style = getComputedStyle(document.documentElement);
  const read = (name: string) => style.getPropertyValue(name).trim();
  return {
    paper: read('--paper'),
    surface: read('--surface'),
    ink: read('--ink'),
    muted: read('--muted'),
    line: read('--line'),
    accent: read('--accent'),
    lanes: [read('--lane-1'), read('--lane-2'), read('--lane-3')],
    fontSans: read('--font-sans'),
    dark: document.documentElement.dataset.theme === 'dark',
  };
}

const STORAGE_KEY = 'theme';

export function initTheme(onChange: () => void): () => void {
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  let stored: string | null = null;
  try {
    stored = localStorage.getItem(STORAGE_KEY);
  } catch {
    // Storage may be blocked. The system preference still decides.
  }

  const apply = (theme: string) => {
    document.documentElement.dataset.theme = theme;
    onChange();
  };
  apply(stored ?? (media.matches ? 'dark' : 'light'));

  media.addEventListener('change', (event) => {
    if (!stored) apply(event.matches ? 'dark' : 'light');
  });

  return () => {
    stored = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    try {
      localStorage.setItem(STORAGE_KEY, stored);
    } catch {
      // The toggle still holds for this visit.
    }
    apply(stored);
  };
}

/** Sizes a canvas for the device pixel ratio and returns a context scaled to CSS pixels. */
export function fitCanvas(
  canvas: HTMLCanvasElement,
  width: number,
  height: number,
): CanvasRenderingContext2D {
  const ratio = Math.min(window.devicePixelRatio || 1, 3);
  const w = Math.round(width * ratio);
  const h = Math.round(height * ratio);
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
    canvas.style.height = `${height}px`;
  }
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  return ctx;
}

export type Rgb = [number, number, number];

export function rgb(hex: string): Rgb {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? [...h].map((c) => c + c).join('') : h;
  const value = parseInt(full, 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

export function withAlpha(hex: string, alpha: number): string {
  const [r, g, b] = rgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function oklch(l: number, c: number, hue: number): Rgb {
  const a = c * Math.cos((hue * Math.PI) / 180);
  const b = c * Math.sin((hue * Math.PI) / 180);
  const l3 = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m3 = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s3 = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const linear = [
    4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3,
    -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3,
    -0.0041960863 * l3 - 0.7034186147 * m3 + 1.707614701 * s3,
  ];
  return linear.map((x) => {
    const v = x <= 0.0031308 ? 12.92 * x : 1.055 * Math.max(x, 0) ** (1 / 2.4) - 0.055;
    return Math.round(255 * Math.min(1, Math.max(0, v)));
  }) as Rgb;
}

/**
 * One colour per card by its place in the fresh deck: violet at the top, through blue and
 * green, to yellow at the bottom. Lightness rises steadily along the way, so the order of
 * the cards survives for readers who cannot tell the hues apart, and in greyscale.
 */
export function cardColours(cards: number): Rgb[] {
  return Array.from({ length: cards }, (_, i) => {
    const t = cards > 1 ? i / (cards - 1) : 0;
    return oklch(0.36 + 0.56 * t, 0.11 + 0.07 * Math.sin(Math.PI * t), 305 - 205 * t);
  });
}

export const css = ([r, g, b]: Rgb) => `rgb(${r}, ${g}, ${b})`;

export function mixRgb(from: Rgb, to: Rgb, t: number): Rgb {
  return [0, 1, 2].map((i) => Math.round(from[i] + (to[i] - from[i]) * t)) as Rgb;
}
