// The Box : états du packaging en scroll horizontal pinné (desktop) ou carrousel swipe (mobile).
// Le packaging de l'équipe est monté en boîte 3D (CSS preserve-3d) : elle se balance doucement,
// se tourne à la souris (ressort au relâché) et la poignée ouvre les deux battants de sa porte de paradis.
import { animate, scroll, frame, cancelFrame, inView } from "motion";
import { qs, qsa, clamp, spring, reducedMotion, finePointer } from "./utils.js";
import { play } from "./sound.js";
import { burst } from "./hatch.js";

export function initBox() {
  const sec = qs("[data-box]");
  if (!sec) return;
  initTrack(sec);
  qsa("[data-box3d]", sec).forEach(initBox3d);
  initPack(qs("[data-pack]", sec));
}

/* ---------- Boîte 3D ---------- */
// la planche de stickers A6 glissée dans une pochette, à l'intérieur du battant droit
const SHEET = '<div class="box3d__sheet">'
  + ["dragon", "habitat", "egg", "icon", "eye"].map((n) => `<img class="box3d__sticker box3d__sticker--${n}" src="assets/stickers/sticker-${n}.webp" alt="" loading="lazy" decoding="async">`).join("")
  + '</div><div class="box3d__pocket"></div>';
function initBox3d(box) {
  const body = qs("[data-box3d-body]", box);
  const front = qs(".box3d__front", body);
  // l'étiquette passe sur la boîte ; la face avant pleine (repli sans JS) est remplacée par les deux battants
  box.setAttribute("role", "img");
  box.setAttribute("aria-label", front.getAttribute("aria-label"));
  front.remove();
  body.innerHTML = ["back", "left", "right", "top", "bottom"].map((f) => `<div class="box3d__face box3d__face--${f}"></div>`).join("")
    + ["back", "left", "right", "top", "bottom"].map((f) => `<div class="box3d__in box3d__in--${f}"></div>`).join("")
    + '<div class="box3d__dragon"><img src="assets/dragon/hearts-dragon-baby.webp" width="600" height="800" alt="" loading="lazy" decoding="async"></div>'
    + ["l", "r"].map((d) => `<div class="box3d__door box3d__door--${d}"><div class="box3d__door-out"></div><div class="box3d__door-in">${d === "r" ? SHEET : ""}</div></div>`).join("");
  const baseRy = parseFloat(box.dataset.ry) || -26;

  const phase = Math.random() * Math.PI * 2;
  let spin = 0;      // rotation ajoutée par la main (deg)
  let spinAnim = null;
  const pose = (t) => {
    const sway = reducedMotion ? 0 : Math.sin(t * 0.55 + phase) * 11;
    const bob = reducedMotion ? 0 : Math.sin(t * 0.4 + phase) * 2;
    box.style.setProperty("--ry", `${(baseRy + sway + spin).toFixed(2)}deg`);
    box.style.setProperty("--rx", `${(-10 + bob).toFixed(2)}deg`);
  };
  const tick = () => pose(performance.now() / 1000);
  pose(0);
  if (!reducedMotion) inView(box, () => { frame.update(tick, true); return () => cancelFrame(tick); });

  // la tourner à la souris (au doigt, le glissé horizontal reste au carrousel)
  if (!box.hasAttribute("data-box3d-drag") || !finePointer) return;
  let startX = 0, startSpin = 0;
  box.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || e.target.closest("[data-pack-handle]")) return;
    e.preventDefault();
    spinAnim?.stop();
    box.setPointerCapture(e.pointerId);
    box.classList.add("is-turning");
    startX = e.clientX; startSpin = spin;
  });
  box.addEventListener("pointermove", (e) => {
    if (!box.hasPointerCapture(e.pointerId)) return;
    spin = startSpin + (e.clientX - startX) * 0.6;
    if (reducedMotion) pose(0);
  });
  const release = (e) => {
    if (!box.hasPointerCapture(e.pointerId)) return;
    box.releasePointerCapture(e.pointerId);
    box.classList.remove("is-turning");
    spin = ((spin % 360) + 540) % 360 - 180; // le chemin le plus court pour revenir de face
    if (reducedMotion) { spin = 0; pose(0); return; }
    spinAnim = animate(spin, 0, { ...spring("soft"), onUpdate: (v) => (spin = v) });
  };
  box.addEventListener("pointerup", release);
  box.addEventListener("pointercancel", release);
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
  const box = qs("[data-box3d]", pack);
  const handle = qs("[data-pack-handle]", pack);
  const label = qs("span", handle);
  let p = 0;
  let anim = null;

  const render = () => {
    box.style.setProperty("--open", p.toFixed(4)); // battants + figurine (calculés en CSS)
    handle.setAttribute("aria-valuenow", String(Math.round(p * 100)));
    handle.setAttribute("aria-valuetext", p > 0.95 ? "Open" : p < 0.05 ? "Closed" : "Opening");
    label.textContent = p > 0.5 ? "Drag to close the gate" : "Drag to open the gate";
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

  let startX = 0;
  let startY = 0;
  let startP = 0;
  let moved = 0;
  handle.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    anim?.stop();
    handle.setPointerCapture(e.pointerId);
    startX = e.clientX;
    startY = e.clientY;
    startP = p;
    moved = 0;
  });
  handle.addEventListener("pointermove", (e) => {
    if (!handle.hasPointerCapture(e.pointerId)) return;
    // tirer dans n'importe quelle direction ouvre la porte si elle est fermée, la referme sinon
    const dist = Math.hypot(e.clientX - startX, e.clientY - startY);
    moved = Math.max(moved, dist);
    p = clamp(startP + (startP < 0.5 ? 1 : -1) * dist / (pack.offsetWidth * 0.5), 0, 1);
    render();
  });
  const release = (e) => {
    if (!handle.hasPointerCapture(e.pointerId)) return;
    handle.releasePointerCapture(e.pointerId);
    if (moved < 4) settle(p > 0.5 ? 0 : 1); // un simple clic ouvre / ferme
    else settle(startP < 0.5 ? (p > 0.35 ? 1 : 0) : (p < 0.65 ? 0 : 1));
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
