export const FAST_SPRING_STIFFNESS = 800;
export const FAST_SPRING_DAMPING = 0.6;

/** Stops active compositor animations on `element`. */
export function cancelAnimations(el: HTMLElement): void {
  for (const a of el.getAnimations?.() ?? []) a.cancel();
}

function hasMedia(query: string): boolean {
  return typeof matchMedia === "function" && matchMedia(query).matches;
}

/**
 * Animates vertical `translateY` from `fromY` to `toY` on the compositor via WAAPI,
 * inheriting `velocityPxPerSec` and solving the M3 damped harmonic spring.
 */
export function springTranslateY(
  element: HTMLElement,
  fromY: number,
  toY: number,
  velocityPxPerSec = 0,
  stiffness = 380,
  damping = 0.8,
  onFinish?: () => void,
): void {
  cancelAnimations(element);
  if (typeof element.animate !== "function" || hasMedia("(prefers-reduced-motion: reduce)")) {
    onFinish?.();
    return;
  }

  const w0 = Math.sqrt(stiffness);
  const zeta = Math.min(damping, 0.995);
  const wd = w0 * Math.sqrt(1 - zeta * zeta);
  const x0 = fromY - toY;
  const b = (velocityPxPerSec + zeta * w0 * x0) / wd;
  const settleSec = Math.min(0.65, Math.max(0.24, 4.8 / (damping * w0)));
  const keyframes: Keyframe[] = [];
  for (let i = 0; i <= 24; i += 1) {
    const t = (i / 24) * settleSec;
    const y =
      i === 24
        ? toY
        : toY + Math.exp(-zeta * w0 * t) * (x0 * Math.cos(wd * t) + b * Math.sin(wd * t));
    keyframes.push({ transform: `translateY(${Math.round(y * 10) / 10}px)` });
  }

  const anim = element.animate(keyframes, {
    duration: Math.round(settleSec * 1000),
    easing: "linear",
  });
  if (onFinish) anim.onfinish = onFinish;
}
