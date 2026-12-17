// Ambiance « dans les nuages » : quelques nuages du ciel fixe dérivent en parallaxe (avec retour en boucle).
import { frame } from "motion";
import { qs, qsa, reducedMotion } from "./utils.js";

export function initDreamy() {
  initSky();
}

/* Le ciel : chaque nuage remonte plus ou moins vite que la page, et réapparaît par le bas une fois sorti */
function initSky() {
  const sky = qs("[data-sky]");
  if (!sky || reducedMotion) return;
  const clouds = qsa(".sky__cloud", sky).map((el) => ({ el, depth: parseFloat(el.dataset.depthY) || 0.1 }));
  let lastY = -1;
  const render = () => {
    const y = scrollY;
    if (y === lastY) return;
    lastY = y;
    const span = innerHeight * 1.5; // la boucle couvre un peu plus que l'écran pour que la sortie soit invisible
    clouds.forEach((c) => {
      const top = c.el.offsetTop;
      const h = c.el.offsetHeight;
      let shift = -((y * c.depth) % span);
      // si le nuage est sorti par le haut, on le replace sous l'écran
      if (top + shift + h < 0) shift += span;
      c.el.style.transform = `translate3d(0, ${shift.toFixed(1)}px, 0)`;
    });
  };
  frame.read(render, true);
}
