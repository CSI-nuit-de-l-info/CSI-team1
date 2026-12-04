// Shared motion primitives for the temporal instruments.
// No permanent loops: every animation here is bounded and cancellable.

export const MOTION = Object.freeze({ feedback: 140, ui: 280, reveal: 520, jump: 1100 });

export function prefersReducedMotion() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

const clamp01 = t => (t <= 0 ? 0 : t >= 1 ? 1 : t);

export function easeOutCubic(t) {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

export function easeInOutCubic(t) {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

const noop = () => {};

// Animates a number from `from` to `to`. Always finishes with onUpdate(to)
// exactly, then onDone(). Returns cancel(); a cancelled animation never calls
// onUpdate or onDone again.
export function animateNumber({ from, to, duration = MOTION.ui, ease = easeOutCubic, onUpdate = noop, onDone = noop } = {}) {
  const raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : null;
  if (!raf || duration <= 0 || from === to || !Number.isFinite(from) || prefersReducedMotion()) {
    onUpdate(to);
    onDone();
    return noop;
  }
  let frame = 0;
  let cancelled = false;
  let start = null;
  const tick = now => {
    if (cancelled) return;
    if (start === null) start = now;
    const progress = (now - start) / duration;
    if (progress >= 1) {
      onUpdate(to);
      onDone();
      return;
    }
    onUpdate(from + (to - from) * ease(progress));
    frame = raf(tick);
  };
  frame = raf(tick);
  return () => {
    cancelled = true;
    if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(frame);
  };
}

const ADJACENT_MS = 420;
const MAJOR_MIN_MS = 900;
const MAJOR_MAX_MS = MOTION.jump;
const MAJOR_FULL_SPAN = 40; // years at which a major jump reaches its cap

// Describes a jump between two timeline years. indexDistance is the number of
// stops crossed (|newIndex - oldIndex|).
export function jumpProfile(fromYear, toYear, indexDistance = 1) {
  const valid = Number.isFinite(fromYear) && Number.isFinite(toYear);
  const delta = valid ? toYear - fromYear : 0;
  const span = Math.abs(delta);
  const steps = Math.abs(Number(indexDistance) || 0);
  const direction = delta > 0 ? 'forward' : delta < 0 ? 'backward' : 'none';
  const major = span >= 10 || steps > 1;
  let duration = 0;
  if (direction !== 'none' || steps > 0) {
    duration = major
      ? Math.round(MAJOR_MIN_MS + (MAJOR_MAX_MS - MAJOR_MIN_MS) * Math.min(1, span / MAJOR_FULL_SPAN))
      : ADJACENT_MS;
  }
  return { direction, span, major, duration };
}
