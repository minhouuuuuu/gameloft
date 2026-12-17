// Préchargeur : l'œuf oscille, l'anneau suit le chargement réel des images (et des polices).
// À 100 % l'œuf se fend et les deux moitiés de l'écran s'ouvrent sur le hero. ~3 s, une fois par session.
import { animate, frame, cancelFrame } from "motion";
import { qs, qsa, dur, ease, lerp } from "./utils.js";
import { play } from "./sound.js";
import { stopScroll, startScroll } from "./smooth.js";

const KEY = "hearts-dragon:preloaded";
// Rythme voulu par l'équipe : on prend le temps de voir l'œuf. L'anneau se remplit en ~2,2 s minimum,
// le chargement est plafonné à 3 s, puis la fente et l'ouverture durent ~1,2 s.
const LOAD_CAP_MS = 3000;
const MIN_MS = 2200;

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
    shown = lerp(shown, target, 0.1);
    if (target === 1 && shown > 0.985) shown = 1;
    ring.style.strokeDashoffset = String(1 - shown);
    if (pct) pct.textContent = String(Math.round(shown * 100));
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
  await animate(egg, {
    transform: ["rotate(0deg)", "rotate(-9deg)", "rotate(7deg)", "rotate(-6deg)", "rotate(5deg)", "rotate(-3deg)", "rotate(0deg) scale(1.06)"],
  }, { duration: dur("--dur-crack") * 3 });
  animate(qsa(".preloader__ring", root), { opacity: 0 }, { duration: dur("--dur-quick") });
  animate(halfTop, { transform: "translate(8%, -120%) rotate(18deg)", opacity: 0 }, { duration: dur("--dur-open") * 1.2, ease: ease("--ease-out") });
  animate(halfBottom, { transform: "translateY(60%)", opacity: 0 }, { duration: dur("--dur-open") * 1.0, ease: ease("--ease-out") });

  // l'écran s'ouvre selon la ligne de fente ; le hero démarre pendant l'ouverture
  setTimeout(() => { startScroll(); resolveDone(); }, 380);
  await Promise.all([
    animate(top, { transform: "translateY(-102%)" }, { duration: dur("--dur-open") * 1.5, ease: out, delay: 0.3 }),
    animate(bottom, { transform: "translateY(102%)" }, { duration: dur("--dur-open") * 1.5, ease: out, delay: 0.3 }),
    animate(center, { opacity: 0 }, { duration: dur("--dur-quick") * 2, delay: 0.5 }),
  ]);
}
