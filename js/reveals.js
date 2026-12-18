// Révélations au scroll, déclarées dans le HTML :
//   data-rv="<type>"            l'élément entier (up, fade, left, right, zoom, tilt, pop, swing)
//   data-rv="<type texte>"      texte découpé (flip, bounce, rise, slide, words, roll)
//   data-rv-stagger="<type>"    les enfants (ou data-rv-items="<sélecteur>") arrivent l'un après l'autre
//   data-rv-delay="0.2"         délai en secondes
//   data-rv-after="preloader"   attend la fin du préchargeur (hero)
// Une seule fois par élément, transform + opacity uniquement, rien sous prefers-reduced-motion.
import { animate, inView } from "motion";
import { qsa, reducedMotion, spring } from "./utils.js";
import { preloaderDone } from "./preloader.js";

const EXPO = [0.16, 1, 0.3, 1];
const SOFT = [0.22, 1, 0.36, 1];

/* ---------- Éléments entiers ---------- */
const BLOCK = {
  up:    { from: { opacity: 0, transform: "translateY(56px)" }, to: { opacity: 1, transform: "translateY(0px)" }, opts: { duration: 1.1, ease: EXPO } },
  fade:  { from: { opacity: 0 }, to: { opacity: 1 }, opts: { duration: 1.4, ease: SOFT } },
  left:  { from: { opacity: 0, transform: "translateX(-64px)" }, to: { opacity: 1, transform: "translateX(0px)" }, opts: { duration: 1.1, ease: EXPO } },
  right: { from: { opacity: 0, transform: "translateX(64px)" }, to: { opacity: 1, transform: "translateX(0px)" }, opts: { duration: 1.1, ease: EXPO } },
  zoom:  { from: { opacity: 0, transform: "scale(0.82)" }, to: { opacity: 1, transform: "scale(1)" }, opts: { duration: 1.4, ease: EXPO } },
  // arrive de travers puis se pose, comme un objet qu'on dépose
  tilt:  { from: { opacity: 0, transform: "translateY(90px) rotate(-9deg)" }, to: { opacity: 1, transform: "translateY(0px) rotate(0deg)" }, opts: { duration: 1.4, ease: EXPO } },
  // petit rebond (stickers, pastilles)
  pop:   { from: { opacity: 0, transform: "scale(0.3) rotate(-14deg)" }, to: { opacity: 1, transform: "scale(1) rotate(0deg)" }, opts: () => ({ ...spring("pop") }) },
  // pivote sur son bord gauche, comme une page qu'on tourne
  // le bandeau du hero entre en glissant et se remet à son angle (-1.6deg)
  ribbon: { from: { opacity: 0, transform: "translateX(-18%) rotate(-5deg)" }, to: { opacity: 1, transform: "translateX(0%) rotate(-1.6deg)" }, opts: { duration: 1.5, ease: EXPO } },
  // badge tamponné : arrive gros et de travers, se plaque à 7deg
  stamp: { from: { opacity: 0, transform: "scale(2.6) rotate(-24deg)" }, to: { opacity: 1, transform: "scale(1) rotate(7deg)" }, opts: () => ({ ...spring("pop") }) },
  swing: { from: { opacity: 0, transform: "perspective(900px) rotateY(32deg) translateX(40px)" }, to: { opacity: 1, transform: "perspective(900px) rotateY(0deg) translateX(0px)" }, opts: { duration: 1.2, ease: EXPO }, origin: "0% 50%" },
};

/* ---------- Texte découpé ---------- */
const TEXT = {
  // mots qui basculent en 3D depuis leur base
  flip:   { unit: "words", origin: "50% 100%", from: () => ({ opacity: 0, transform: "perspective(700px) rotateX(-88deg) translateY(25%)" }), to: { opacity: 1, transform: "perspective(700px) rotateX(0deg) translateY(0%)" }, opts: (i) => ({ duration: 1.2, ease: EXPO, delay: i * 0.09 }) },
  // lettres qui tombent d'en haut, chacune un peu de travers, et rebondissent
  bounce: { unit: "chars", from: (i) => ({ opacity: 0, transform: `translateY(-90%) rotate(${(i % 2 ? 1 : -1) * (6 + (i % 3) * 5)}deg)` }), to: { opacity: 1, transform: "translateY(0%) rotate(0deg)" }, opts: (i) => ({ ...spring("pop"), delay: i * 0.04 }) },
  // lettres qui montent derrière un masque
  rise:   { unit: "chars", mask: true, from: () => ({ transform: "translateY(110%)" }), to: { transform: "translateY(0%)" }, opts: (i) => ({ duration: 1, ease: EXPO, delay: i * 0.028 }) },
  // mots qui glissent de la droite en se redressant
  slide:  { unit: "words", from: () => ({ opacity: 0, transform: "translateX(1.4em) skewX(-14deg)" }), to: { opacity: 1, transform: "translateX(0em) skewX(0deg)" }, opts: (i) => ({ duration: 1.1, ease: EXPO, delay: i * 0.08 }) },
  // lettres éparpillées qui se rassemblent (chaque lettre a sa propre trajectoire)
  scatter: { unit: "chars", from: (i) => ({ opacity: 0, transform: `translate(${(((i * 37) % 11) - 5) * 0.35}em, ${(((i * 53) % 9) - 4) * 0.45}em) rotate(${(((i * 29) % 13) - 6) * 9}deg) scale(0.4)` }), to: { opacity: 1, transform: "translate(0em, 0em) rotate(0deg) scale(1)" }, opts: (i) => ({ ...spring("soft"), delay: i * 0.025 }) },
  // paragraphes : vague de mots
  words:  { unit: "words", from: () => ({ opacity: 0, transform: "translateY(0.7em)" }), to: { opacity: 1, transform: "translateY(0em)" }, opts: (i) => ({ duration: 0.9, ease: SOFT, delay: i * 0.02 }) },
  // gros chiffres : montent un par un avec un léger zoom et un rebond
  roll:   { unit: "chars", mask: true, from: () => ({ transform: "translateY(135%) scale(0.8)" }), to: { transform: "translateY(0%) scale(1)" }, opts: (i) => ({ ...spring("soft"), delay: i * 0.06 }) },
};

