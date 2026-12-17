// Drawer de précommande : panneau latéral (desktop) / bottom sheet (mobile), ouvert par tous les CTA.
// Quantité, marché, email, puis « Add my heart » : un cœur vole jusqu'au mini-œuf du header, le compteur passe à +n, toast.
// Focus piégé, Esc ferme, le focus revient au déclencheur. Campagne terminée : tous les CTA sont désactivés.
import { animate } from "motion";
import { CAMPAIGN } from "./config.js";
import * as store from "./store.js";
import { onTick } from "./countdown.js";
import { stopScroll, startScroll } from "./smooth.js";
import { toast } from "./toast.js";
import { play } from "./sound.js";
import { qs, qsa, clamp, dur, ease, formatPrice, reducedMotion } from "./utils.js";

const MAX_QTY = 5;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';

/** Marché probable d'après la langue du navigateur (modifiable dans le formulaire) */
function guessMarket() {
  const lang = (navigator.language || "").toLowerCase();
  if (lang.endsWith("-us")) return "United States";
  if (lang.endsWith("-gb")) return "United Kingdom";
  if (lang === "pt-br") return "Brazil";
  if (/^(fr|de|es|it|nl|pt|pl|sv|da|fi|cs|el|hu|ro|sk|sl|bg|hr|et|lv|lt|ga|mt)/.test(lang)) return "European Union";
  return CAMPAIGN.markets[0];
}

