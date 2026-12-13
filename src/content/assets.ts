import { createHash } from "node:crypto";
import { existsSync, readFileSync, realpathSync, statSync } from "node:fs";
import { basename, extname, isAbsolute, relative, resolve } from "node:path";
import type { Root, RootContent } from "hast";

/** A local media file that the generator must copy into the output directory. */
export interface MediaAsset {
  sourcePath: string;
  targetPath: string;
}

/** A media URL on another site; the generator decides whether it is allowed. */
export interface ExternalReference {
  url: string;
  element: "img" | "audio" | "video" | "source" | "track";
  attribute: "src" | "poster";
}

export interface MediaAssetIssue {
  /** Defaults to `"error"`. */
  severity?: "error" | "warning";
  code: string;
  message: string;
  path?: string;
}

export interface MediaAssetOptions {
  quizSlug: string;
  /** Directory of the quiz source file; relative media resolves against it. */
  sourceDir: string;
  /**
   * Media must resolve inside this directory (the quizzes directory in a
   * build). Anything outside it is rejected so a quiz cannot publish arbitrary
   * files from the build machine.
   */
  assetRoot: string;
  /** URL prefix rewritten into the HTML, relative to the quiz page. */
  mediaUrlBase: string;
  assets: MediaAsset[];
  issues: MediaAssetIssue[];
  /** Collects media URLs that point at other sites. */
  external?: ExternalReference[];
}

type MediaTag = ExternalReference["element"];
/** The URL attributes of each media element. */
const MEDIA_ATTRIBUTES: Record<MediaTag, readonly ExternalReference["attribute"][]> = {
  img: ["src"],
  audio: ["src"],
  video: ["src", "poster"],
  source: ["src"],
  track: ["src"],
};
const isMediaTag = (tag: string): tag is MediaTag => Object.hasOwn(MEDIA_ATTRIBUTES, tag);
/** File types that may be copied into the site as media. */
export const MEDIA_EXTENSIONS = new Set([
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".webp",
  ".avif",
  ".svg",
  ".mp3",
  ".ogg",
  ".oga",
  ".wav",
  ".m4a",
  ".mp4",
  ".m4v",
  ".webm",
  ".ogv",
  ".vtt",
]);
/** Absolute URLs, protocol-relative URLs, and fragments are left untouched. */
const EXTERNAL_URL = /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i;
/** URLs the browser fetches from another site. */
const REMOTE_URL = /^(?:https?:)?\/\//i;
/** File types allowed for a poster image and a caption track. */
const POSTER_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".gif", ".webp", ".avif", ".svg"]);
const TRACK_EXTENSIONS = new Set([".vtt"]);

function splitUrlSuffix(url: string): [path: string, suffix: string] {
  const index = url.search(/[?#]/);
  return index < 0 ? [url, ""] : [url.slice(0, index), url.slice(index)];
}

/** Markdown percent-encodes paths (`my%20image.png`); files on disk are not. */
function decodePath(path: string): string {
  try {
    return decodeURIComponent(path);
  } catch {
    return path;
  }
}

/** True when `path` is `root` itself or somewhere beneath it. */
export function isInsideDirectory(root: string, path: string): boolean {
  const rel = relative(root, path);
  return rel === "" || (!rel.startsWith("..") && !isAbsolute(rel));
}

function resolveMediaElement(
  element: Extract<RootContent, { type: "element" }>,
  tag: MediaTag,
  attribute: ExternalReference["attribute"],
  options: MediaAssetOptions,
): void {
  const src = element.properties[attribute];
  if (typeof src !== "string" || src === "") {
    return;
  }
  if (REMOTE_URL.test(src.trim())) {
    options.external?.push({ url: src.trim(), element: tag, attribute });
    if (tag === "img") {
      // Do not tell the other site which quiz page the reader is on, and
      // only fetch images the reader scrolls to.
      element.properties["referrerPolicy"] = "no-referrer";
      element.properties["loading"] = "lazy";
    }
    return;
  }
  if (EXTERNAL_URL.test(src)) {
    return;
  }

  const [pathPart, suffix] = splitUrlSuffix(src);
  const decoded = decodePath(pathPart);
  if (decoded.startsWith("/") || decoded.startsWith("\\") || isAbsolute(decoded)) {
    options.issues.push({
      code: "E_MEDIA_OUTSIDE_ROOT",
      message: `Media path must be relative to the quiz file: "${src}"`,
      path: `media:${src}`,
    });
    return;
  }
  const absolute = resolve(options.sourceDir, decoded);
  const allowedExtensions =
    tag === "track"
      ? TRACK_EXTENSIONS
      : attribute === "poster"
        ? POSTER_EXTENSIONS
        : MEDIA_EXTENSIONS;
  if (!allowedExtensions.has(extname(absolute).toLowerCase())) {
    options.issues.push({
      code: "E_MEDIA_TYPE",
      message: `Unsupported ${tag === "track" ? "caption" : attribute === "poster" ? "poster" : "media"} file type: "${src}" (allowed: ${[...allowedExtensions].join(", ")})`,
      path: `media:${src}`,
    });
    return;
  }
  if (!isInsideDirectory(options.assetRoot, absolute)) {
    options.issues.push({
      code: "E_MEDIA_OUTSIDE_ROOT",
      message: `Media path "${src}" points outside the quizzes directory (${options.assetRoot})`,
      path: `media:${src}`,
    });
    return;
  }
  if (!existsSync(absolute) || !statSync(absolute).isFile()) {
    options.issues.push({
      code: "E_MEDIA_NOT_FOUND",
      message: `Media asset not found: "${src}" (resolved to ${absolute})`,
      path: `media:${src}`,
    });
    return;
  }
  // Symlinks must not lead outside the root either.
  if (!isInsideDirectory(realpathSync(options.assetRoot), realpathSync(absolute))) {
    options.issues.push({
      code: "E_MEDIA_OUTSIDE_ROOT",
      message: `Media path "${src}" links to a file outside the quizzes directory`,
      path: `media:${src}`,
    });
    return;
  }

  let targetName = basename(
    options.assets.find((asset) => asset.sourcePath === absolute)?.targetPath ?? "",
  );
  if (targetName === "") {
    const hash = createHash("sha256").update(readFileSync(absolute)).digest("hex").slice(0, 8);
    const safeName = basename(absolute).replace(/[^a-zA-Z0-9._-]/g, "-");
    targetName = `${hash}-${safeName}`;
    options.assets.push({
      sourcePath: absolute,
      targetPath: `assets/media/${options.quizSlug}/${targetName}`,
    });
  }

  element.properties[attribute] = `${options.mediaUrlBase}${targetName}${suffix}`;
}

function visit(node: Root | RootContent, options: MediaAssetOptions): void {
  if (node.type === "element" && isMediaTag(node.tagName)) {
    for (const attribute of MEDIA_ATTRIBUTES[node.tagName]) {
      resolveMediaElement(node, node.tagName, attribute, options);
    }
  }
  if ("children" in node) {
    for (const child of node.children) {
      visit(child, options);
    }
  }
}

/**
 * Rehype plugin: discovers relative media references (`src`, and a video's
 * `poster`), validates that the files exist, records copy operations, and
 * rewrites them to hashed site-relative URLs. Remote URLs are collected in
 * `external` and left as they are. Runs before sanitization so the final tree
 * is still sanitized.
 */
export function rehypeMediaAssets(options: MediaAssetOptions) {
  return (tree: Root): void => {
    visit(tree, options);
  };
}
