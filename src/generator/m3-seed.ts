import { HEX_COLOR_PATTERN } from "../schema";

/** D65 reference white point for CIE XYZ <-> L*a*b* conversions. */
const D65_WHITE = [0.95047, 1.0, 1.08883] as const;

/** A resolved light/dark pair for one `--wqf-*` color token. */
export interface LightDarkToken {
  light: string;
  dark: string;
}

/** Material Design 3 token overrides derived from a single hex seed color. */
export type M3SeedTokens = Record<
  | "--wqf-bg"
  | "--wqf-surface"
  | "--wqf-surface-container"
  | "--wqf-surface-muted"
  | "--wqf-border"
  | "--wqf-border-control"
  | "--wqf-text"
  | "--wqf-text-muted"
  | "--wqf-accent"
  | "--wqf-accent-contrast"
  | "--wqf-tonal-bg"
  | "--wqf-tonal-fg",
  LightDarkToken
>;

function parseHexColor(hex: string): [number, number, number] {
  if (!HEX_COLOR_PATTERN.test(hex)) {
    throw new Error(`Invalid themeSeed "${hex}": expected a 6-digit hex color like #6750A4`);
  }
  return [
    Number.parseInt(hex.slice(1, 3), 16),
    Number.parseInt(hex.slice(3, 5), 16),
    Number.parseInt(hex.slice(5, 7), 16),
  ];
}

function formatHex(r: number, g: number, b: number): string {
  const toByte = (value: number): string =>
    Math.min(255, Math.max(0, Math.round(value)))
      .toString(16)
      .padStart(2, "0");
  return `#${toByte(r)}${toByte(g)}${toByte(b)}`;
}

