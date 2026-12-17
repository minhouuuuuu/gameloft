// Hero : entrée après le préchargeur, parallaxe souris, marquee lié à la vélocité Lenis, jauge résumée.
import { animate, frame, cancelFrame, inView, stagger } from "motion";
import { CAMPAIGN } from "./config.js";
import * as store from "./store.js";
import { getVelocity, onScroll } from "./smooth.js";
import { qs, qsa, dur, ease, spring, lerp, reducedMotion, finePointer } from "./utils.js";

/* ---------- Entrée ---------- */
export function heroIntro() {
  const intro = qsa("[data-hero-intro]");
  const stage = qs("[data-hero-stage]");
  const dragon = qs("[data-hero-dragon]");
  const hatch = qs("[data-hatch]");
  if (reducedMotion) {
    animate([...intro, stage], { opacity: [0, 1] }, { duration: dur("--dur-base") });
    return;
  }
  animate(stage, { opacity: [0, 1] }, { duration: dur("--dur-base") });
  animate(dragon, { transform: ["translateY(14%) scale(0.86)", "translateY(0%) scale(1)"] }, { ...spring("soft"), delay: 0.1 });
  animate(hatch, { transform: ["translateY(40px)", "translateY(0px)"], opacity: [0, 1] }, { ...spring("pop"), delay: 0.45 });
  animate(intro, { opacity: [0, 1], transform: ["translateY(24px)", "translateY(0px)"] }, {
    duration: dur("--dur-slow"), ease: ease("--ease-out"), delay: stagger(0.08, { startDelay: 0.25 }),
  });
}

/* ---------- Parallaxe souris (dragon + éléments flottants) ---------- */
function initParallax() {
  if (!finePointer || reducedMotion) return;
  const hero = qs(".hero");
  const layers = qsa("[data-hero-stage] [data-depth]").map((el) => ({ el, depth: parseFloat(el.dataset.depth) || 0, x: 0, y: 0 }));
  const target = { x: 0, y: 0 };
  const AMP = 22; // px pour une profondeur de 1
  addEventListener("pointermove", (e) => {
    target.x = (e.clientX / innerWidth) * 2 - 1;
    target.y = (e.clientY / innerHeight) * 2 - 1;
  }, { passive: true });

  const tick = () => {
    layers.forEach((l) => {
      l.x = lerp(l.x, target.x * l.depth * AMP, 0.07);
      l.y = lerp(l.y, target.y * l.depth * AMP * 0.6, 0.07);
      l.el.style.transform = `translate3d(${l.x.toFixed(2)}px, ${l.y.toFixed(2)}px, 0)`;
    });
  };
  // ne tourne que lorsque le hero est visible
  inView(hero, () => {
    frame.update(tick, true);
    return () => cancelFrame(tick);
  });
}

/* ---------- Marquee : la vitesse suit la vélocité du scroll ---------- */
function initMarquee() {
  const root = qs("[data-marquee]");
  const track = qs("[data-marquee-track]", root);
  const group = track.firstElementChild;
  // assez de copies pour couvrir 2 écrans
  const copies = Math.max(2, Math.ceil((innerWidth * 2) / group.offsetWidth) + 1);
  for (let i = 1; i < copies; i++) track.append(group.cloneNode(true));
  if (reducedMotion) return;

  let width = group.offsetWidth;
  addEventListener("resize", () => (width = group.offsetWidth));
  let x = 0;
  let speed = 0;
  let dir = 1;
  let last = performance.now();
  const BASE = 48; // px/s au repos
  onScroll(({ direction }) => { if (direction) dir = direction; });

  const tick = () => {
    const now = performance.now();
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const v = Math.abs(getVelocity());
    speed = lerp(speed, BASE + v * 60, 0.08); // la vélocité Lenis (px/frame) accélère la bande
    x -= speed * dt * dir;
    if (x <= -width) x += width;
    if (x > 0) x -= width;
    track.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0)`;
  };
  inView(root, () => {
    last = performance.now();
    frame.update(tick, true);
    return () => cancelFrame(tick);
  });
}

/* ---------- Jauge résumée ---------- */
function initGauge() {
  qsa("[data-gauge]").forEach((g) => {
    const fill = qs("[data-gauge-fill]", g);
    let current = 0;
    const set = (instant) => {
      const p = store.progress();
      g.setAttribute("aria-valuenow", String(store.getCount()));
      g.setAttribute("aria-valuetext", `${store.getCount()} of ${CAMPAIGN.target} pre-orders`);
      if (instant || reducedMotion) {
        current = p;
        fill.style.transform = `scaleX(${p})`;
        return;
      }
      animate(current, p, { ...spring("soft"), onUpdate: (v) => { current = v; fill.style.transform = `scaleX(${v})`; } });
    };
    set(true);
    fill.style.transform = "scaleX(0)";
    current = 0;
    inView(g, () => { set(); }, { amount: 1 });
    store.subscribe(() => set());
  });
}

export function initHero() {
  initParallax();
  initMarquee();
  initGauge();
}
