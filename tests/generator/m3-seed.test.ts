import { describe, expect, it } from "vitest";
import { generateM3SeedTokens, renderSeedThemeCss } from "../../src/generator/m3-seed";

function relativeLuminance(hex: string): number {
  const toLinear = (c: number): number => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  const r = toLinear(Number.parseInt(hex.slice(1, 3), 16));
  const g = toLinear(Number.parseInt(hex.slice(3, 5), 16));
  const b = toLinear(Number.parseInt(hex.slice(5, 7), 16));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const lighter = Math.max(la, lb);
  const darker = Math.min(la, lb);
  return (lighter + 0.05) / (darker + 0.05);
}

describe("generateM3SeedTokens", () => {
  it("produces accessible light and dark tonal palettes across diverse seed hues", () => {
    for (const seed of ["#6750A4", "#0B57D0", "#006A6A", "#B3261E", "#D97706", "#444444"]) {
      const tokens = generateM3SeedTokens(seed);
      for (const pair of Object.values(tokens)) {
        expect(pair.light).toMatch(/^#[0-9a-f]{6}$/);
        expect(pair.dark).toMatch(/^#[0-9a-f]{6}$/);
      }

      // Light mode WCAG AA checks (4.5:1 text/accent, 3:1 control outline).
      expect(
        contrastRatio(tokens["--wqf-accent"].light, tokens["--wqf-accent-contrast"].light),
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(tokens["--wqf-tonal-fg"].light, tokens["--wqf-tonal-bg"].light),
      ).toBeGreaterThanOrEqual(7);
      expect(
        contrastRatio(tokens["--wqf-text"].light, tokens["--wqf-surface"].light),
      ).toBeGreaterThanOrEqual(10);
      expect(
        contrastRatio(tokens["--wqf-text-muted"].light, tokens["--wqf-bg"].light),
      ).toBeGreaterThanOrEqual(7);
      expect(
        contrastRatio(tokens["--wqf-border-control"].light, tokens["--wqf-surface"].light),
      ).toBeGreaterThanOrEqual(3);

      // Dark mode WCAG AA checks.
      expect(
        contrastRatio(tokens["--wqf-accent"].dark, tokens["--wqf-accent-contrast"].dark),
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(tokens["--wqf-tonal-fg"].dark, tokens["--wqf-tonal-bg"].dark),
      ).toBeGreaterThanOrEqual(7);
      expect(
        contrastRatio(tokens["--wqf-text"].dark, tokens["--wqf-surface"].dark),
      ).toBeGreaterThanOrEqual(10);
      expect(
        contrastRatio(tokens["--wqf-text-muted"].dark, tokens["--wqf-surface"].dark),
      ).toBeGreaterThanOrEqual(7);
      expect(
        contrastRatio(tokens["--wqf-border-control"].dark, tokens["--wqf-surface"].dark),
      ).toBeGreaterThanOrEqual(3);
    }
  });

  it("rejects non-hex seed values", () => {
    expect(() => generateM3SeedTokens("purple")).toThrow();
    expect(() => generateM3SeedTokens("#123")).toThrow();
  });

  it("emits @layer wqf-theme light-dark CSS for the default theme", () => {
    const css = renderSeedThemeCss("#6750A4");
    expect(css).toContain("@layer wqf-theme");
    expect(css).toContain('[data-wqf-theme="default"]');
    expect(css).toContain("--wqf-accent:light-dark(");
    expect(css).toContain("--wqf-tonal-bg:light-dark(");
  });
});
