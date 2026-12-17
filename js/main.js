// Point d'entrée : branche les données de campagne et initialise chaque module.
import { animate, inView } from "motion";
import { CAMPAIGN } from "./config.js";
import * as store from "./store.js";
import { initSmooth } from "./smooth.js";
import { initHeader, goTo } from "./header.js";
import { isSoundOn, setSound, onSoundChange } from "./sound.js";
import { initPreloader, preloaderDone } from "./preloader.js";
import { initHero, heroIntro } from "./hero.js";
import { initHatch } from "./hatch.js";
import { initCursor } from "./cursor.js";
import { initCountdowns } from "./countdown.js";
import { initStoryText } from "./eyes.js";
import { initRevealsPlus } from "./reveals.js";
import { initBox } from "./box.js";
import { initStickers } from "./stickers.js";
import { initGoal } from "./egg-meter.js";
import { initPreorder } from "./preorder.js";
import { initPlay } from "./play.js";
import { initDreamy } from "./dreamy.js";
import { qs, qsa, reducedMotion, formatPrice, dur, ease } from "./utils.js";

/* ---------- 1. Données de campagne -> DOM (data-bind) ---------- */
function bindCampaign() {
  const endDate = new Intl.DateTimeFormat("en-US", {
    month: "short", day: "numeric", year: "numeric", timeZone: CAMPAIGN.endTimeZone,
  }).format(new Date(CAMPAIGN.endISO));

  const endDateLong = new Intl.DateTimeFormat("en-US", {
    month: "long", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: CAMPAIGN.endTimeZone, timeZoneName: "short",
  }).format(new Date(CAMPAIGN.endISO));
  // « the United States, the European Union, the United Kingdom and Brazil »
  const withArticle = (m) => (/^(United|European)/.test(m) ? `the ${m}` : m);
  const marketsInline = new Intl.ListFormat("en-US", { type: "conjunction", style: "long" })
    .format(CAMPAIGN.markets.map(withArticle)).replace(/, and /, " and ");

  const values = {
    price: formatPrice(CAMPAIGN.priceUSD),
    endDateLong,
    marketsInline,
    target: String(CAMPAIGN.target),
    count: String(store.getCount()),
    endDate,
    heightCm: `${CAMPAIGN.figurine.heightCm} cm`,
    weightG: `${CAMPAIGN.figurine.weightG} g`,
    bonus: CAMPAIGN.figurine.bonus,
  };
  qsa("[data-bind]").forEach((el) => {
    const key = el.dataset.bind;
    if (key === "markets") {
      el.replaceChildren(...CAMPAIGN.markets.map((m) => Object.assign(document.createElement("li"), { textContent: m })));
    } else if (key in values) {
      el.textContent = values[key];
      if (key.startsWith("endDate") && el.tagName === "TIME") el.dateTime = CAMPAIGN.endISO;
    }
  });
  qsa("[data-store-link]").forEach((a) => (a.href = CAMPAIGN.stores[a.dataset.storeLink] || "#"));
  qsa("[data-demo-only]").forEach((el) => (el.hidden = !CAMPAIGN.demo.enabled));

  store.subscribe((count) => qsa('[data-bind="count"]').forEach((el) => (el.textContent = String(count))));
}

/* ---------- 2. Ancres internes (Lenis) ---------- */
function initAnchors() {
  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a || a.closest("[data-menu]")) return;
    const id = a.getAttribute("href");
    if (id.length < 2) return; // liens "#" provisoires (stores)
    const el = qs(id);
    if (!el) return;
    e.preventDefault();
    goTo(el);
    history.replaceState(null, "", id === "#top" ? location.pathname + location.search : id);
  });
}

/* ---------- 3. Fond qui fond d'une couleur à l'autre ---------- */
function initBackground() {
  const layers = Object.fromEntries(qsa(".bg-layer").map((l) => [l.dataset.layer, l]));
  const navLinks = qsa(".site-nav a");
  let active = "cream";
  const setLayer = (name) => {
    if (!layers[name] || name === active) return;
    layers[active].classList.remove("is-active");
    layers[name].classList.add("is-active");
    active = name;
    document.documentElement.dataset.sky = name; // le ciel s'adapte (discret la nuit)
  };
  qsa("[data-bg]").forEach((section) => {
    // une ligne au milieu de l'écran : la section qui la traverse donne la couleur
    inView(section, () => {
      setLayer(section.dataset.bg);
      navLinks.forEach((a) => a.setAttribute("aria-current", String(a.getAttribute("href") === `#${section.id}`)));
      return () => {}; // renvoyer une fonction garde l'observation active (sinon Motion se désabonne)
    }, { margin: "-50% 0px -50% 0px" });
  });
}

/* ---------- 4. Titres révélés par lignes, avec masque ---------- */
function splitWords(node) {
  [...node.childNodes].forEach((child) => {
    if (child.nodeType === Node.TEXT_NODE) {
      const parts = child.textContent.split(/(\s+)/);
      const frag = document.createDocumentFragment();
      parts.forEach((part) => {
        if (!part) return;
        if (/^\s+$/.test(part)) return frag.append(document.createTextNode(part));
        const w = document.createElement("span");
        w.className = "w";
        const i = document.createElement("span");
        i.className = "w__i";
        i.textContent = part;
        w.append(i);
        frag.append(w);
      });
      child.replaceWith(frag);
    } else if (child.nodeType === Node.ELEMENT_NODE) {
      splitWords(child);
    }
  });
}