export function initPreorder() {
  const drawer = qs("[data-drawer]");
  const panel = qs("[data-drawer-panel]", drawer);
  const scrim = qs(".drawer__scrim", drawer);
  const form = qs("[data-preorder-form]", drawer);
  const qtyInput = qs("[data-qty-input]", form);
  const total = qs("[data-total]", form);
  const email = qs("#pre-email", form);
  const submit = qs('[type="submit"]', form);
  const submitLabel = qs(".btn__label", submit);
  const mobile = matchMedia("(max-width: 767px)");
  const outside = () => [qs("[data-header]"), qs("#main"), qs(".site-footer"), qs("[data-mobile-bar]"), qs("[data-menu]")].filter(Boolean);
  let trigger = null;
  let isOpen = false;
  let busy = false;

  /* --- marchés --- */
  const box = qs("[data-market-options]", form);
  const guess = guessMarket();
  box.replaceChildren(...CAMPAIGN.markets.map((m, i) => {
    const wrap = document.createElement("div");
    wrap.className = "market";
    wrap.innerHTML = `<input type="radio" name="market" id="market-${i}"><label for="market-${i}"></label>`;
    wrap.firstChild.value = m;
    wrap.firstChild.checked = m === guess;
    wrap.lastChild.textContent = m;
    return wrap;
  }));

  /* --- quantité et total --- */
  const qty = () => clamp(parseInt(qtyInput.value, 10) || 1, 1, MAX_QTY);
  const renderQty = () => {
    const q = qty();
    qtyInput.value = String(q);
    total.textContent = formatPrice(CAMPAIGN.priceUSD * q);
    submitLabel.textContent = q === 1 ? "Add my heart" : `Add my ${q} hearts`;
    qs('[data-qty="-1"]', form).disabled = q <= 1;
    qs('[data-qty="1"]', form).disabled = q >= MAX_QTY;
  };
  qsa("[data-qty]", form).forEach((b) => b.addEventListener("click", () => { qtyInput.value = String(qty() + Number(b.dataset.qty)); renderQty(); }));
  qtyInput.addEventListener("change", renderQty);
  renderQty();

  /* --- ouverture / fermeture --- */
  const panelFrom = () => (mobile.matches ? "translateY(100%)" : "translateX(100%)");
  const open = (from) => {
    if (isOpen || store.phase() === "ended") return;
    isOpen = true;
    trigger = from || document.activeElement;
    drawer.hidden = false;
    outside().forEach((n) => (n.inert = true));
    document.documentElement.classList.add("drawer-open");
    qs("[data-header]")?.classList.remove("is-hidden");
    stopScroll();
    const d = reducedMotion ? 0.01 : dur("--dur-base");
    animate(scrim, { opacity: [0, 1] }, { duration: d });
    animate(panel, { transform: [panelFrom(), "translate(0, 0)"] }, { duration: reducedMotion ? 0.01 : dur("--dur-slow") * 0.7, ease: ease("--ease-out") });
    panel.focus();
  };
  const close = async ({ restoreFocus = true } = {}) => {
    if (!isOpen) return;
    isOpen = false;
    const d = reducedMotion ? 0.01 : dur("--dur-base") * 0.8;
    await Promise.all([
      animate(scrim, { opacity: 0 }, { duration: d }),
      animate(panel, { transform: panelFrom() }, { duration: d, ease: ease("--ease-in") }),
    ]);
    drawer.hidden = true;
    outside().forEach((n) => (n.inert = false));
    qs("[data-menu]").inert = !qs("[data-menu]").classList.contains("is-open");
    qs("[data-mobile-bar]").inert = !qs("[data-mobile-bar]").classList.contains("is-visible");
    document.documentElement.classList.remove("drawer-open");
    startScroll();
    if (restoreFocus && trigger?.isConnected) trigger.focus({ preventScroll: true });
  };

  document.addEventListener("preorder:open", (e) => open(e.detail?.trigger));
  qsa("[data-drawer-close]", drawer).forEach((b) => b.addEventListener("click", () => close()));
  drawer.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { e.preventDefault(); close(); return; }
    if (e.key !== "Tab") return;
    const items = qsa(FOCUSABLE, panel).filter((n) => n.offsetParent !== null);
    const first = items[0];
    const last = items.at(-1);
    if (e.shiftKey && (document.activeElement === first || document.activeElement === panel)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  /* --- validation --- */
  const showError = (name, on) => {
    const err = qs(`[data-error="${name}"]`, form);
    err.hidden = !on;
    if (name === "email") email.setAttribute("aria-invalid", String(on));
  };
  email.addEventListener("input", () => { if (email.getAttribute("aria-invalid") === "true" && EMAIL.test(email.value.trim())) showError("email", false); });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (busy) return;
    const market = qs('input[name="market"]:checked', form);
    const okMarket = !!market;
    const okEmail = EMAIL.test(email.value.trim());
    showError("market", !okMarket);
    showError("email", !okEmail);
    if (!okMarket) return qs('input[name="market"]', form).focus();
    if (!okEmail) return email.focus();

    busy = true;
    submit.disabled = true;
    const q = qty();
    const from = submit.getBoundingClientRect();
    await close({ restoreFocus: false });
    await flyHeart(from);
    const count = await store.addPreorder(q);
    play("chime");
    toast({
      title: q === 1 ? "Your heart is in the egg!" : `Your ${q} hearts are in the egg!`,
      text: count >= CAMPAIGN.target
        ? `${count} of ${CAMPAIGN.target}. She's hatching! We'll write to you about production.`
        : `${count} of ${CAMPAIGN.target}. ${CAMPAIGN.target - count} to go before she hatches.`,
    });
    form.reset();
    qs(`input[value="${guess}"]`, form).checked = true;
    renderQty();
    submit.disabled = false;
    busy = false;
    if (trigger?.isConnected) trigger.focus({ preventScroll: true });
  });

  /* --- campagne terminée : CTA désactivés partout --- */
  let closed = false;
  onTick((phase) => {
    if (phase !== "ended" || closed) return;
    closed = true;
    close({ restoreFocus: false });
    qsa("[data-preorder]").forEach((b) => {
      b.disabled = true;
      b.setAttribute("aria-disabled", "true");
      const label = qs(".btn__label", b);
      if (label) label.textContent = "Pre-orders closed";
    });
  });
}

/** Un cœur part du bouton et vole en arc jusqu'au mini-œuf du header */
async function flyHeart(fromRect) {
  const target = qs("[data-header] .mini-egg");
  if (!target || reducedMotion) return;
  const to = target.getBoundingClientRect();
  const x0 = fromRect.left + fromRect.width / 2;
  const y0 = fromRect.top + fromRect.height / 2;
  const x1 = to.left + to.width / 2;
  const y1 = to.top + to.height / 2;
  const mx = (x0 + x1) / 2 + (x1 < x0 ? 60 : -60);
  const my = Math.min(y0, y1) - 80;
  const heart = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  heart.setAttribute("class", "flying-heart");
  heart.setAttribute("aria-hidden", "true");
  heart.innerHTML = `<use href="#heart"/>`;
  document.body.append(heart);
  await animate(heart, {
    transform: [
      `translate(${x0}px, ${y0}px) scale(0.6)`,
      `translate(${mx}px, ${my}px) scale(1.5) rotate(-12deg)`,
      `translate(${x1}px, ${y1}px) scale(0.4) rotate(0deg)`,
    ],
    opacity: [1, 1, 0.9],
  }, { duration: dur("--dur-slow"), ease: ease("--ease-fill"), times: [0, 0.45, 1] });
  heart.remove();
}
