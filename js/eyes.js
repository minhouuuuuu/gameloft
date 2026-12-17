// Story : une paire d'yeux géants qui suit le curseur (frames fournies + miroir CSS pour la droite),
// clignement aléatoire toutes les 3 à 6 s, clin d'œil au survol d'un CTA. Dessous, texte révélé mot par mot au scroll.
import { scroll, inView } from "motion";
import { qs, qsa, reducedMotion, finePointer } from "./utils.js";

const src = (name) => `assets/dragon/eyes/eye-${name}.png`;
const FRAMES = ["b-center", "b-left", "b-up", "b-down-left", "closed-soft", "closed-happy"];

/* Direction du regard -> frame + miroir. L'œil droit est le miroir du gauche au repos. */
function frameFor(gaze, side) {
  const restMirror = side === "right";
  switch (gaze) {
    case "left": return ["b-left", false];
    case "right": return ["b-left", true];
    case "up": return ["b-up", restMirror];
    case "down-left": return ["b-down-left", false];
    case "down-right": return ["b-down-left", true];
    default: return ["b-center", restMirror];
  }
}

export function initEyes() {
  const root = qs("[data-eyes]");
  if (!root) return;
  FRAMES.forEach((f) => { const i = new Image(); i.src = src(f); }); // préchargement : pas de clignotement d'image

  const eyes = qsa("[data-eye]", root).map((el) => ({ el, img: qs("img", el), side: el.dataset.eye, gaze: "center", closed: null, shown: "" }));
  const target = { x: innerWidth / 2, y: innerHeight / 2 };
  let visible = false;
  let lastPointer = 0;

  const render = (eye) => {
    let name, mirror;
    if (eye.closed) { name = eye.closed; mirror = eye.side === "right"; }
    else [name, mirror] = frameFor(eye.gaze, eye.side);
    const key = `${name}|${mirror}`;
    if (key === eye.shown) return;
    eye.shown = key;
    eye.img.src = src(name);
    eye.el.classList.toggle("is-mirrored", mirror);
    eye.el.classList.toggle("is-closed", !!eye.closed);
  };

  // un seul regard pour la paire, mesuré depuis le milieu des deux yeux : ils regardent toujours dans la même direction
  const gazeFor = () => {
    const a0 = eyes[0].el.getBoundingClientRect();
    const a1 = eyes[eyes.length - 1].el.getBoundingClientRect();
    const dx = target.x - (a0.left + a1.right) / 2;
    const dy = target.y - (a0.top + a0.bottom + a1.top + a1.bottom) / 4;
    if (Math.hypot(dx, dy) < a0.width * 0.55) return "center";
    const a = (Math.atan2(dy, dx) * 180) / Math.PI; // 0 = droite, 90 = bas
    if (a > -35 && a <= 35) return "right";
    if (a > 35 && a <= 145) return dx >= 0 ? "down-right" : "down-left";
    if (a > 145 || a <= -145) return "left";
    return "up";
  };

  const update = () => { const g = gazeFor(); eyes.forEach((e) => { e.gaze = g; render(e); }); };

  addEventListener("pointermove", (e) => {
    target.x = e.clientX; target.y = e.clientY;
    lastPointer = performance.now();
    if (visible) update();
  }, { passive: true });
  addEventListener("pointerdown", (e) => { target.x = e.clientX; target.y = e.clientY; lastPointer = performance.now(); if (visible) update(); }, { passive: true });

  // Sans souris (tactile) : elle regarde autour d'elle, sans se presser
  const WANDER = ["center", "left", "up", "right", "down-left", "center", "down-right"];
  setInterval(() => {
    if (!visible || (finePointer && performance.now() - lastPointer < 2500)) return;
    const g = WANDER[Math.floor(Math.random() * WANDER.length)];
    eyes.forEach((e) => { e.gaze = g; render(e); });
  }, 1600);

  // Clignement : toutes les 3 à 6 s
  const blink = () => {
    setTimeout(() => {
      if (visible) {
        eyes.forEach((e) => { e.closed = "closed-soft"; render(e); });
        setTimeout(() => eyes.forEach((e) => { e.closed = null; render(e); }), 140);
      }
      blink();
    }, 3000 + Math.random() * 3000);
  };
  blink();

  // Clin d'œil quand on survole un CTA
  let winkTimer = 0;
  document.addEventListener("pointerover", (e) => {
    if (!visible || !e.target.closest?.('[data-cursor="cta"]')) return;
    const eye = eyes[0];
    eye.closed = "closed-happy"; render(eye);
    clearTimeout(winkTimer);
    winkTimer = setTimeout(() => { eye.closed = null; render(eye); }, 650);
  });

  inView(root, () => { visible = true; update(); return () => (visible = false); });
}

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
