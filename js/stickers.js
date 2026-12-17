// Stickers : une planche A6 dont on décolle les stickers pour les coller n'importe où dans la section.
// Décollage : léger agrandissement, rotation, ombre qui s'allonge. Relâchement : pose en spring.
// Pointer Events à la main ; clavier : flèches (Maj = grands pas) ; bouton « Put them back ».
import { animate } from "motion";
import { qs, qsa, clamp, spring, dur, ease, reducedMotion } from "./utils.js";
import { play } from "./sound.js";

const SHEET_TILT = 2.5; // même inclinaison que la planche (sections.css)

export function initStickers() {
  const area = qs("[data-sticker-area]");
  if (!area) return;
  let zTop = 10;

  const items = qsa("[data-sticker]", area).map((el) => ({
    el, name: el.dataset.sticker, shadow: qs(".sticker__shadow", el),
    x: 0, y: 0, r: SHEET_TILT, s: 1, w: 0, onSheet: true, rx: 0, ry: 0, anim: null,
  }));

  const apply = (it) => { it.el.style.transform = `translate(${it.x}px, ${it.y}px) rotate(${it.r}deg) scale(${it.s})`; };

  const slotOf = (it) => {
    const a = area.getBoundingClientRect();
    const r = qs(`[data-slot="${it.name}"]`, area).getBoundingClientRect();
    // la planche est inclinée : on prend le centre du rectangle englobant
    const w = r.width * 0.97;
    const img = qs("img", it.el);
    const h = w * (+img.getAttribute("height") / +img.getAttribute("width"));
    return { x: r.left - a.left + (r.width - w) / 2, y: r.top - a.top + (r.height - h) / 2, w };
  };

  const layout = () => {
    const a = area.getBoundingClientRect();
    items.forEach((it) => {
      const slot = slotOf(it);
      it.w = slot.w;
      it.el.style.width = `${slot.w}px`;
      if (it.onSheet) { it.x = slot.x; it.y = slot.y; it.r = SHEET_TILT; }
      else { it.x = it.rx * a.width; it.y = it.ry * a.height; }
      apply(it);
    });
  };

  // anime plusieurs propriétés numériques d'un sticker avec un ressort
  const tween = (it, to, opts = spring("base")) => {
    it.anim?.stop();
    const from = { x: it.x, y: it.y, r: it.r, s: it.s };
    const keys = Object.keys(to);
    it.anim = animate(0, 1, {
      ...opts,
      onUpdate: (v) => { keys.forEach((k) => (it[k] = from[k] + (to[k] - from[k]) * v)); apply(it); },
    });
    return it.anim;
  };

  const lift = (it, on) => {
    it.el.classList.toggle("is-lifted", on);
    if (reducedMotion) return;
    animate(it.shadow, on
      ? { opacity: 0.42, transform: "translate(12px, 26px) scale(1.06)" }
      : { opacity: it.onSheet ? 0 : 0.16, transform: "translate(0px, 3px) scale(1)" },
    { duration: dur("--dur-base"), ease: ease("--ease-out") });
  };

  const remember = (it) => {
    const a = area.getBoundingClientRect();
    it.onSheet = false;
    it.rx = it.x / a.width;
    it.ry = it.y / a.height;
  };

  const bounds = (it) => {
    const a = area.getBoundingClientRect();
    const h = it.el.offsetHeight;
    return { minX: -it.w * 0.25, maxX: a.width - it.w * 0.75, minY: -h * 0.25, maxY: a.height - h * 0.75 };
  };

  items.forEach((it) => {
    let offX = 0, offY = 0, dragging = false;

    it.el.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      it.el.focus({ preventScroll: true });
      it.el.setPointerCapture(e.pointerId);
      const a = area.getBoundingClientRect();
      offX = e.clientX - a.left - it.x;
      offY = e.clientY - a.top - it.y;
      dragging = true;
      it.el.style.zIndex = String(++zTop);
      play("pop");
      lift(it, true);
      // décollage : agrandi, un peu tourné
      tween(it, { s: reducedMotion ? 1 : 1.1, r: it.r + (Math.random() < 0.5 ? -1 : 1) * (6 + Math.random() * 6) }, spring("pop"));
    });

    it.el.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const a = area.getBoundingClientRect();
      const b = bounds(it);
      it.x = clamp(e.clientX - a.left - offX, b.minX, b.maxX);
      it.y = clamp(e.clientY - a.top - offY, b.minY, b.maxY);
      apply(it);
    });

    const drop = () => {
      if (!dragging) return;
      dragging = false;
      remember(it);
      lift(it, false);
      // pose : le sticker se plaque avec un léger rebond
      tween(it, { s: 1, r: (Math.random() - 0.5) * 14 }, spring("pop"));
    };
    it.el.addEventListener("pointerup", drop);
    it.el.addEventListener("pointercancel", drop);

    // Clavier
    it.el.addEventListener("keydown", (e) => {
      const step = e.shiftKey ? 48 : 12;
      const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
      if (!d) return;
      e.preventDefault();
      const b = bounds(it);
      const nx = clamp(it.x + d[0], b.minX, b.maxX);
      const ny = clamp(it.y + d[1], b.minY, b.maxY);
      it.el.style.zIndex = String(++zTop);
      it.x = nx; it.y = ny;
      remember(it);
      if (reducedMotion) { it.s = 1; apply(it); return; }
      it.s = 1.06; apply(it);
      tween(it, { s: 1 }, spring("pop"));
    });
  });

  qs("[data-sticker-reset]")?.addEventListener("click", () => {
    items.forEach((it, i) => {
      it.onSheet = true;
      lift(it, false);
      const slot = slotOf(it);
      setTimeout(() => tween(it, { x: slot.x, y: slot.y, r: SHEET_TILT, s: 1 }, spring("soft")), reducedMotion ? 0 : i * 60);
    });
  });

  new ResizeObserver(layout).observe(area);
  document.fonts.ready.then(layout);
  layout();
}
