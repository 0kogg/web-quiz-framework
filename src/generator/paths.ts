import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { parse, resolve } from "node:path";
import { isInsideDirectory } from "../content";

/** Normalizes a base path to a leading and trailing slash (`/` or `/repo/`). */
export function normalizeBasePath(basePath: string): string {
  const trimmed = basePath.trim();
  if (trimmed === "" || trimmed === "/") {
    return "/";
  }
  return `/${trimmed.replace(/^\/+|\/+$/g, "")}/`;
}

export function withBase(basePath: string, path: string): string {
  return `${normalizeBasePath(basePath)}${path.replace(/^\/+/, "")}`;
}

export function toPathList(value: string | string[] | undefined): string[] {
  if (value === undefined) {
    return [];
  }
  return Array.isArray(value) ? value : [value];
}

/** Written into every output directory so later builds know it is safe to replace. */
export const BUILD_MARKER = ".wqf-build";

/**
 * Why `outDir` must not be deleted, or `undefined` when it is safe: it must not
 * be the filesystem root or home directory, must not contain the project, and
 * if it already has files they must come from an earlier build.
 */
export function unsafeOutDirReason(
  outDir: string,
  protectedDirs: readonly string[],
): string | undefined {
  if (outDir === parse(outDir).root) {
    return "it is the filesystem root";
  }
  if (outDir === resolve(homedir())) {
    return "it is your home directory";
  }
  for (const dir of protectedDirs) {
    if (isInsideDirectory(outDir, dir)) {
      return `it contains ${dir}`;
    }
  }
  if (!existsSync(outDir)) {
    return undefined;
  }
  const entries = readdirSync(outDir);
  const previousBuild =
    entries.includes(BUILD_MARKER) ||
    (entries.includes("index.html") && entries.includes("assets"));
  if (entries.length > 0 && !previousBuild) {
    return "it is not empty and was not created by wqf build";
  }
  return undefined;
}
