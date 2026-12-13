import { existsSync, readFileSync } from "node:fs";
import { extname, resolve } from "node:path";
import type { Diagnostic } from "../parsers/diagnostics";
import { issueToDiagnostic } from "../parsers/schema-diagnostics";
import { SiteConfigSchema, type SiteConfig } from "../schema";
import { toPathList } from "./paths";

/** Reads and validates `quiz.config.json` (defaults when it is absent). */
export function loadConfig(
  configPath: string | undefined,
  cwd: string,
  diagnostics: Diagnostic[],
): SiteConfig {
  const resolved = resolve(cwd, configPath ?? "quiz.config.json");
  let raw: unknown = {};
  if (existsSync(resolved)) {
    try {
      raw = JSON.parse(readFileSync(resolved, "utf8")) as unknown;
    } catch (error) {
      diagnostics.push({
        severity: "error",
        code: "E_CONFIG_SYNTAX",
        message: `Invalid JSON in config: ${error instanceof Error ? error.message : String(error)}`,
        file: resolved,
      });
      return SiteConfigSchema.parse({});
    }
  } else if (configPath !== undefined) {
    diagnostics.push({
      severity: "error",
      code: "E_CONFIG_NOT_FOUND",
      message: `Config file not found: ${resolved}`,
      file: resolved,
    });
    return SiteConfigSchema.parse({});
  }

  const parsed = SiteConfigSchema.safeParse(raw);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      diagnostics.push(issueToDiagnostic(issue, { file: resolved }));
    }
    return SiteConfigSchema.parse({});
  }
  return parsed.data;
}

export interface SiteFile {
  content: Buffer;
  extension: string;
}

export interface SiteFiles {
  /** Contents of every site-level `customCss` file, in order. */
  customCss: string[];
  favicon?: SiteFile;
  logo?: SiteFile;
}

/** Reads the config's `customCss`, `favicon`, and `logo` files (paths relative to the config). */
export function readSiteFiles(
  config: SiteConfig,
  configDir: string,
  diagnostics: Diagnostic[],
): SiteFiles {
  const files: SiteFiles = { customCss: [] };
  for (const customCssFile of toPathList(config.customCss)) {
    const customCssPath = resolve(configDir, customCssFile);
    if (extname(customCssPath).toLowerCase() !== ".css") {
      diagnostics.push({
        severity: "error",
        code: "E_CUSTOM_CSS_TYPE",
        message: `customCss must be a .css file: ${customCssPath}`,
        file: customCssPath,
      });
      continue;
    }
    if (!existsSync(customCssPath)) {
      diagnostics.push({
        severity: "error",
        code: "E_CUSTOM_CSS_NOT_FOUND",
        message: `customCss file not found: ${customCssPath}`,
        file: customCssPath,
      });
      continue;
    }
    try {
      files.customCss.push(readFileSync(customCssPath, "utf8"));
    } catch (error) {
      diagnostics.push({
        severity: "error",
        code: "E_CUSTOM_CSS_READ",
        message: `Could not read customCss: ${error instanceof Error ? error.message : String(error)}`,
        file: customCssPath,
      });
    }
  }

  if (config.favicon !== undefined) {
    const faviconPath = resolve(configDir, config.favicon);
    if (!existsSync(faviconPath)) {
      diagnostics.push({
        severity: "error",
        code: "E_FAVICON_NOT_FOUND",
        message: `favicon file not found: ${faviconPath}`,
        file: faviconPath,
      });
    } else {
      try {
        files.favicon = { content: readFileSync(faviconPath), extension: extname(faviconPath) };
      } catch (error) {
        diagnostics.push({
          severity: "error",
          code: "E_FAVICON_READ",
          message: `Could not read favicon: ${error instanceof Error ? error.message : String(error)}`,
          file: faviconPath,
        });
      }
    }
  }

  if (config.logo !== undefined) {
    const logoPath = resolve(configDir, config.logo);
    if (!existsSync(logoPath)) {
      diagnostics.push({
        severity: "error",
        code: "E_LOGO_NOT_FOUND",
        message: `logo file not found: ${logoPath}`,
        file: logoPath,
      });
    } else {
      try {
        files.logo = { content: readFileSync(logoPath), extension: extname(logoPath) };
      } catch (error) {
        diagnostics.push({
          severity: "error",
          code: "E_LOGO_READ",
          message: `Could not read logo: ${error instanceof Error ? error.message : String(error)}`,
          file: logoPath,
        });
      }
    }
  }

  return files;
}
