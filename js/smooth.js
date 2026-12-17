// Smooth scroll Lenis, synchronisé sur la boucle de Motion (une seule boucle d'animation).
import Lenis from "lenis";
import { frame, cancelFrame } from "motion";
import { reducedMotion, dur } from "./utils.js";

export let lenis = null;
const scrollListeners = new Set();
let lastY = scrollY;

function emit(y, velocity) {
  const direction = y > lastY ? 1 : y < lastY ? -1 : 0;
  lastY = y;
  scrollListeners.forEach((fn) => fn({ y, velocity, direction }));
}

export function initSmooth() {
  if (reducedMotion) {
    // Pas de Lenis : scroll natif, on relaie quand même les événements.
    addEventListener("scroll", () => emit(scrollY, 0), { passive: true });
    return null;
  }
  lenis = new Lenis({ autoRaf: false, lerp: 0.1, anchors: false });
  const raf = ({ timestamp }) => lenis.raf(timestamp);
  frame.update(raf, true);
  lenis.on("scroll", (l) => emit(l.scroll, l.velocity));
  addEventListener("pagehide", () => cancelFrame(raf), { once: true });
  return lenis;
}

/** fn({ y, velocity, direction }) à chaque scroll */
export function onScroll(fn) {
  scrollListeners.add(fn);
  return () => scrollListeners.delete(fn);
}

export const getVelocity = () => (lenis ? lenis.velocity : 0);

/** Scroll vers une cible en tenant compte du header */
export function scrollToTarget(target, { offset = 0, immediate = false } = {}) {
  if (lenis) lenis.scrollTo(target, { offset, immediate, duration: dur("--dur-scroll") });
  else {
    const el = typeof target === "string" ? document.querySelector(target) : target;
    if (el instanceof Element) el.scrollIntoView({ behavior: "auto", block: "start" });
    else window.scrollTo(0, typeof target === "number" ? target : 0);
  }
}

export const stopScroll = () => lenis?.stop();
export const startScroll = () => lenis?.start();
