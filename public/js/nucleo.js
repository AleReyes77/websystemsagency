/* Núcleo: scroll suave (Lenis) + GSAP compartidos por todas las secciones. */
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import Lenis from "lenis";

gsap.registerPlugin(ScrollTrigger, SplitText);

const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// En celulares, la barra del navegador cambia el alto al hacer scroll: no recalcular todo por eso
ScrollTrigger.config({ ignoreMobileResize: true });

// Imágenes con respaldo: si la principal no existe (p. ej. logo.webp todavía no guardado) usa data-fallback
document.querySelectorAll("img[data-fallback]").forEach((img) => {
  const useFallback = () => {
    if (img.dataset.fallback && img.src.indexOf(img.dataset.fallback) === -1) img.src = img.dataset.fallback;
  };
  if (img.complete && img.naturalWidth === 0) useFallback();
  else img.addEventListener("error", useFallback, { once: true });
});

let lenis = null;
if (!reduced) {
  lenis = new Lenis();
  lenis.on("scroll", ScrollTrigger.update);
  gsap.ticker.add((time) => {
    lenis.raf(time * 1000);
  });
  gsap.ticker.lagSmoothing(0);
}

// Enlaces internos (#proyectos, #contacto…) con el mismo scroll suave
document.addEventListener("click", (event) => {
  const link = event.target.closest?.('a[href^="#"]');
  if (!link || link.hasAttribute("data-abrir-cotizacion")) return;
  const id = link.getAttribute("href");
  const target = id.length > 1 && document.querySelector(id);
  if (!target) return;
  event.preventDefault();
  if (lenis) lenis.scrollTo(target, { duration: 1.6 });
  else target.scrollIntoView();
  history.replaceState(null, "", id);
});

// Ejecuta una función solo cuando un elemento está cerca de la pantalla
function whenVisible(element, onChange, rootMargin = "0px") {
  const io = new IntersectionObserver(
    (entries) => entries.forEach((entry) => onChange(entry.isIntersecting)),
    { rootMargin }
  );
  io.observe(element);
  return io;
}

window.WSA = { gsap, ScrollTrigger, SplitText, lenis, reduced, whenVisible };

// Recalcula posiciones cuando terminan de cargar fuentes e imágenes
document.fonts?.ready.then(() => ScrollTrigger.refresh());
window.addEventListener("load", () => ScrollTrigger.refresh());
