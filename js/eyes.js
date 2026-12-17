// Story : les yeux sont fixes (demande de l'équipe : ils ne bougent plus ; l'œil gauche est affiché en miroir dans le HTML).
// Sous les yeux, texte révélé mot par mot au scroll.
import { scroll } from "motion";
import { qs, qsa, reducedMotion } from "./utils.js";

/* Texte révélé mot par mot, piloté par le scroll */
export function initStoryText() {
  const p = qs("[data-word-reveal]");
  if (!p) return;
  const words = p.textContent.trim().split(/\s+/);
  p.replaceChildren(...words.flatMap((w, i) => {
    const s = document.createElement("span");
    s.className = "sw";
    s.textContent = w;
    return i ? [document.createTextNode(" "), s] : [s];
  }));
  const spans = qsa(".sw", p);
  if (reducedMotion) { spans.forEach((s) => s.classList.add("is-on")); return; }
  let lit = -1;
  scroll((progress) => {
    const n = Math.round(progress * spans.length);
    if (n === lit) return;
    spans.forEach((s, i) => s.classList.toggle("is-on", i < n));
    lit = n;
  }, { target: p, offset: ["start 0.85", "end 0.6"] });
}