function srgbToLinear(channel255: number): number {
  const c = channel255 / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function linearToSrgb(linear: number): number {
  const clamped = Math.min(1, Math.max(0, linear));
  const c = clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * clamped ** (1 / 2.4) - 0.055;
  return c * 255;
}

function rgbToLch(r255: number, g255: number, b255: number): { l: number; c: number; h: number } {
  const r = srgbToLinear(r255);
  const g = srgbToLinear(g255);
  const b = srgbToLinear(b255);

  const x = 0.4124564 * r + 0.3575761 * g + 0.1804375 * b;
  const y = 0.2126729 * r + 0.7151522 * g + 0.072175 * b;
  const z = 0.0193339 * r + 0.119192 * g + 0.9503041 * b;

  const f = (t: number): number => (t > 216 / 24389 ? Math.cbrt(t) : ((24389 / 27) * t + 16) / 116);
  const fx = f(x / D65_WHITE[0]);
  const fy = f(y / D65_WHITE[1]);
  const fz = f(z / D65_WHITE[2]);

  const l = 116 * fy - 16;
  const a = 500 * (fx - fy);
  const bLab = 200 * (fy - fz);
  const c = Math.hypot(a, bLab);
  const h = ((Math.atan2(bLab, a) * 180) / Math.PI + 360) % 360;
  return { l, c, h };
}

function lchToLinearRgb(l: number, c: number, hDeg: number): [number, number, number] {
  const rad = (hDeg * Math.PI) / 180;
  const a = c * Math.cos(rad);
  const bLab = c * Math.sin(rad);

  const fy = (l + 16) / 116;
  const fx = a / 500 + fy;
  const fz = fy - bLab / 200;

  const invF = (t: number): number =>
    t ** 3 > 216 / 24389 ? t ** 3 : (116 * t - 16) / (24389 / 27);
  const x = D65_WHITE[0] * invF(fx);
  const y = D65_WHITE[1] * invF(fy);
  const z = D65_WHITE[2] * invF(fz);

  const r = 3.2404542 * x - 1.5371385 * y - 0.4985314 * z;
  const g = -0.969266 * x + 1.8760108 * y + 0.041556 * z;
  const b = 0.0556434 * x - 0.2040259 * y + 1.0572252 * z;
  return [r, g, b];
}

function isInGamut([r, g, b]: [number, number, number]): boolean {
  const eps = 1e-4;
  return r >= -eps && r <= 1 + eps && g >= -eps && g <= 1 + eps && b >= -eps && b <= 1 + eps;
}

/**
 * Samples a color at exact CIE L* `tone` (`0..100`) and `hueDeg`, reducing chroma
 * only as needed to stay inside the sRGB gamut so target contrast is preserved.
 */
function toneHex(hueDeg: number, targetChroma: number, tone: number): string {
  if (tone <= 0) {
    return "#000000";
  }
  if (tone >= 100) {
    return "#ffffff";
  }
  const direct = lchToLinearRgb(tone, targetChroma, hueDeg);
  if (isInGamut(direct)) {
    return formatHex(linearToSrgb(direct[0]), linearToSrgb(direct[1]), linearToSrgb(direct[2]));
  }
  let low = 0;
  let high = targetChroma;
  for (let i = 0; i < 24; i += 1) {
    const mid = (low + high) / 2;
    if (isInGamut(lchToLinearRgb(tone, mid, hueDeg))) {
      low = mid;
    } else {
      high = mid;
    }
  }
  const [r, g, b] = lchToLinearRgb(tone, low, hueDeg);
  return formatHex(linearToSrgb(r), linearToSrgb(g), linearToSrgb(b));
}

/** Generates light/dark Material Design 3 `--wqf-*` color tokens from a hex seed. */
export function generateM3SeedTokens(seedHex: string): M3SeedTokens {
  const [r, g, b] = parseHexColor(seedHex);
  const { c, h } = rgbToLch(r, g, b);

  // Preserve achromatic seeds as grayscale rather than inventing a hue.
  const primaryChroma = c < 4 ? c : Math.min(Math.max(c, 36), 56);
  const neutralChroma = Math.min(c * 0.08, 6);
  const neutralVariantChroma = Math.min(c * 0.16, 10);

  return {
    "--wqf-bg": {
      light: toneHex(h, neutralChroma, 96),
      dark: toneHex(h, neutralChroma, 6),
    },
    "--wqf-surface": {
      light: toneHex(h, neutralChroma, 100),
      dark: toneHex(h, neutralChroma, 11),
    },
    "--wqf-surface-container": {
      light: toneHex(h, neutralChroma, 92),
      dark: toneHex(h, neutralChroma, 15),
    },
    "--wqf-surface-muted": {
      light: toneHex(h, neutralChroma, 88),
      dark: toneHex(h, neutralChroma, 19),
    },
    "--wqf-border": {
      light: toneHex(h, neutralVariantChroma, 80),
      dark: toneHex(h, neutralVariantChroma, 30),
    },
    "--wqf-border-control": {
      light: toneHex(h, neutralVariantChroma, 48),
      dark: toneHex(h, neutralVariantChroma, 60),
    },
    "--wqf-text": {
      light: toneHex(h, neutralChroma, 10),
      dark: toneHex(h, neutralChroma, 90),
    },
    "--wqf-text-muted": {
      light: toneHex(h, neutralVariantChroma, 30),
      dark: toneHex(h, neutralVariantChroma, 80),
    },
    "--wqf-accent": {
      light: toneHex(h, primaryChroma, 40),
      dark: toneHex(h, primaryChroma, 80),
    },
    "--wqf-accent-contrast": {
      light: toneHex(h, primaryChroma, 100),
      dark: toneHex(h, primaryChroma, 20),
    },
    "--wqf-tonal-bg": {
      light: toneHex(h, primaryChroma, 90),
      dark: toneHex(h, primaryChroma, 30),
    },
    "--wqf-tonal-fg": {
      light: toneHex(h, primaryChroma, 10),
      dark: toneHex(h, primaryChroma, 90),
    },
  };
}

/** Emits a build-time `@layer wqf-theme` stylesheet for `themeSeed`. */
export function renderSeedThemeCss(seedHex: string): string {
  const tokens = generateM3SeedTokens(seedHex);
  const declarations = Object.entries(tokens)
    .map(([name, pair]) => `${name}:light-dark(${pair.light},${pair.dark});`)
    .join("");
  return `@layer wqf-theme{[data-wqf-theme="default"]{${declarations}}}`;
}
