// Play : le store de l'OS détecté passe en premier et en avant ; sur desktop, un QR code vers cette page.
import { inView } from "motion";
import { qs, finePointer } from "./utils.js";

function detectOS() {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "ios";
  if (/Android/.test(ua)) return "android";
  if (/Windows/.test(ua)) return "windows";
  return null;
}

export function initPlay() {
  const os = detectOS();
  const link = os && qs(`[data-store="${os}"]`);
  if (link) {
    link.classList.add("is-detected");
    const tag = document.createElement("span");
    tag.className = "store__yours";
    tag.textContent = "Your device";
    qs(".store__os", link).append(tag);
    const li = link.closest("li");
    li.parentElement.prepend(li);
  }

  // QR code : seulement sur un ordinateur (pointeur fin, écran large)
  const qr = qs("[data-qr]");
  if (!qr || !finePointer || innerWidth < 1024) return;
  qr.hidden = false;
  inView(qr, () => {
    import("qrcode-generator").then(({ default: qrcode }) => {
      const code = qrcode(0, "M");
      code.addData(`${location.origin}${location.pathname}#play`);
      code.make();
      const box = qs("[data-qr-code]", qr);
      box.innerHTML = code.createSvgTag({ cellSize: 4, margin: 0, scalable: true, alt: "QR code: open this page on your phone" });
    }).catch(() => { qr.hidden = true; });
  });
}
