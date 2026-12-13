import { copyFileSync, cpSync, mkdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import type { MediaAsset } from "../content";
import type { SiteConfig } from "../schema";
import { pageAssets, type Manifest } from "./client-assets";
import { containsKatex, type CompiledQuizEntry } from "./compile";
import type { CssSource } from "./external";
import { emitFonts } from "./fonts";
import { withBase } from "./paths";
import type { SiteFiles } from "./site-config";
import {
  renderCatalogPage,
  renderQuizPage,
  type CatalogData,
  type CatalogQuizEntry,
} from "./templates";

/** Inline fallback favicon so pages never 404 on /favicon.ico. */
const DEFAULT_FAVICON =
  "data:image/svg+xml," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#2563eb"/><path d="M16 34l10 10 22-24" fill="none" stroke="#fff" stroke-width="8"/></svg>',
  );

function copyKatexAssets(outDir: string): void {
  const require = createRequire(import.meta.url);
  const katexDist = dirname(require.resolve("katex"));
  const target = join(outDir, "assets", "katex");
  mkdirSync(target, { recursive: true });
  copyFileSync(join(katexDist, "katex.min.css"), join(target, "katex.min.css"));
  cpSync(join(katexDist, "fonts"), join(target, "fonts"), { recursive: true });
}

const BUNDLED_FONTS = [
  {
    pkg: "@fontsource-variable/google-sans-flex",
    family: "Google Sans Flex Variable",
    weight: "1 1000",
    file: "google-sans-flex-latin-ext-wght-normal.woff2",
    range:
      "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F,U+A720-A7FF",
  },
  {
    pkg: "@fontsource-variable/google-sans-flex",
    family: "Google Sans Flex Variable",
    weight: "1 1000",
    file: "google-sans-flex-latin-wght-normal.woff2",
    range:
      "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD",
  },
  {
    pkg: "@fontsource-variable/roboto-flex",
    family: "Roboto Flex Variable",
    weight: "100 1000",
    file: "roboto-flex-latin-ext-wght-normal.woff2",
    range:
      "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F,U+A720-A7FF",
  },
  {
    pkg: "@fontsource-variable/roboto-flex",
    family: "Roboto Flex Variable",
    weight: "100 1000",
    file: "roboto-flex-latin-wght-normal.woff2",
    range:
      "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD",
  },
] as const;

function copyFontAssets(outDir: string): void {
  const require = createRequire(import.meta.url);
  const target = join(outDir, "assets", "wqf-fonts");
  mkdirSync(target, { recursive: true });
  const rules = BUNDLED_FONTS.map((font) => {
    const pkgDir = dirname(require.resolve(`${font.pkg}/package.json`));
    copyFileSync(join(pkgDir, "files", font.file), join(target, font.file));
    return `@font-face{font-family:'${font.family}';font-style:normal;font-display:swap;font-weight:${font.weight};src:url(./${font.file}) format('woff2-variations');unicode-range:${font.range};}`;
  });
  writeFileSync(join(target, "fonts.css"), `${rules.join("\n")}\n`, "utf8");
}

function copyMediaAssets(outDir: string, assets: readonly MediaAsset[]): void {
  for (const asset of assets) {
    const target = join(outDir, asset.targetPath);
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(asset.sourcePath, target);
  }
}

function toCatalogEntry(entry: CompiledQuizEntry, includeSources: boolean): CatalogQuizEntry {
  return {
    slug: entry.slug,
    title: entry.compiled.title,
    description: entry.compiled.description,
    cover: entry.compiled.cover,
    category: entry.compiled.category,
    difficulty: entry.compiled.difficulty,
    tags: entry.compiled.tags,
    estimatedMinutes: entry.compiled.estimatedMinutes,
    questionCount: entry.compiled.questions.length,
    ...(includeSources ? { source: { format: entry.format, text: entry.source } } : {}),
  };
}

/** `@layer wqf-overrides { ... }` around author CSS. */
function overridesLayer(files: readonly CssSource[]): string {
  return `@layer wqf-overrides {\n${files.map((file) => file.content.trimEnd()).join("\n")}\n}\n`;
}

export interface EmitSiteOptions {
  outDir: string;
  basePath: string;
  /** The site config as the templates see it (base path and resolved messages applied). */
  site: SiteConfig;
  manifest: Manifest;
  compiled: readonly CompiledQuizEntry[];
  siteFiles: SiteFiles;
  quizCustomCss: ReadonlyMap<string, readonly CssSource[]>;
  liveReload?: boolean;
}

