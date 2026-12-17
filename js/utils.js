// Utilitaires partagés : lecture des tokens CSS, préférences, formatage.
const root = document.documentElement;

export const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
export const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;

/** Valeur brute d'une variable CSS de :root */
export const token = (name) => getComputedStyle(root).getPropertyValue(name).trim();

/** Durée CSS ("420ms" / ".4s") -> secondes, pour Motion */
export function dur(name) {
  const v = token(name);
  return v.endsWith("ms") ? parseFloat(v) / 1000 : parseFloat(v);
}

/** Easing CSS "cubic-bezier(a,b,c,d)" -> [a,b,c,d], pour Motion */
export function ease(name) {
  const m = token(name).match(/cubic-bezier\(([^)]+)\)/);
  return m ? m[1].split(",").map(Number) : "easeOut";
}

/** Ressort défini dans les tokens (--spring-<name>-stiffness / -damping) */
export function spring(name = "base") {
  return {
    type: "spring",
    stiffness: parseFloat(token(`--spring-${name}-stiffness`)) || 300,
    damping: parseFloat(token(`--spring-${name}-damping`)) || 24,
  };
}

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;

export const formatPrice = (usd) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(usd);

export const qs = (sel, el = document) => el.querySelector(sel);
export const qsa = (sel, el = document) => [...el.querySelectorAll(sel)];
