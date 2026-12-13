import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  checkExternalResources,
  cssUrls,
  isOriginAllowed,
  remoteOrigin,
} from "../../src/generator/external";
import type { Diagnostic } from "../../src/parsers/diagnostics";

describe("cssUrls", () => {
  it("finds url(), @import, and image-set() URLs with their lines", () => {
    const css = [
      '@import "https://a.example/one.css";',
      "@import url(https://a.example/two.css) screen;",
      ".x {",
      "  background: url( 'https://b.example/bg.png' ), url(./local.png);",
      '  background-image: image-set("https://c.example/1x.png" 1x, url(//d.example/2x.png) 2x);',
      "}",
      "@font-face { src: url(\"https://e.example/f.woff2\") format('woff2'); }",
    ].join("\n");
    expect(cssUrls(css)).toEqual([
      { url: "https://a.example/one.css", line: 1 },
      { url: "https://a.example/two.css", line: 2 },
      { url: "https://b.example/bg.png", line: 4 },
      { url: "./local.png", line: 4 },
      { url: "https://c.example/1x.png", line: 5 },
      { url: "//d.example/2x.png", line: 5 },
      { url: "https://e.example/f.woff2", line: 7 },
    ]);
  });

  it("skips comments and ordinary strings", () => {
    const css = [
      "/* url(https://comment.example/a.png)",
      "   @import 'https://comment.example/b.css'; */",
      '.x::before { content: "url(https://string.example/c.png)"; font-family: "Inter"; }',
      ".y { background: URL(https://upper.example/d.png); }",
    ].join("\n");
    expect(cssUrls(css)).toEqual([{ url: "https://upper.example/d.png", line: 4 }]);
  });
});

describe("remote origins", () => {
  it("recognises http(s) and protocol-relative URLs only", () => {
    expect(remoteOrigin("https://a.example/x.png?y=1")).toBe("https://a.example");
    expect(remoteOrigin(" //cdn.example:8443/x")).toBe("https://cdn.example:8443");
    expect(remoteOrigin("HTTP://A.example/x")).toBe("http://a.example");
    expect(remoteOrigin("./x.png")).toBeUndefined();
    expect(remoteOrigin("/x.png")).toBeUndefined();
    expect(remoteOrigin("data:image/png;base64,AA")).toBeUndefined();
  });

  it("allows nothing, everything, or listed origins", () => {
    expect(isOriginAllowed(false, "https://a.example")).toBe(false);
    expect(isOriginAllowed(true, "https://a.example")).toBe(true);
    expect(isOriginAllowed(["https://a.example/"], "https://a.example")).toBe(true);
    expect(isOriginAllowed(["https://a.example"], "http://a.example")).toBe(false);
    expect(isOriginAllowed(["https://a.example"], "https://b.a.example")).toBe(false);
  });

  it("reports each blocked URL with where it came from", () => {
    const diagnostics: Diagnostic[] = [];
    const allowed = checkExternalResources(
      {
        policy: ["https://ok.example"],
        cwd: "/site",
        configPath: "/site/quiz.config.json",
        quizzes: [
          {
            file: "/site/quizzes/a.md",
            external: [
              { url: "https://ok.example/a.png", element: "img", attribute: "src" },
              { url: "https://no.example/v.jpg", element: "video", attribute: "poster" },
            ],
          },
        ],
        stylesheets: [
          { path: "/site/custom.css", content: "\n@import 'https://no.example/x.css';" },
        ],
        fontStylesheets: ["https://fonts.no.example/css"],
      },
      diagnostics,
    );
    expect(allowed).toEqual(["https://ok.example/a.png"]);
    expect(diagnostics.map(({ code, file, line, path }) => ({ code, file, line, path }))).toEqual([
      {
        code: "E_EXTERNAL_RESOURCE",
        file: join("quizzes", "a.md"),
        line: undefined,
        path: "media:https://no.example/v.jpg",
      },
      { code: "E_EXTERNAL_RESOURCE", file: "custom.css", line: 2, path: undefined },
      { code: "E_EXTERNAL_RESOURCE", file: "quiz.config.json", line: undefined, path: "fonts" },
    ]);
    expect(diagnostics[0]?.message).toBe(
      'A video poster loads "https://no.example/v.jpg" from another site. Download the file into the site, or allow it in quiz.config.json with "externalResources": ["https://no.example"] (or build with --allow-external-resources).',
    );
  });
});
