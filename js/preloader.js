// Préchargeur : l'œuf oscille, l'anneau suit le chargement réel des images (et des polices).
// À 100 % l'œuf se fend et les deux moitiés de l'écran s'ouvrent sur le hero. ≤ 1,5 s, une fois par session.
import { animate, frame, cancelFrame } from "motion";
import { qs, qsa, dur, ease, lerp } from "./utils.js";
import { play } from "./sound.js";
import { stopScroll, startScroll } from "./smooth.js";

const KEY = "hearts-dragon:preloaded";
// Budget du brief : hero révélé en ≤ 1,5 s. Chargement plafonné à 1 s, puis ~0,35 s de fente.
const LOAD_CAP_MS = 1000;
const MIN_MS = 550; // assez long pour qu'on lise le geste

let resolveDone;
/** Résolu quand le hero est révélé (immédiatement si le préchargeur est sauté) */
export const preloaderDone = new Promise((r) => (resolveDone = r)).then(() => performance.mark("hero-revealed"));

export function initPreloader() {
  const root = qs("[data-preloader]");
  const html = document.documentElement;
  if (!root || html.classList.contains("skip-preload") || getComputedStyle(root).display === "none") {
    root?.remove();
    resolveDone();
    return;
  }
  root.classList.add("is-running");
  html.classList.add("is-preloading");
  stopScroll();
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  scrollTo(0, 0);

  const ring = qs("[data-preloader-ring]", root);
  const pct = qs("[data-preloader-pct]", root);

  // Ce qu'on attend vraiment : images non différées + polices
  const imgs = qsa("img").filter((img) => img.loading !== "lazy" && !root.contains(img));
  const total = imgs.length + 1;
  let loaded = 0;
  const bump = () => loaded++;
  imgs.forEach((img) => {
    if (img.complete) bump();
    else {
      img.addEventListener("load", bump, { once: true });
      img.addEventListener("error", bump, { once: true });
    }
  });
  document.fonts.ready.then(bump);

  const t0 = performance.now();
  let shown = 0;
  let finishing = false;

  const tick = ({ timestamp }) => {
    const elapsed = performance.now() - t0;
    let target = loaded / total;
    if (elapsed > LOAD_CAP_MS) target = 1; // on ne dépasse jamais le plafond
    if (elapsed < MIN_MS) target = Math.min(target, elapsed / MIN_MS); // pas de saut 0 → 100
    shown = lerp(shown, target, 0.18);
    if (target === 1 && shown > 0.985) shown = 1;
    ring.style.strokeDashoffset = String(1 - shown);
    pct.textContent = String(Math.round(shown * 100));
    if (shown === 1 && !finishing) {
      finishing = true;
      cancelFrame(tick);
      crack(root).then(() => {
        try { sessionStorage.setItem(KEY, "1"); } catch { /* rien */ }
        root.remove();
        html.classList.remove("is-preloading");
      });
    }
  };
  frame.update(tick, true);
}

async function crack(root) {
  const top = qs("[data-preloader-top]", root);
  const bottom = qs("[data-preloader-bottom]", root);
  const egg = qs("[data-preloader-egg]", root);
  const halfTop = qs('[data-preloader-half="top"]', root);
  const halfBottom = qs('[data-preloader-half="bottom"]', root);
  const center = qs(".preloader__center", root);
  const out = ease("--ease-fill");

  play("crack");
  egg.style.animation = "none";
  // petite secousse, puis fente
  await animate(egg, { transform: ["rotate(0deg)", "rotate(-9deg)", "rotate(7deg)", "rotate(0deg) scale(1.05)"] }, { duration: dur("--dur-crack") });
  animate(qsa(".preloader__ring, .preloader__pct", root), { opacity: 0 }, { duration: dur("--dur-quick") });
  animate(halfTop, { transform: "translate(8%, -120%) rotate(18deg)", opacity: 0 }, { duration: dur("--dur-open") * 0.8, ease: ease("--ease-out") });
  animate(halfBottom, { transform: "translateY(60%)", opacity: 0 }, { duration: dur("--dur-open") * 0.66, ease: ease("--ease-out") });

  // l'écran s'ouvre selon la ligne de fente ; le hero démarre pendant l'ouverture
  setTimeout(() => { startScroll(); resolveDone(); }, 120);
  await Promise.all([
    animate(top, { transform: "translateY(-102%)" }, { duration: dur("--dur-open"), ease: out, delay: 0.06 }),
    animate(bottom, { transform: "translateY(102%)" }, { duration: dur("--dur-open"), ease: out, delay: 0.06 }),
    animate(center, { opacity: 0 }, { duration: dur("--dur-quick") * 1.6, delay: 0.25 }),
  ]);
}