const resolve = (v, i) => (typeof v === "function" ? v(i) : v);

/* Découpe en mots (et en lettres), en gardant les éléments internes (data-bind, etc.) */
function split(el, unit, mask) {
  const units = [];
  const walk = (node) => {
    [...node.childNodes].forEach((child) => {
      if (child.nodeType === Node.TEXT_NODE) {
        const frag = document.createDocumentFragment();
        child.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) return frag.append(document.createTextNode(" "));
          const w = document.createElement("span");
          w.className = mask ? "rv-w rv-w--mask" : "rv-w";
          (unit === "chars" ? [...part] : [part]).forEach((t) => {
            const u = document.createElement("span");
            u.className = "rv-u";
            u.textContent = t;
            w.append(u);
            units.push(u);
          });
          frag.append(w);
        });
        child.replaceWith(frag);
      } else if (child.nodeType === Node.ELEMENT_NODE && !child.classList.contains("visually-hidden")) {
        walk(child);
      }
    });
  };
  // les lecteurs d'écran lisent une copie intacte, pas les lettres une à une
  if (unit === "chars" && !el.closest('[aria-hidden="true"]')) {
    const copy = document.createElement("span");
    copy.className = "visually-hidden";
    copy.textContent = el.textContent.replace(/\s+/g, " ").trim();
    const shown = document.createElement("span");
    shown.setAttribute("aria-hidden", "true");
    shown.append(...el.childNodes);
    el.append(shown, copy);
    walk(shown);
  } else {
    walk(el);
  }
  return units;
}

const set = (el, style) => Object.assign(el.style, style);
const watch = (el, play) => {
  const start = () => inView(el, () => { play(); }, { amount: 0.2, margin: "0px 0px -6% 0px" });
  if (el.dataset.rvAfter === "preloader") preloaderDone.then(start); else start();
};

export function initRevealsPlus() {
  const all = qsa("[data-rv], [data-rv-stagger]");
  if (reducedMotion) { all.forEach((el) => el.classList.add("rv-ready")); return; }

  all.forEach((el) => {
    const delay = parseFloat(el.dataset.rvDelay) || 0;

    // éléments enfants en cascade
    if (el.dataset.rvStagger) {
      const type = BLOCK[el.dataset.rvStagger] || BLOCK.up;
      const items = el.dataset.rvItems ? qsa(el.dataset.rvItems, el) : [...el.children];
      items.forEach((it) => { if (type.origin) it.style.transformOrigin = type.origin; set(it, type.from); });
      el.classList.add("rv-ready");
      watch(el, () => items.forEach((it, i) => animate(it, type.to, { ...resolve(type.opts), delay: delay + i * 0.09 })));
      return;
    }

    const name = el.dataset.rv;
    // texte découpé
    if (TEXT[name]) {
      const t = TEXT[name];
      const units = split(el, t.unit, t.mask);
      units.forEach((u, i) => { if (t.origin) u.style.transformOrigin = t.origin; set(u, t.from(i)); });
      el.classList.add("rv-ready");
      watch(el, () => units.forEach((u, i) => {
        const o = t.opts(i);
        animate(u, t.to, { ...o, delay: delay + (o.delay || 0) });
      }));
      return;
    }

    // élément entier
    const b = BLOCK[name] || BLOCK.up;
    if (b.origin) el.style.transformOrigin = b.origin;
    set(el, b.from);
    el.classList.add("rv-ready");
    watch(el, () => animate(el, b.to, { ...resolve(b.opts), delay }));
  });
}