/**
 * Writes everything after the client bundles: hashed site assets (fonts,
 * custom CSS, favicon, logo), KaTeX and media files, `data/catalog.json`, the
 * catalog page, and one page per quiz.
 */
export function emitSite({
  outDir,
  basePath,
  site,
  manifest,
  compiled,
  siteFiles,
  quizCustomCss,
  liveReload,
}: EmitSiteOptions): void {
  const emitAsset = (content: string | Buffer, name: string, extension: string): string => {
    const hash = createHash("sha256").update(content).digest("hex").slice(0, 8);
    const fileName = `${name}-${hash}${extension}`;
    writeFileSync(join(outDir, "assets", fileName), content);
    return withBase(basePath, `assets/${fileName}`);
  };

  const fonts = emitFonts(outDir, basePath, siteFiles.fonts);
  // Fonts first, so the site's customCss can still change the font tokens.
  const siteStylesheets = [
    ...fonts.remoteStylesheets,
    ...(fonts.stylesheet === undefined ? [] : [fonts.stylesheet]),
  ];
  const customStylesheet =
    siteFiles.customCss.length === 0
      ? undefined
      : emitAsset(overridesLayer(siteFiles.customCss), "wqf-custom", ".css");
  const faviconHref =
    siteFiles.favicon === undefined
      ? DEFAULT_FAVICON
      : emitAsset(siteFiles.favicon.content, "favicon", siteFiles.favicon.extension);
  const logoHref =
    siteFiles.logo === undefined
      ? undefined
      : emitAsset(siteFiles.logo.content, "logo", siteFiles.logo.extension);

  copyFontAssets(outDir);
  // Only ship KaTeX's CSS and fonts when a quiz actually compiled math.
  if (compiled.some((entry) => containsKatex(entry.compiled))) {
    copyKatexAssets(outDir);
  }
  for (const entry of compiled) {
    copyMediaAssets(outDir, entry.assets);
  }

  const fontStylesheet = withBase(basePath, "assets/wqf-fonts/fonts.css");
  const catalogStylesheets = [
    fontStylesheet,
    ...siteStylesheets,
    ...(customStylesheet === undefined ? [] : [customStylesheet]),
  ];

  const catalogData: CatalogData = {
    title: site.title,
    description: site.description,
    ...(logoHref === undefined ? {} : { logo: logoHref }),
    quizzes: compiled
      .map((entry) => toCatalogEntry(entry, site.includeSources))
      .sort((a, b) => a.title.localeCompare(b.title)),
  };
  mkdirSync(join(outDir, "data"), { recursive: true });
  writeFileSync(
    join(outDir, "data", "catalog.json"),
    `${JSON.stringify(catalogData, null, 2)}\n`,
    "utf8",
  );

  writeFileSync(
    join(outDir, "index.html"),
    renderCatalogPage({
      site,
      data: catalogData,
      assets: pageAssets(manifest, basePath, "catalog", catalogStylesheets),
      fontPreloads: fonts.preloads,
      faviconHref,
      liveReload,
    }),
    "utf8",
  );

  const katexStylesheet = withBase(basePath, "assets/katex/katex.min.css");
  for (const entry of compiled) {
    const stylesheets: string[] = [fontStylesheet];
    if (containsKatex(entry.compiled)) {
      stylesheets.push(katexStylesheet);
    }
    stylesheets.push(...siteStylesheets);
    if (customStylesheet !== undefined) {
      stylesheets.push(customStylesheet);
    }
    const quizCustom = quizCustomCss.get(entry.file);
    if (quizCustom !== undefined) {
      stylesheets.push(emitAsset(overridesLayer(quizCustom), "wqf-quiz-custom", ".css"));
    }
    const quizDir = join(outDir, "quizzes", entry.slug);
    mkdirSync(quizDir, { recursive: true });
    writeFileSync(
      join(quizDir, "index.html"),
      renderQuizPage({
        site,
        quiz: entry.compiled,
        assets: pageAssets(manifest, basePath, "quiz", stylesheets),
        fontPreloads: fonts.preloads,
        faviconHref,
        liveReload,
      }),
      "utf8",
    );
  }
}
