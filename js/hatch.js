// « Hold to hatch » : un appui maintenu remplit l'anneau (~1,2 s) pendant que l'œuf tremble de plus en plus.
// Relâché trop tôt : retour en spring. Complété : l'œuf se fend, des cœurs jaillissent, le dragon saute, un toast propose de précommander.
// Souris / tactile (long-press + vibration) / clavier (Espace maintenu).
import { animate, frame, cancelFrame } from "motion";
import { qs, qsa, dur, ease, spring, reducedMotion, token } from "./utils.js";
import { play } from "./sound.js";
import { toast } from "./toast.js";

const vibrate = (p) => { try { navigator.vibrate?.(p); } catch { /* non supporté */ } };

export function initHatch() {
  const root = qs("[data-hatch]");
  if (!root) return;
  const egg = qs("[data-hatch-egg]", root);
  const ring = qs("[data-hatch-ring]", root);
  const ringSvg = ring.ownerSVGElement;
  const shell = qs("[data-hatch-shell]", root);
  const top = qs('[data-hatch-half="top"]', root);
  const bottom = qs('[data-hatch-half="bottom"]', root);
  const hop = qs("[data-dragon-hop]");
  const sub = qs("[data-hatch-sub]", root);
  const hint = qs(".hatch__hint", root);
  const stage = root.closest("[data-hero-stage]");

  const HOLD_MS = dur("--dur-hold") * 1000;
  if (matchMedia("(hover: none)").matches) sub.textContent = "Long-press the egg";

  let state = "idle"; // idle | holding | hatching
  let progress = 0;
  let startT = 0;
  let lastTick = 0;
  let buzzed = 0;
  const shake = { rot: 0, x: 0, s: 1 };
  let running = []; // animations de retour à interrompre si on rappuie

  const render = () => {
    shell.style.transform = `translateX(${shake.x}px) rotate(${shake.rot}deg) scale(${shake.s})`;
    ring.style.strokeDashoffset = String(1 - progress);
  };

  const loop = () => {
    const now = performance.now();
    progress = Math.min(1, (now - startT) / HOLD_MS);
    const p = progress;
    if (!reducedMotion) {
      // le tremblement s'amplifie et accélère
      const amp = 1.5 + 10 * p * p;
      const freq = 0.018 + 0.05 * p;
      shake.rot = Math.sin(now * freq) * amp;
      shake.x = Math.sin(now * freq * 1.7) * p * 3.5;
      shake.s = 1 + 0.07 * p;
    }
    if (now - lastTick > 160 - 90 * p) { play("tick"); lastTick = now; }
    if (buzzed < 2 && p > (buzzed + 1) / 3) { vibrate(8 + buzzed * 8); buzzed++; }
    render();
    if (p >= 1) {
      cancelFrame(loop);
      hatch();
    }
  };

  function start() {
    if (state !== "idle") return;
    running.forEach((a) => a.stop());
    running = [];
    state = "holding";
    buzzed = Math.floor(progress * 3);
    startT = performance.now() - progress * HOLD_MS; // reprend où l'anneau en était
    root.classList.add("is-holding");
    frame.update(loop, true);
  }

  function release() {
    if (state !== "holding") return;
    cancelFrame(loop);
    state = "idle";
    root.classList.remove("is-holding");
    const from = { ...shake };
    // retour en ressort : l'overshoot (v > 1) fait un petit contre-balancement
    running.push(animate(0, 1, {
      ...spring("pop"),
      onUpdate: (v) => {
        shake.rot = from.rot * (1 - v);
        shake.x = from.x * (1 - v);
        shake.s = 1 + (from.s - 1) * (1 - v);
        render();
      },
    }));
    running.push(animate(progress, 0, {
      duration: dur("--dur-base"), ease: ease("--ease-out"),
      onUpdate: (v) => { progress = v; render(); },
    }));
  }

  async function hatch() {
    state = "hatching";
    // première éclosion : le dragon sort de l'œuf central, puis l'œuf suivant reviendra dans le coin
    const first = stage?.classList.contains("is-unhatched");
    root.classList.remove("is-holding");
    vibrate([20, 40, 30]);
    play("crack");
    shake.rot = shake.x = 0;
    shake.s = 1;
    render();

    if (first) {
      animate(hint, { opacity: 0 }, { duration: dur("--dur-quick") });
      // la silhouette rose réapparaît derrière le dragon, comme la coquille qu'il laisse
      animate(qs(".hero__egg-wrap"), { opacity: [0, 1] }, { duration: dur("--dur-slow"), delay: 0.25 });
      // les battants de la porte du paradis s'ouvrent derrière elle
      const doors = qsa(".gate__door");
      if (reducedMotion) doors.forEach((d) => { d.style.transform = "scaleX(0.14)"; });
      else animate(doors, { transform: ["scaleX(1)", "scaleX(0.14)"] }, { duration: dur("--dur-slow") * 1.4, ease: ease("--ease-out"), delay: 0.55 });
    }

    if (reducedMotion) {
      await animate([top, bottom], { opacity: 0 }, { duration: dur("--dur-base") });
      if (first) revealDragon();
    } else {
      animate(ringSvg, { opacity: 0, transform: "scale(1.15)" }, { duration: dur("--dur-base"), ease: ease("--ease-out") });
      animate(top, { transform: "translate(16%, -78%) rotate(32deg)", opacity: [1, 1, 0] }, { duration: dur("--dur-slow"), ease: ease("--ease-out") });
      animate(bottom, { transform: ["translateY(0)", "translateY(6%) rotate(-5deg)", "translateY(4%) rotate(-3deg)"] }, { duration: dur("--dur-base"), ease: ease("--ease-hatch") });
      animate(bottom, { opacity: 0 }, { duration: dur("--dur-base"), delay: 0.55 });
      burst(egg);
      if (first) setTimeout(revealDragon, 160);
      else hopDragon(hop);
      setTimeout(() => play("chime"), 120);
    }

    toast({
      title: first ? "Hello, you!" : "Aww, she likes you!",
      text: first
        ? "That egg was a warm-up. Each pre-order drops a real heart in the big one. At 750, the figurine hatches."
        : "Each pre-order drops a real heart in the egg. At 750, she hatches.",
      action: { label: "Pre-order", attrs: { "data-preorder": "" } },
    });

    // un nouvel œuf apparaît (dans le coin après la première éclosion) : on peut recommencer
    setTimeout(() => {
      if (first) {
        stage.classList.remove("is-unhatched");
        animate(hint, { opacity: [0, 1] }, { duration: dur("--dur-base") });
      }
      progress = 0;
      render();
      top.style.transform = bottom.style.transform = "";
      top.style.opacity = bottom.style.opacity = "1";
      if (reducedMotion) {
        ringSvg.style.opacity = "1";
        state = "idle";
        return;
      }
      ringSvg.style.transform = "";
      animate(ringSvg, { opacity: [0, 1] }, { duration: dur("--dur-base") });
      animate(shell, { transform: ["translateY(30%) scale(0.3)", "translateY(0) scale(1)"], opacity: [0, 1] }, spring("pop")).then(() => {
        shell.style.transform = "";
        state = "idle";
      });
    }, 2400);
  }

  // Le dragon jaillit de l'œuf : opacité + transform uniquement
  function revealDragon() {
    if (reducedMotion) {
      animate(hop, { opacity: [0, 1] }, { duration: dur("--dur-base") });
      return;
    }
    const e = egg.getBoundingClientRect();
    const h = hop.getBoundingClientRect();
    // part du centre de l'œuf, toute petite, puis grandit en ressort
    const dx = e.left + e.width / 2 - (h.left + h.width / 2);
    const dy = e.top + e.height / 2 - (h.top + h.height);
    animate(hop, { opacity: [0, 1] }, { duration: dur("--dur-quick") });
    animate(hop, { transform: [`translate(${dx}px, ${dy}px) scale(0.15)`, "translate(0px, 0px) scale(1)"] }, spring("soft")).then(() => {
      hop.style.transform = "";
    });
  }

  // --- Entrées ---
  egg.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    egg.setPointerCapture(e.pointerId);
    start();
  });
  ["pointerup", "pointercancel", "lostpointercapture"].forEach((t) => egg.addEventListener(t, release));
  egg.addEventListener("contextmenu", (e) => e.preventDefault());
  egg.addEventListener("keydown", (e) => {
    if (e.code !== "Space" && e.key !== " ") return;
    e.preventDefault();
    if (!e.repeat) start();
  });
  egg.addEventListener("keyup", (e) => {
    if (e.code !== "Space" && e.key !== " ") return;
    e.preventDefault();
    release();
  });
  egg.addEventListener("blur", release);
  // Entrée ou clic bref : on rappelle le geste par un petit tremblement
  egg.addEventListener("click", (e) => {
    if (state !== "idle" || progress > 0.05) return;
    if (!reducedMotion) animate(shell, { transform: ["rotate(0deg)", "rotate(-8deg)", "rotate(6deg)", "rotate(-3deg)", "rotate(0deg)"] }, { duration: dur("--dur-base") });
    if (e.detail === 0) sub.textContent = "Hold Space to hatch";
  });

  render();
}

