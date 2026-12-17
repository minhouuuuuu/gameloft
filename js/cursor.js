// Curseur custom (pointeur fin uniquement) + boutons magnétiques.
// États via data-cursor : link, cta (devient un cœur), hold, drag, play.
import { animate, frame } from "motion";
import { finePointer, reducedMotion, qsa, lerp, spring, dur, ease } from "./utils.js";

const LABELS = { hold: "Hold", drag: "Drag", play: "Play" };

export function initCursor() {
  if (!finePointer || reducedMotion) return;
  const html = document.documentElement;
  const el = document.createElement("div");
  el.className = "cursor is-hidden";
  el.setAttribute("aria-hidden", "true");
  el.innerHTML = `
    <span class="cursor__ring"><span class="cursor__ring-inner"></span></span>
    <span class="cursor__dot"></span>
    <span class="cursor__heart"><svg><use href="#heart"/></svg></span>
    <span class="cursor__label"><span></span></span>`;
  document.body.append(el);
  html.classList.add("has-cursor");

  const [ring, dot, heart, label] = [".cursor__ring", ".cursor__dot", ".cursor__heart", ".cursor__label"].map((s) => el.querySelector(s));
  const labelText = label.firstElementChild;
  const pos = { x: -100, y: -100 };
  const trail = { x: -100, y: -100 };
  let state = "";

  addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    pos.x = e.clientX;
    pos.y = e.clientY;
    el.classList.remove("is-hidden");
  }, { passive: true });
  document.addEventListener("pointerleave", () => el.classList.add("is-hidden"));
  addEventListener("pointerdown", () => el.classList.add("is-pressed"));
  addEventListener("pointerup", () => el.classList.remove("is-pressed"));

  // État selon l'élément survolé
  document.addEventListener("pointerover", (e) => {
    const target = e.target.closest?.("[data-cursor], a, button, [role='button'], summary, label");
    let next = target ? target.dataset.cursor || "link" : "";
    if (target?.matches("[disabled], [aria-disabled='true']")) next = "";
    if (next !== state) {
      state = next;
      el.dataset.state = state;
      if (LABELS[state]) labelText.textContent = LABELS[state];
    }
    html.classList.toggle("cursor-on-night", !!e.target.closest?.(".theme-night"));
  });

  // Une seule boucle : celle de Motion
  frame.update(() => {
    trail.x = lerp(trail.x, pos.x, 0.2);
    trail.y = lerp(trail.y, pos.y, 0.2);
    dot.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`;
    ring.style.transform = `translate3d(${trail.x}px, ${trail.y}px, 0)`;
    heart.style.transform = `translate3d(${trail.x}px, ${trail.y}px, 0)`;
    label.style.transform = `translate3d(${trail.x}px, ${trail.y}px, 0)`;
  }, true);

  initMagnetic();
}

/** Les CTA [data-magnetic] glissent vers le curseur, l'étiquette un peu plus (effet de profondeur) */
function initMagnetic() {
  qsa("[data-magnetic]").forEach((btn) => {
    const labelEl = btn.querySelector(".btn__label");
    const follow = { duration: dur("--dur-base") * 0.8, ease: ease("--ease-out") };
    btn.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      const r = btn.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      animate(btn, { x: dx * 0.22, y: dy * 0.32 }, follow);
      if (labelEl) animate(labelEl, { x: dx * 0.1, y: dy * 0.14 }, follow);
    });
    btn.addEventListener("pointerleave", () => {
      animate(btn, { x: 0, y: 0 }, spring("pop"));
      if (labelEl) animate(labelEl, { x: 0, y: 0 }, spring("pop"));
    });
  });
}
