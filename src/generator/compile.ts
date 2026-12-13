import { createHash } from "node:crypto";
import { dirname, relative } from "node:path";
import { compileQuiz, type ExternalReference, type MediaAsset } from "../content";
import type { Diagnostic } from "../parsers/diagnostics";
import type { CompiledQuiz } from "../schema";
import type { LoadedQuiz } from "./discover";

export interface CompiledQuizEntry extends LoadedQuiz {
  compiled: CompiledQuiz;
  assets: MediaAsset[];
  /** Media URLs on other sites, checked against `externalResources` by the build. */
  external: ExternalReference[];
}

type CompileResult = Awaited<ReturnType<typeof compileQuiz>>;

/**
 * State kept between builds by `wqf dev` so a rebuild only redoes what
 * changed. A plain `wqf build` passes none and compiles everything.
 */
export interface BuildCache {
  /** Compiled quizzes keyed by {@link compileKey}; pruned to the quizzes of the last build. */
  compiled: Map<string, CompileResult>;
  /** A prebuilt client bundle to copy instead of running Vite, with the base path it was built for. */
  client?: { dir: string; basePath: string };
}

export function createBuildCache(): BuildCache {
  return { compiled: new Map() };
}

/**
 * A quiz compiles the same while its file, source text, and asset root are
 * unchanged. Media files are not part of the key: `wqf dev` clears the cache
 * when one changes.
 */
function compileKey(entry: LoadedQuiz, quizzesDir: string): string {
  return createHash("sha256")
    .update(entry.file)
    .update("\0")
    .update(quizzesDir)
    .update("\0")
    .update(entry.source)
    .digest("hex");
}

/** Compiles rich content for every quiz, reusing cached results when given a cache. */
export async function compileQuizzes(
  quizzes: readonly LoadedQuiz[],
  cwd: string,
  quizzesDir: string,
  diagnostics: Diagnostic[],
  cache?: BuildCache,
): Promise<CompiledQuizEntry[]> {
  const compiled: CompiledQuizEntry[] = [];
  const usedKeys = new Set<string>();
  for (const entry of quizzes) {
    const displayPath = relative(cwd, entry.file) || entry.file;
    const key = compileKey(entry, quizzesDir);
    usedKeys.add(key);
    try {
      let result = cache?.compiled.get(key);
      if (result === undefined) {
        result = await compileQuiz(entry.quiz, {
          quizSlug: entry.slug,
          sourceDir: dirname(entry.file),
          assetRoot: quizzesDir,
        });
        cache?.compiled.set(key, result);
      }
      for (const issue of result.issues) {
        diagnostics.push({
          severity: issue.severity ?? "error",
          code: issue.code,
          message: issue.message,
          file: displayPath,
          path: issue.path,
        });
      }
      compiled.push({
        ...entry,
        compiled: result.quiz,
        assets: result.assets,
        external: result.external,
      });
    } catch (error) {
      diagnostics.push({
        severity: "error",
        code: "E_RICH_CONTENT",
        message: `Failed to compile rich content: ${error instanceof Error ? error.message : String(error)}`,
        file: displayPath,
      });
    }
  }
  if (cache !== undefined) {
    for (const key of cache.compiled.keys()) {
      if (!usedKeys.has(key)) {
        cache.compiled.delete(key);
      }
    }
  }
  return compiled;
}

/** Whether any compiled HTML string contains KaTeX output. */
export function containsKatex(value: unknown): boolean {
  if (typeof value === "string") {
    return value.includes('class="katex');
  }
  if (Array.isArray(value)) {
    return value.some(containsKatex);
  }
  if (value !== null && typeof value === "object") {
    return Object.values(value).some(containsKatex);
  }
  return false;
}
