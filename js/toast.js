// Toasts accessibles (role="status"), réutilisés par Hold to hatch et la précommande.
import { animate } from "motion";
import { dur, ease, reducedMotion } from "./utils.js";

let region = null;

function ensureRegion() {
  if (region) return region;
  region = document.createElement("div");
  region.className = "toasts";
  region.setAttribute("role", "status");
  region.setAttribute("aria-live", "polite");
  region.setAttribute("aria-atomic", "false");
  document.body.append(region);
  return region;
}

/**
 * toast({ title, text, action: { label, onClick, attrs }, duration })
 * Pause à survol / focus, fermeture au bouton ou Esc quand il a le focus.
 */
export function toast({ title = "", text = "", action = null, duration = 6500 } = {}) {
  const host = ensureRegion();
  const el = document.createElement("div");
  el.className = "toast";
  el.innerHTML = `
    <svg class="toast__icon" aria-hidden="true" focusable="false"><use href="#heart"/></svg>
    <p class="toast__text">${title ? `<strong></strong>` : ""}<span></span></p>
    <div class="toast__actions"></div>`;
  if (title) el.querySelector("strong").textContent = title;
  el.querySelector(".toast__text span").textContent = text;

  const actions = el.querySelector(".toast__actions");
  if (action) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "btn btn--primary";
    b.innerHTML = `<span class="btn__label"></span>`;
    b.firstChild.textContent = action.label;
    Object.entries(action.attrs || {}).forEach(([k, v]) => b.setAttribute(k, v));
    b.addEventListener("click", () => { action.onClick?.(); close(); });
    actions.append(b);
  }
  const x = document.createElement("button");
  x.type = "button";
  x.className = "icon-btn";
  x.setAttribute("aria-label", "Dismiss");
  x.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;
  x.addEventListener("click", () => close());
  actions.append(x);

  host.append(el);
  if (!reducedMotion) {
    animate(el, { opacity: [0, 1], transform: ["translateY(24px) scale(0.96)", "translateY(0) scale(1)"] }, { duration: dur("--dur-base"), ease: ease("--ease-hatch") });
  }

  let timer = 0;
  let closed = false;
  const arm = () => { clearTimeout(timer); timer = setTimeout(close, duration); };
  const pause = () => clearTimeout(timer);
  el.addEventListener("pointerenter", pause);
  el.addEventListener("pointerleave", arm);
  el.addEventListener("focusin", pause);
  el.addEventListener("focusout", arm);
  el.addEventListener("keydown", (e) => e.key === "Escape" && close());
  arm();

  async function close() {
    if (closed) return;
    closed = true;
    clearTimeout(timer);
    if (!reducedMotion) {
      await animate(el, { opacity: 0, transform: "translateY(12px) scale(0.98)" }, { duration: dur("--dur-quick"), ease: ease("--ease-in") });
    }
    el.remove();
  }
  return { el, close };
}
