// Petite API de compteur de précommandes.
// Aujourd'hui : localStorage + simulation. Demain : remplacer read/write/addPreorder par des appels backend,
// sans toucher aux composants (ils n'utilisent que getCount / addPreorder / subscribe / phase).
import { CAMPAIGN } from "./config.js";

const KEY = CAMPAIGN.storageKey;
const params = new URLSearchParams(location.search);
const listeners = new Set();

// Paramètres de test : ?reset, ?count=749, ?now=2027-02-14T23:59:00-08:00
const timeOffset = params.has("now") ? Date.parse(params.get("now")) - Date.now() || 0 : 0;
export const now = () => Date.now() + timeOffset;

function read() {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
function write(s) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* mode privé : on garde l'état en mémoire */
  }
}

let state = read();
if (!state || typeof state.count !== "number" || params.has("reset")) {
  state = { count: CAMPAIGN.demo.enabled ? CAMPAIGN.demo.seedCount : 0, mine: 0 };
}
if (params.has("count")) state.count = Math.max(0, parseInt(params.get("count"), 10) || 0);
write(state);

const emit = (evt) => listeners.forEach((fn) => fn(state.count, evt));

export const getCount = () => state.count;
export const getMine = () => state.mine;
export const progress = () => Math.min(1, state.count / CAMPAIGN.target);
export const isReached = () => state.count >= CAMPAIGN.target;

/** Ajoute une précommande. Async pour pouvoir brancher un vrai backend plus tard. */
export async function addPreorder(qty = 1, { source = "user" } = {}) {
  const n = Math.max(1, qty | 0);
  state = { count: state.count + n, mine: source === "user" ? state.mine + n : state.mine };
  write(state);
  emit({ qty: n, source });
  return state.count;
}

/** fn(count, evt) est appelé à chaque changement. Retourne une fonction de désabonnement. */
export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// Synchro entre onglets
addEventListener("storage", (e) => {
  if (e.key !== KEY) return;
  const s = read();
  if (!s) return;
  const diff = s.count - state.count;
  state = s;
  if (diff) emit({ qty: diff, source: "sync" });
});

/** 'upcoming' | 'live' | 'ended'. En démo, avant l'ouverture, on considère la campagne en cours. */
export function phase(t = now()) {
  const start = Date.parse(CAMPAIGN.startISO);
  const end = Date.parse(CAMPAIGN.endISO);
  if (t >= end) return "ended";
  if (t < start && !CAMPAIGN.demo.enabled) return "upcoming";
  return "live";
}

/** Temps restant jusqu'à la fin, découpé. */
export function timeLeft(t = now()) {
  const ms = Math.max(0, Date.parse(CAMPAIGN.endISO) - t);
  const s = Math.floor(ms / 1000);
  return { ms, days: Math.floor(s / 86400), hours: Math.floor((s % 86400) / 3600), minutes: Math.floor((s % 3600) / 60), seconds: s % 60 };
}

// Simulation : une précommande "fantôme" toutes les 9 à 22 s (badge "Demo data" affiché)
let demoTimer = 0;
export function startDemo() {
  if (!CAMPAIGN.demo.enabled || demoTimer) return;
  const [a, b] = CAMPAIGN.demo.tickEverySec;
  const next = () => {
    demoTimer = setTimeout(() => {
      if (phase() === "live" && !document.hidden) addPreorder(1, { source: "demo" });
      next();
    }, (a + Math.random() * (b - a)) * 1000);
  };
  next();
}