function initReveals() {
  const titles = qsa('[data-reveal="lines"]');
  titles.forEach((title) => {
    if (reducedMotion) {
      title.classList.add("is-split");
      inView(title, () => { animate(title, { opacity: [0, 1] }, { duration: dur("--dur-base") }); }, { amount: 0.4 });
      return;
    }
    splitWords(title);
    title.classList.add("is-split");
    const inner = qsa(".w__i", title);
    inner.forEach((el) => (el.style.transform = "translateY(110%)"));
    const wait = title.dataset.revealAfter === "preloader" ? preloaderDone : Promise.resolve();
    wait.then(() => inView(title, () => {
      // regroupe les mots par ligne visuelle : même délai pour une même ligne
      const tops = [...new Set(inner.map((el) => Math.round(el.parentElement.offsetTop)))].sort((a, b) => a - b);
      inner.forEach((el) => {
        const line = tops.indexOf(Math.round(el.parentElement.offsetTop));
        animate(el, { transform: ["translateY(110%)", "translateY(0%)"] }, {
          duration: dur("--dur-slow"), ease: ease("--ease-out"), delay: line * 0.09,
        });
      });
    }, { amount: 0.35 }));
  });
}

/* ---------- 5. Son (toggle, coupé par défaut) ---------- */
function initSound() {
  const buttons = qsa("[data-sound-toggle]");
  const render = (on) => {
    buttons.forEach((b) => b.setAttribute("aria-pressed", String(on)));
    qsa("[data-sound-label]").forEach((l) => (l.textContent = on ? "on" : "off"));
  };
  buttons.forEach((b) => b.addEventListener("click", () => setSound(!isSoundOn())));
  onSoundChange(render);
  render(isSoundOn());
}

/* ---------- 6. Précommande : tous les CTA ouvrent le drawer (construit à l'étape 6) ---------- */
function initPreorderTriggers() {
  document.addEventListener("click", (e) => {
    const trigger = e.target.closest("[data-preorder]");
    if (!trigger) return;
    document.dispatchEvent(new CustomEvent("preorder:open", { detail: { trigger } }));
  });
}

/* ---------- 7. FAQ : la réponse apparaît en fondu (transform + opacity) ---------- */
function initFaq() {
  const list = qs(".faq__list");
  const items = qsa(".qa");
  // Réserve la hauteur de la plus longue réponse : ouvrir/fermer ne déplace plus le footer
  const reserve = () => {
    if (!list) return;
    list.style.minHeight = "";
    const probe = document.createElement("div");
    probe.setAttribute("aria-hidden", "true");
    probe.style.cssText = `position:absolute;visibility:hidden;pointer-events:none;left:0;top:0;width:${list.clientWidth}px`;
    list.append(probe);
    let max = 0;
    items.forEach((d) => {
      const a = qs(".qa__a", d).cloneNode(true);
      a.removeAttribute("id");
      probe.append(a);
      max = Math.max(max, a.offsetHeight);
      a.remove();
    });
    probe.remove();
    const openNow = items.reduce((h, d) => h + (d.open ? qs(".qa__a", d).offsetHeight : 0), 0);
    list.style.minHeight = `${list.offsetHeight - openNow + max}px`;
  };
  document.fonts.ready.then(reserve);
  let t = 0;
  addEventListener("resize", () => { clearTimeout(t); t = setTimeout(reserve, 150); });

  items.forEach((d) => d.addEventListener("toggle", () => {
    if (!d.open || reducedMotion) return;
    animate(qs(".qa__a", d), { opacity: [0, 1], transform: ["translateY(-6px)", "translateY(0px)"] }, { duration: dur("--dur-base"), ease: ease("--ease-out") });
  }));
}

/* ---------- Démarrage ---------- */
bindCampaign();
initSmooth();
initPreloader();
initAnchors();
initBackground();
initDreamy();
initHeader();
initSound();
initCountdowns();
initReveals();
initHero();
initHatch();
initStoryText();
initBox();
initStickers();
initGoal();
initPlay();
initFaq();
initPreorder();
initRevealsPlus(); // après initGoal : les paliers générés existent déjà
initCursor();
initPreorderTriggers();
preloaderDone.then(heroIntro);
store.startDemo();
document.documentElement.classList.add("is-ready");

// Motion mesure les cibles de scroll() au resize seulement : si la page change de hauteur
// (polices, images, rail de The Box), on relance une mesure.
{
  let lastH = 0, t = 0;
  new ResizeObserver(() => {
    const h = document.body.scrollHeight;
    if (Math.abs(h - lastH) < 2) return;
    lastH = h;
    clearTimeout(t);
    t = setTimeout(() => dispatchEvent(new Event("resize")), 120);
  }).observe(document.body);
}
