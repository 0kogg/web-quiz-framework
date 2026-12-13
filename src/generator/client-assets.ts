import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { build as viteBuild } from "vite";
import type { BuildCache } from "./compile";
import { normalizeBasePath, withBase } from "./paths";
import type { PageAssets } from "./templates";

interface ManifestChunk {
  file: string;
  css?: string[];
  imports?: string[];
  isEntry?: boolean;
  src?: string;
}

export type Manifest = Record<string, ManifestChunk>;

/** The package root: the repository in a checkout, the installed package otherwise. */
export const FRAMEWORK_ROOT = fileURLToPath(new URL("../../", import.meta.url));

/** A development checkout builds the client from source instead of using `client/`. */
export function hasClientSources(frameworkRoot = FRAMEWORK_ROOT): boolean {
  return existsSync(join(frameworkRoot, "src", "client", "entries", "catalog.tsx"));
}

async function buildClientBundles(
  frameworkRoot: string,
  assetsDir: string,
  basePath: string,
): Promise<void> {
  await viteBuild({
    configFile: false,
    root: frameworkRoot,
    base: normalizeBasePath(basePath),
    logLevel: "silent",
    build: {
      outDir: assetsDir,
      emptyOutDir: true,
      manifest: true,
      assetsDir: ".",
      rollupOptions: {
        input: {
          catalog: join(frameworkRoot, "src/client/entries/catalog.tsx"),
          quiz: join(frameworkRoot, "src/client/entries/quiz.tsx"),
        },
      },
    },
  });
}

/**
 * Puts the client bundles in `<outDir>/assets`: built from source in a
 * checkout (reusing `cache.client` when it matches the base path), or copied
 * from the prebuilt `client/` folder of an installed package. Returns false
 * when neither exists.
 */
export async function installClientAssets(
  outDir: string,
  basePath: string,
  cache?: BuildCache,
): Promise<boolean> {
  const target = join(outDir, "assets");
  if (hasClientSources()) {
    if (cache === undefined) {
      await buildClientBundles(FRAMEWORK_ROOT, target, basePath);
      return true;
    }
    if (cache.client === undefined || cache.client.basePath !== basePath) {
      invalidateClientCache(cache);
      const dir = mkdtempSync(join(tmpdir(), "wqf-client-"));
      await buildClientBundles(FRAMEWORK_ROOT, dir, basePath);
      cache.client = { dir, basePath };
    }
    cpSync(cache.client.dir, target, { recursive: true });
    return true;
  }
  const prebuilt = join(FRAMEWORK_ROOT, "client");
  if (existsSync(join(prebuilt, ".vite", "manifest.json"))) {
    cpSync(prebuilt, target, { recursive: true });
    return true;
  }
  return false;
}

/** Drops a cached client bundle (framework sources changed). */
export function invalidateClientCache(cache: BuildCache): void {
  if (cache.client !== undefined) {
    rmSync(cache.client.dir, { recursive: true, force: true });
    delete cache.client;
  }
}

export function readManifest(outDir: string): Manifest | undefined {
  const manifestPath = join(outDir, "assets", ".vite", "manifest.json");
  if (!existsSync(manifestPath)) {
    return undefined;
  }
  return JSON.parse(readFileSync(manifestPath, "utf8")) as Manifest;
}

function findManifestEntry(
  manifest: Manifest,
  name: string,
): { key: string; chunk: ManifestChunk } | undefined {
  for (const [key, chunk] of Object.entries(manifest)) {
    if (
      chunk.isEntry === true &&
      (key === name ||
        key.endsWith(`/${name}.tsx`) ||
        key.endsWith(`/${name}.ts`) ||
        key.endsWith(`/${name}.js`))
    ) {
      return { key, chunk };
    }
  }
  return undefined;
}

/** Collects CSS from an entry and every chunk it imports (Vite may hoist shared CSS). */
function collectCss(manifest: Manifest, key: string, seen = new Set<string>()): string[] {
  if (seen.has(key)) {
    return [];
  }
  seen.add(key);
  const chunk = manifest[key];
  if (chunk === undefined) {
    return [];
  }
  return [
    ...(chunk.css ?? []),
    ...(chunk.imports ?? []).flatMap((importKey) => collectCss(manifest, importKey, seen)),
  ];
}

/** Script and stylesheet URLs for one entry page (`catalog` or `quiz`). */
export function pageAssets(
  manifest: Manifest,
  basePath: string,
  entryName: string,
  extraStylesheets: readonly string[] = [],
): PageAssets {
  const entry = findManifestEntry(manifest, entryName);
  const css = entry === undefined ? [] : [...new Set(collectCss(manifest, entry.key))];
  return {
    scripts: entry === undefined ? [] : [withBase(basePath, `assets/${entry.chunk.file}`)],
    stylesheets: [
      ...css.map((stylesheet) => withBase(basePath, `assets/${stylesheet}`)),
      ...extraStylesheets,
    ],
  };
}
