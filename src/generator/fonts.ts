import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { FONT_ROLES, type FontRole } from "../schema";
import { withBase } from "./paths";
import type { SiteFont, SiteFontFile } from "./site-config";

/**
 * What each token falls back to after the configured family. These repeat the
 * defaults in `src/client/styles/tokens.css`, so a missing glyph (or a font
 * that fails to load) shows the same text as a site without `fonts`.
 */
const FALLBACKS: Record<FontRole, string> = {
  sans: "system-ui, -apple-system, sans-serif",
  heading: "var(--wqf-font-sans)",
  mono: "ui-monospace, SFMono-Regular, monospace",
};

/** Roles whose first file is preloaded: the fonts every page shows straight away. */
const PRELOADED_ROLES: ReadonlySet<FontRole> = new Set(["sans", "heading"]);

export interface FontAssets {
  /** Remote font stylesheets (`fonts.*.stylesheet`), linked before {@link stylesheet}. */
  remoteStylesheets: string[];
  /** URL of the generated `@font-face` stylesheet, if any font is configured. */
  stylesheet?: string;
  /** Font file URLs for `<link rel="preload" as="font">`. */
  preloads: string[];
}

function fontFace(family: string, file: SiteFontFile, url: string): string {
  const lines = [
    `  font-family: "${family}";`,
    `  src: url("${url}") format("${file.format}");`,
    ...(file.weight === undefined ? [] : [`  font-weight: ${file.weight};`]),
    `  font-style: ${file.style};`,
    "  font-display: swap;",
    ...(file.unicodeRange === undefined ? [] : [`  unicode-range: ${file.unicodeRange};`]),
  ];
  return `@font-face {\n${lines.join("\n")}\n}`;
}

/**
 * Copies the configured font files to `assets/fonts/` with a content hash in
 * their names and writes one stylesheet with their `@font-face` rules and the
 * `--wqf-font-*` tokens. The tokens go in `wqf-overrides`, and the stylesheet
 * is linked before `customCss`, so custom CSS can still change them.
 */
export function emitFonts(
  outDir: string,
  basePath: string,
  fonts: Partial<Record<FontRole, SiteFont>>,
): FontAssets {
  const faces: string[] = [];
  const tokens: string[] = [];
  const preloads: string[] = [];
  const remoteStylesheets: string[] = [];
  for (const role of FONT_ROLES) {
    const font = fonts[role];
    if (font === undefined) {
      continue;
    }
    if (font.stylesheet !== undefined && !remoteStylesheets.includes(font.stylesheet)) {
      remoteStylesheets.push(font.stylesheet);
    }
    tokens.push(`    --wqf-font-${role}: "${font.family}", ${FALLBACKS[role]};`);
    font.files.forEach((file, index) => {
      const hash = createHash("sha256").update(file.content).digest("hex").slice(0, 8);
      const fileName = `${file.name.replace(/[^\w.-]+/g, "-")}-${hash}.${file.format}`;
      mkdirSync(join(outDir, "assets", "fonts"), { recursive: true });
      writeFileSync(join(outDir, "assets", "fonts", fileName), file.content);
      // The stylesheet sits in assets/, so the relative URL works under any base path.
      faces.push(fontFace(font.family, file, `fonts/${fileName}`));
      if (index === 0 && PRELOADED_ROLES.has(role) && file.unicodeRange === undefined) {
        const href = withBase(basePath, `assets/fonts/${fileName}`);
        if (!preloads.includes(href)) {
          preloads.push(href);
        }
      }
    });
  }
  if (tokens.length === 0) {
    return { remoteStylesheets, preloads: [] };
  }

  const css = `${faces.join("\n\n")}${faces.length === 0 ? "" : "\n\n"}@layer wqf-overrides {\n  :root {\n${tokens.join("\n")}\n  }\n}\n`;
  const hash = createHash("sha256").update(css).digest("hex").slice(0, 8);
  const fileName = `wqf-fonts-${hash}.css`;
  writeFileSync(join(outDir, "assets", fileName), css);
  return { remoteStylesheets, stylesheet: withBase(basePath, `assets/${fileName}`), preloads };
}
