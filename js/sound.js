// Sons optionnels, générés en WebAudio (aucun fichier). Coupés par défaut.
const KEY = "hearts-dragon:sound";
let enabled = false;
let ctx = null;
const listeners = new Set();

try { enabled = localStorage.getItem(KEY) === "on"; } catch { /* rien */ }

export const isSoundOn = () => enabled;

export function setSound(on) {
  enabled = !!on;
  try { localStorage.setItem(KEY, enabled ? "on" : "off"); } catch { /* rien */ }
  if (enabled) ensureCtx();
  listeners.forEach((fn) => fn(enabled));
  if (enabled) play("pop");
}

export const onSoundChange = (fn) => (listeners.add(fn), () => listeners.delete(fn));

function ensureCtx() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function tone({ freq = 600, to = freq, type = "sine", dur = 0.15, gain = 0.08, delay = 0 }) {
  const c = ensureCtx();
  const t = c.currentTime + delay;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(40, to), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

const SOUNDS = {
  pop: () => tone({ freq: 520, to: 880, dur: 0.12 }),
  tick: () => tone({ freq: 1400, to: 1200, dur: 0.04, gain: 0.03, type: "triangle" }),
  drop: () => tone({ freq: 900, to: 300, dur: 0.22, gain: 0.06 }),
  crack: () => { tone({ freq: 180, to: 90, dur: 0.08, type: "square", gain: 0.03 }); tone({ freq: 240, to: 120, dur: 0.06, type: "square", gain: 0.02, delay: 0.05 }); },
  chime: () => [659, 784, 988, 1319].forEach((f, i) => tone({ freq: f, dur: 0.5, gain: 0.05, delay: i * 0.07 })),
};

export function play(name) {
  if (!enabled || !SOUNDS[name]) return;
  try { SOUNDS[name](); } catch { /* audio indisponible */ }
}
