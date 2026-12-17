// Goal : l'œuf-jauge SVG se remplit jusqu'à count / 750 (surface en vague, petits cœurs qui montent),
// le chiffre roule, les paliers et les 4 étapes suivent l'état. Chaque précommande fait tomber une goutte.
// États : en cours, objectif atteint (l'œuf éclôt), campagne terminée (CTA désactivé, géré par preorder.js).
import { animate, inView } from "motion";
import { CAMPAIGN } from "./config.js";
import * as store from "./store.js";
import { onTick } from "./countdown.js";
import { qs, qsa, spring, dur, ease, reducedMotion } from "./utils.js";
import { play } from "./sound.js";
import { burst, hopDragon } from "./hatch.js";

const SVG = "http://www.w3.org/2000/svg";
const TOP = 3;   // sommet du chemin de l'œuf (viewBox 0 0 100 128)
const H = 122;   // hauteur utile
const surfaceY = (p) => TOP + H * (1 - Math.min(1, p));
const el = (tag, attrs = {}) => { const n = document.createElementNS(SVG, tag); Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v)); return n; };

export function initGoal() {
  const sec = qs("[data-goal]");
  if (!sec) return;
  const liquid = qs("[data-meter-liquid]", sec);
  const drops = qs("[data-meter-drops]", sec);
  const hatchling = qs("[data-goal-hatchling]", sec);
  const status = qs("[data-goal-status]", sec);
  const label = qs("[data-countdown-label]", sec);
  const meter = qs(".goal__meter", sec);

  /* --- graduations des paliers sur le flanc de l'œuf --- */
  const marks = qs("[data-meter-marks]", sec);
  CAMPAIGN.milestones.forEach((m) => {
    const y = surfaceY(m.at / CAMPAIGN.target);
    const g = el("g", { "data-at": m.at });
    g.append(el("line", { x1: 99, x2: 112, y1: y, y2: y }));
    const t = el("text", { x: 115, y: y + 2 });
    t.textContent = m.at;
    g.append(t);
    marks.append(g);
  });

  /* --- petits cœurs qui montent dans le liquide --- */
  const bubbles = qs("[data-meter-bubbles]", sec);
  for (let i = 0; i < 9; i++) {
    const u = el("use", { href: "#heart", width: 5, height: 4.6, class: "egg-meter__bubble" });
    u.style.setProperty("--x", `${12 + Math.random() * 70}px`);
    u.style.setProperty("--d", `${3.2 + Math.random() * 3}s`);
    u.style.setProperty("--delay", `${-Math.random() * 6}s`);
    bubbles.append(u);
  }

  /* --- niveau du liquide --- */
  let level = surfaceY(0);
  const setLevel = (y) => { level = y; liquid.style.transform = `translateY(${y}px)`; };
  setLevel(level);
  const fillTo = (p, opts = spring("soft")) => {
    if (reducedMotion) return setLevel(surfaceY(p));
    return animate(level, surfaceY(p), { ...opts, onUpdate: setLevel });
  };
  // premier passage : l'œuf se remplit sous nos yeux
  let seen = false;
  inView(sec, () => {
    if (!seen) { seen = true; fillTo(store.progress(), { duration: 1.6, ease: ease("--ease-fill") }); }
  }, { amount: 0.3 });

  /* --- le chiffre qui roule --- */
  const roller = qs("[data-roller]", sec);
  const renderRoller = (n) => {
    const s = String(n);
    if (roller.children.length !== s.length) {
      roller.replaceChildren(...[...s].map(() => {
        const d = document.createElement("span");
        d.className = "roller__digit";
        d.innerHTML = `<span class="roller__strip">${[...Array(10).keys()].map((k) => `<span>${k}</span>`).join("")}</span>`;
        return d;
      }));
    }
    [...s].forEach((ch, i) => { roller.children[i].firstChild.style.transform = `translateY(${-Number(ch)}em)`; });
  };
  renderRoller(0);
  inView(roller, () => { requestAnimationFrame(() => renderRoller(store.getCount())); }, { amount: 0.8 });

  /* --- paliers --- */
  const list = qs("[data-milestones]", sec);
  list.replaceChildren(...CAMPAIGN.milestones.map((m) => {
    const li = document.createElement("li");
    li.className = "milestone";
    li.dataset.at = m.at;
    li.innerHTML = `<span class="milestone__at tnum"></span><span class="milestone__label"></span><span class="milestone__state"></span>`;
    li.children[0].textContent = m.at;
    li.children[1].textContent = m.label;
    return li;
  }));

  /* --- état global --- */
  let hatched = false;
  const update = () => {
    const count = store.getCount();
    const phase = store.phase();
    const reached = count >= CAMPAIGN.target;
    qsa(".milestone", list).forEach((li) => {
      const at = Number(li.dataset.at);
      const ok = count >= at;
      li.classList.toggle("is-reached", ok);
      li.lastChild.textContent = ok ? "Unlocked" : `${at - count} to go`;
    });
    qsa("[data-at]", marks).forEach((g) => g.classList.toggle("is-reached", count >= Number(g.dataset.at)));

    const step = phase === "ended" ? (reached ? 2 : 0) : reached ? 1 : 0;
    qsa("[data-step]", sec).forEach((li) => {
      const i = Number(li.dataset.step);
      li.classList.toggle("is-done", i < step);
      li.classList.toggle("is-current", i === step);
      li.toggleAttribute("aria-current", i === step);
    });

    status.textContent =
      phase === "ended" && reached ? "The nest is closed and she's going into production. Thank you!"
      : phase === "ended" ? "The nest closed before she could hatch. No figurine this time, and nobody is charged."
      : reached ? `${count} hearts! She's hatching and production can begin. Pre-orders stay open until the deadline.`
      : `${CAMPAIGN.target - count} more hearts and she hatches.`;
    if (label) label.textContent = phase === "ended" ? "The nest is closed" : "The nest closes in";

    sec.classList.toggle("is-reached", reached);
    if (reached && !hatched) hatch();
  };

  const hatch = () => {
    hatched = true;
    if (reducedMotion) { hatchling.style.opacity = "1"; return; }
    const go = () => {
      animate(hatchling, { opacity: [0, 1], transform: ["translateY(40%) scale(0.5)", "translateY(0%) scale(1)"] }, { ...spring("pop"), delay: 0.2 });
      burst(meter, 18);
      play("chime");
      setTimeout(() => hopDragon(hatchling), 900);
    };
    if (seen) go(); else inView(sec, () => { go(); }, { amount: 0.4 });
  };

  /* --- goutte : chaque nouvelle précommande tombe dans l'œuf --- */
  const drop = () => {
    if (reducedMotion) return;
    const d = el("use", { href: "#heart", width: 9, height: 8.2, x: -4.5, y: -4.1, class: "egg-meter__drop" });
    drops.append(d);
    const land = level;
    animate(d, { transform: ["translate(50px, -36px) scale(0.6)", `translate(50px, ${land}px) scale(1)`] }, { duration: dur("--dur-base") * 1.4, ease: ease("--ease-in") })
      .then(() => {
        d.remove();
        play("drop");
        const ring = el("ellipse", { cx: 50, cy: land, rx: 4, ry: 1.2, class: "egg-meter__ripple" });
        drops.append(ring);
        animate(ring, { transform: ["scale(1)", "scale(5)"], opacity: [1, 0] }, { duration: dur("--dur-slow"), ease: ease("--ease-out") }).then(() => ring.remove());
        // transform-box pour que l'ellipse s'agrandisse autour de son centre
      });
  };

  store.subscribe((count, evt) => {
    renderRoller(count);
    if (evt.source !== "sync") drop();
    setTimeout(() => { if (seen) fillTo(store.progress()); update(); }, reducedMotion ? 0 : dur("--dur-base") * 1400);
  });
  onTick((phase) => { if (phase !== sec.dataset.phase) { sec.dataset.phase = phase; update(); } });
  update();
}