/** Cœurs qui jaillissent puis retombent (transform + opacity uniquement) */
export function burst(host, count = 16) {
  const colors = ["--c-raspberry", "--c-rose", "--c-blush", "--c-gold", "--c-cta"].map(token);
  const wrap = document.createElement("span");
  wrap.className = "burst";
  wrap.setAttribute("aria-hidden", "true");
  host.append(wrap);
  for (let i = 0; i < count; i++) {
    const h = document.createElement("span");
    h.className = "burst__heart";
    h.innerHTML = `<svg><use href="#heart"/></svg>`;
    h.style.fill = colors[i % colors.length];
    wrap.append(h);
    const a = (-Math.PI / 2) + (Math.random() - 0.5) * Math.PI * 1.4; // surtout vers le haut
    const d = 70 + Math.random() * 110;
    const x = Math.cos(a) * d;
    const y = Math.sin(a) * d;
    const s = 0.5 + Math.random() * 0.9;
    const r = (Math.random() - 0.5) * 90;
    animate(h, {
      transform: [
        "translate(0px, 0px) scale(0.2) rotate(0deg)",
        `translate(${x}px, ${y}px) scale(${s}) rotate(${r}deg)`,
        `translate(${x * 1.15}px, ${y + 70}px) scale(${s * 0.8}) rotate(${r * 1.6}deg)`,
      ],
      opacity: [1, 1, 0],
    }, { duration: dur("--dur-burst") * (1 + Math.random() * 0.35), ease: ease("--ease-out"), times: [0, 0.45, 1] });
  }
  setTimeout(() => wrap.remove(), 1700);
}

/** Petit saut joyeux du dragon : compression, envol, réception */
export function hopDragon(hop) {
  if (!hop || reducedMotion) return;
  animate(hop, {
    transform: [
      "translateY(0%) scale(1, 1)",
      "translateY(0%) scale(1.05, 0.93)",
      "translateY(-9%) scale(0.97, 1.04)",
      "translateY(0%) scale(1.03, 0.97)",
      "translateY(0%) scale(1, 1)",
    ],
  }, { duration: dur("--dur-hop"), times: [0, 0.14, 0.45, 0.78, 1], ease: ease("--ease-fill") });
}
