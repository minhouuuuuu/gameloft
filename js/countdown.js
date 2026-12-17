// Comptes à rebours jusqu'à la fin de campagne : tous les [data-countdown] de la page.
// Structure attendue : [data-unit="days|hours|minutes|seconds"] + [data-countdown-sr] (texte lecteur d'écran).
import * as store from "./store.js";
import { qsa } from "./utils.js";

const pad = (n) => String(n).padStart(2, "0");
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
const listeners = new Set();
let lastPhase = null;
let lastSrMinute = -1;

/** fn(phase, timeLeft) à chaque seconde */
export const onTick = (fn) => (listeners.add(fn), () => listeners.delete(fn));

function render() {
  const t = store.timeLeft();
  const phase = store.phase();
  const srMinute = Math.floor(t.ms / 60000);

  qsa("[data-countdown]").forEach((el) => {
    el.dataset.phase = phase;
    qsa("[data-unit]", el).forEach((u) => {
      const v = u.dataset.unit === "days" ? t.days : t[u.dataset.unit];
      const text = u.dataset.unit === "days" ? String(v) : pad(v);
      if (u.textContent !== text) u.textContent = text;
    });
    // le texte accessible ne change qu'une fois par minute (pas de bavardage)
    const sr = el.querySelector("[data-countdown-sr]");
    if (sr && (srMinute !== lastSrMinute || phase !== lastPhase)) {
      sr.textContent = phase === "ended"
        ? "The pre-order campaign has ended."
        : `${plural(t.days, "day")}, ${plural(t.hours, "hour")} and ${plural(t.minutes, "minute")} left.`;
    }
  });
  lastSrMinute = srMinute;
  if (phase !== lastPhase) {
    document.documentElement.dataset.phase = phase;
    lastPhase = phase;
  }
  listeners.forEach((fn) => fn(phase, t));
}

export function initCountdowns() {
  render();
  // aligné sur les secondes réelles, pour que tous les compteurs basculent ensemble
  const loop = () => setTimeout(() => { render(); loop(); }, 1000 - (store.now() % 1000) + 5);
  loop();
}
