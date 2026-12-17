// The Box : états du packaging en scroll horizontal pinné (desktop) ou carrousel swipe (mobile),
// et une poignée « Drag to open » qui pilote l'ouverture de la boîte scellée.
import { animate, scroll } from "motion";
import { qs, clamp, spring, reducedMotion } from "./utils.js";
import { play } from "./sound.js";
import { burst } from "./hatch.js";

export function initBox() {
  const sec = qs("[data-box]");
  if (!sec) return;
  initTrack(sec);
  initPack(qs("[data-pack]", sec));
}

function initTrack(sec) {
  const track = qs("[data-box-track]", sec);
  const viewport = qs("[data-box-viewport]", sec);
  const bar = qs("[data-box-progress]", sec);
  const desktop = matchMedia("(min-width: 1024px)");
  let stops = [];

  const setup = () => {
    stops.forEach((s) => s());
    stops = [];
    sec.style.height = "";
    track.style.transform = "";
    const pinned = desktop.matches && !reducedMotion;
    sec.classList.toggle("is-carousel", !pinned);
    if (pinned) {
      const dist = Math.max(0, track.scrollWidth - innerWidth);
      sec.style.height = `${dist + innerHeight}px`; // la hauteur de la section = la longueur du voyage
      const target = { target: sec, offset: ["start start", "end end"] };
      stops.push(scroll(animate(track, { transform: ["translateX(0px)", `translateX(${-dist}px)`] }, { duration: 1, ease: "linear" }), target));
      stops.push(scroll(animate(bar, { transform: ["scaleX(0)", "scaleX(1)"] }, { duration: 1, ease: "linear" }), target));
    } else {
      const onSwipe = () => {
        const max = viewport.scrollWidth - viewport.clientWidth;
        bar.style.transform = `scaleX(${max > 0 ? viewport.scrollLeft / max : 0})`;
      };
      viewport.addEventListener("scroll", onSwipe, { passive: true });
      onSwipe();
      stops.push(() => viewport.removeEventListener("scroll", onSwipe));
    }
  };

  let t = 0;
  addEventListener("resize", () => { clearTimeout(t); t = setTimeout(setup, 150); });
  desktop.addEventListener("change", setup);
  // attend les polices : la largeur du rail en dépend
  document.fonts.ready.then(setup);
}

function initPack(pack) {
  if (!pack) return;
  const lid = qs("[data-pack-lid]", pack);
  const handle = qs("[data-pack-handle]", pack);
  const dragon = qs("[data-pack-dragon]", pack).parentElement;
  let p = 0;
  let anim = null;

  const render = () => {
    const h = pack.offsetHeight;
    lid.style.transform = `translateY(${-p * 150}%) rotate(${-p * 16}deg)`;
    handle.style.transform = `translateY(${-p * h * 0.22}px)`;
    dragon.style.transform = `translateY(${14 - p * 38}%)`;
    handle.setAttribute("aria-valuenow", String(Math.round(p * 100)));
    handle.setAttribute("aria-valuetext", p > 0.95 ? "Open" : p < 0.05 ? "Closed" : "Opening");
  };

  const settle = (to) => {
    anim?.stop();
    const opening = to === 1 && p < 1;
    anim = animate(p, to, { ...spring("pop"), onUpdate: (v) => { p = v; render(); } });
    if (opening) {
      play("pop");
      if (!reducedMotion) burst(pack, 10);
    }
  };

  let startY = 0;
  let startP = 0;
  let moved = 0;
  handle.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    anim?.stop();
    handle.setPointerCapture(e.pointerId);
    startY = e.clientY;
    startP = p;
    moved = 0;
  });
  handle.addEventListener("pointermove", (e) => {
    if (!handle.hasPointerCapture(e.pointerId)) return;
    const dy = startY - e.clientY;
    moved = Math.max(moved, Math.abs(dy));
    p = clamp(startP + dy / (pack.offsetHeight * 0.45), 0, 1);
    render();
  });
  const release = (e) => {
    if (!handle.hasPointerCapture(e.pointerId)) return;
    handle.releasePointerCapture(e.pointerId);
    if (moved < 4) settle(p > 0.5 ? 0 : 1); // un simple clic ouvre / ferme
    else settle(p > 0.4 ? 1 : 0);
  };
  handle.addEventListener("pointerup", release);
  handle.addEventListener("pointercancel", release);

  handle.addEventListener("keydown", (e) => {
    const step = { ArrowUp: 0.1, ArrowRight: 0.1, ArrowDown: -0.1, ArrowLeft: -0.1 }[e.key];
    if (step) { e.preventDefault(); anim?.stop(); p = clamp(p + step, 0, 1); render(); if (p === 1) play("pop"); }
    else if (e.key === "Home") { e.preventDefault(); settle(0); }
    else if (e.key === "End") { e.preventDefault(); settle(1); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); settle(p > 0.5 ? 0 : 1); }
  });
  new ResizeObserver(render).observe(pack);
  render();
}
