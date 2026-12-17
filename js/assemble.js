// Assemble (section pinnée) : les fragments éparpillés convergent au scroll, puis le rendu complet prend le relais,
// puis les specs apparaissent une à une. position: sticky + scroll(animation, { target, offset }) de Motion.
import { animate, scroll } from "motion";
import { CAMPAIGN } from "./config.js";
import { qs, qsa, reducedMotion } from "./utils.js";

function buildSpecs(list) {
  const f = CAMPAIGN.figurine;
  const rows = [
    [`${f.heightCm} cm`, "tall"],
    [`${f.weightG} g`, "in the hand"],
    ...f.finishes.map((x) => [x.label, "proposed finish"]),
    [f.bonus, "bonus, in the box"],
  ];
  list.replaceChildren(...rows.map(([v, l]) => {
    const li = document.createElement("li");
    li.className = "spec";
    li.innerHTML = `<span class="spec__value"></span><span class="spec__label"></span>`;
    li.firstChild.textContent = v;
    li.lastChild.textContent = l;
    return li;
  }));
}

export function initAssemble() {
  const sec = qs("[data-assemble]");
  if (!sec) return;
  buildSpecs(qs("[data-specs]", sec));
  if (reducedMotion) { sec.classList.add("is-static"); return; }

  const target = { target: sec, offset: ["start start", "end end"] };
  const out = [0.22, 1, 0.36, 1];

  // 1. convergence (0 → ~0.55), puis fondu des pièces quand le rendu arrive (0.56 → 0.66)
  qsa("[data-frag]", sec).forEach((frag, i) => {
    const cs = getComputedStyle(frag);
    const from = `translate(${cs.getPropertyValue("--sx")}, ${cs.getPropertyValue("--sy")}) rotate(${cs.getPropertyValue("--r")}) scale(1.08)`;
    const to = "translate(0%, 0%) rotate(0deg) scale(1)";
    const start = 0.04 + i * 0.035;
    const end = Math.min(0.52, 0.3 + i * 0.025);
    const anim = animate(frag, {
      transform: [from, from, to, to, to, to],
      opacity: [1, 1, 1, 1, 0, 0],
    }, { duration: 1, times: [0, start, end, 0.56, 0.66, 1], ease: ["linear", out, "linear", "linear", "linear"] });
    scroll(anim, target);
  });

  // 2. le rendu complet laisse place nette
  const render = qs("[data-assemble-render]", sec);
  scroll(animate(render, {
    opacity: [0, 0, 1, 1],
    transform: ["scale(0.97)", "scale(0.97)", "scale(1)", "scale(1)"],
  }, { duration: 1, times: [0, 0.54, 0.66, 1], ease: "linear" }), target);

  // 3. les specs, une à une
  qsa(".spec", sec).forEach((spec, i) => {
    const a = 0.66 + i * 0.055;
    scroll(animate(spec, {
      opacity: [0, 0, 1, 1],
      transform: ["translateY(18px)", "translateY(18px)", "translateY(0px)", "translateY(0px)"],
    }, { duration: 1, times: [0, a, a + 0.06, 1], ease: ["linear", out, "linear"] }), target);
  });
}
