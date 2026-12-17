// Header sticky : se cache au scroll vers le bas, revient au scroll vers le haut.
// Mini-œuf de progression + menu mobile.
import { animate } from "motion";
import * as store from "./store.js";
import { onScroll, stopScroll, startScroll, scrollToTarget } from "./smooth.js";
import { qs, qsa, reducedMotion, spring } from "./utils.js";

const EGG_TOP = 3;
const EGG_H = 122; // hauteur utile du chemin de l'œuf (viewBox 0 0 100 128)

export function initHeader() {
  const header = qs("[data-header]");
  if (!header) return;

  let menuOpen = false;

  // --- Cacher / montrer au scroll ---
  let hidden = false;
  const setHidden = (h) => {
    if (h === hidden) return;
    hidden = h;
    header.classList.toggle("is-hidden", h);
  };
  onScroll(({ y, direction }) => {
    if (menuOpen || header.contains(document.activeElement) || document.documentElement.classList.contains("drawer-open")) return setHidden(false);
    if (y < 140) return setHidden(false);
    if (direction === 1) setHidden(true);
    else if (direction === -1) setHidden(false);
  });
  header.addEventListener("focusin", () => setHidden(false));

  // --- Barre mobile : apparaît une fois les CTA du hero dépassés, s'efface sur le footer ---
  const bar = qs("[data-mobile-bar]");
  const heroBuy = qs(".hero__buy");
  const footer = qs(".site-footer");
  const small = matchMedia("(max-width: 767px)");
  let barOn = false;
  const updateBar = () => {
    const show = small.matches && heroBuy.getBoundingClientRect().bottom < 0 && footer.getBoundingClientRect().top > innerHeight * 0.85;
    if (show === barOn) return;
    barOn = show;
    bar.classList.toggle("is-visible", show);
    bar.inert = !show;
    document.documentElement.classList.toggle("has-mobile-bar", show);
  };
  onScroll(updateBar);
  small.addEventListener("change", updateBar);
  updateBar();

  // --- Mini-œuf(s) de progression (header, puis barre mobile) ---
  const fills = qsa("[data-egg-fill]");
  const fillY = (p) => EGG_TOP + EGG_H * (1 - p);
  let current = fillY(0);
  const renderFill = (y) => fills.forEach((r) => (r.style.transform = `translateY(${y}px)`));
  const updateEgg = (instant = false) => {
    const target = fillY(store.progress());
    if (instant || reducedMotion) {
      current = target;
      return renderFill(target);
    }
    animate(current, target, { ...spring("soft"), onUpdate: (v) => { current = v; renderFill(v); } });
  };
  renderFill(current);
  // remplissage d'entrée (après un court délai, pour qu'on le voie)
  setTimeout(() => updateEgg(), reducedMotion ? 0 : 600);

  store.subscribe((count, evt) => {
    updateEgg();
    if (evt.source !== "sync" && !reducedMotion) {
      qsa("[data-nest-chip]").forEach((chip) => {
        chip.classList.remove("is-bumped");
        void chip.offsetWidth; // relance l'animation CSS
        chip.classList.add("is-bumped");
      });
    }
  });

  // Libellé accessible : le texte visible du chip + des compléments visually-hidden (index.html)

  // --- Menu mobile ---
  const toggle = qs("[data-menu-toggle]");
  const menu = qs("[data-menu]");
  const setMenu = (open, { restoreFocus = true } = {}) => {
    menuOpen = open;
    toggle.setAttribute("aria-expanded", String(open));
    menu.classList.toggle("is-open", open);
    menu.inert = !open;
    document.documentElement.classList.toggle("menu-open", open);
    if (open) {
      stopScroll();
      setHidden(false);
      setTimeout(() => qs("a", menu)?.focus(), 60);
    } else {
      startScroll();
      if (restoreFocus) toggle.focus();
    }
  };
  toggle?.addEventListener("click", () => setMenu(!menuOpen));
  addEventListener("keydown", (e) => {
    if (e.key === "Escape" && menuOpen) setMenu(false);
  });
  menu?.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    e.preventDefault();
    setMenu(false, { restoreFocus: false });
    const el = qs(a.getAttribute("href"));
    // le menu se ferme en fondu, puis on glisse vers la section
    setTimeout(() => goTo(el), reducedMotion ? 0 : 120);
  });
  // Focus piégé dans le menu ouvert (tab depuis le dernier élément -> bouton menu)
  addEventListener("keydown", (e) => {
    if (!menuOpen || e.key !== "Tab") return;
    const items = [...qsa("a, button", menu), toggle];
    const i = items.indexOf(document.activeElement);
    if (e.shiftKey && i <= 0) { e.preventDefault(); items.at(-1).focus(); }
    else if (!e.shiftKey && i === items.length - 1) { e.preventDefault(); items[0].focus(); }
  });
  matchMedia("(min-width: 1200px)").addEventListener("change", (m) => m.matches && menuOpen && setMenu(false, { restoreFocus: false }));
}

/** Navigation vers une ancre, puis focus pour les lecteurs d'écran */
export function goTo(el) {
  if (!el) return;
  // le décalage du header vient de scroll-margin-top (base.css), lu par Lenis comme par le scroll natif
  scrollToTarget(el.id === "top" ? 0 : el);
  if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1");
  el.focus({ preventScroll: true });
}
