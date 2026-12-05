/*
 * Hero: primero el zoom hacia tu retrato de partículas (tu código 1, ver js/retrato.js) con el título
 * "We create the systems of the future", y al terminar el "slit reveal" (tu código 2),
 * todo en un solo pin.
 */
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";

const { reduced } = window.WSA;

const hero = document.querySelector(".hero");
const intro = hero.querySelector(".intro");
const introFrame = intro.querySelector(".intro-frame");
const introImg = intro.querySelector(".intro-img");
const introTitle = intro.querySelector(".intro-title");
const introCue = intro.querySelector(".intro-cue");
const fgImage = hero.querySelector(".hero-fg-img img");
const strip = document.querySelector(".site-strip");

const fgContent = hero.querySelector(".hero-fg-content");
const fgOverlayDark = hero.querySelector(".hero-fg-overlay-dark");
const fgOverlayAccent = hero.querySelector(".hero-fg-overlay");
const bgCopyLeft = hero.querySelectorAll(".hero-bg-content-copy")[0];
const bgCopyRight = hero.querySelectorAll(".hero-bg-content-copy")[1];
const outroImgTop = hero.querySelectorAll(".hero-outro-img")[0];
const outroImgBottom = hero.querySelectorAll(".hero-outro-img")[1];

/* ---------- Encuadre de la foto de la intro ----------
   La foto se ajusta al alto de la pantalla y se centra en el punto de zoom
   (data-focus-x / data-focus-y), para no estirarla ni pixelarla. Las partículas de js/retrato.js
   se dibujan justo donde queda la foto. */
let lastLayout = "";
function layoutIntro() {
  const W = hero.clientWidth;
  const H = hero.clientHeight;
  const key = `${W}x${H}`;
  if (key === lastLayout) return;
  lastLayout = key;
  const w = introImg.naturalWidth || +introImg.getAttribute("width");
  const h = introImg.naturalHeight || +introImg.getAttribute("height");
  const fx = parseFloat(introImg.dataset.focusX) || 0.5;
  const fy = parseFloat(introImg.dataset.focusY) || 0.5;
  const rw = w * (H / h);
  let left;
  if (rw >= W) {
    left = gsap.utils.clamp(W - rw, 0, W / 2 - fx * rw);
    intro.classList.remove("is-contained");
  } else {
    // En pantallas anchas el retrato va un poco a la derecha para dejarle espacio al título
    left = W >= 900 ? gsap.utils.clamp((W - rw) / 2, W - rw, W * 0.6 - rw / 2) : (W - rw) / 2;
    intro.classList.add("is-contained");
  }
  const focoX = left + fx * rw;
  const focoY = fy * H;
  gsap.set(introImg, { width: rw, height: H, left });
  gsap.set(introFrame, { transformOrigin: `${focoX}px ${focoY}px` });
  // El zoom entra directo a la cara (el punto de fuga es el mismo) y el brillo del fondo va detrás de ella
  gsap.set(intro, { perspectiveOrigin: `${focoX}px ${focoY}px` });
  intro.style.setProperty("--foco-x", `${focoX}px`);
  intro.style.setProperty("--foco-y", `${focoY}px`);
}

if (introImg.complete) layoutIntro();
else introImg.addEventListener("load", layoutIntro, { once: true });
window.addEventListener("resize", layoutIntro);

/* ---------- Si la persona prefiere menos movimiento: hero estático ---------- */
if (reduced) {
  intro.remove();
} else {
  /* Entrada del título al cargar (líneas que suben dentro de su máscara) */
  let titleSplit = null;
  document.fonts.ready.then(() => {
    titleSplit = SplitText.create(introTitle, { type: "lines", mask: "lines", linesClass: "line" });
    gsap.from(titleSplit.lines, { yPercent: 105, duration: 1.1, stagger: 0.09, ease: "power4.out", delay: 0.15 });
  });

  /* Zoom de la intro (mismos valores de tu código: scale 2, z 350, power1.inOut).
     El título sube y se desvanece junto con la foto. */
  const introTl = gsap
    .timeline({ paused: true })
    .to(introFrame, { scale: 2, z: 350, ease: "power1.inOut", duration: 1 })
    .to(fgImage, { scale: 1.1, transformOrigin: "center center", ease: "power1.inOut", duration: 1 }, "<")
    .to(introCue, { autoAlpha: 0, duration: 0.12 }, 0)
    .to(introTitle, { yPercent: -35, scale: 1.06, transformOrigin: "left bottom", ease: "power1.in", duration: 0.6 }, 0.1)
    .to(introTitle, { autoAlpha: 0, ease: "power1.in", duration: 0.45 }, 0.45)
    .to(intro, { autoAlpha: 0, ease: "power1.in", duration: 0.35 }, 0.65);

  /* Líneas del texto final (SplitText con máscara), cuando ya cargó la fuente */
  let outroHeaderSplit = null;
  document.fonts.ready.then(() => {
    outroHeaderSplit = SplitText.create(".hero-outro-header h3", {
      type: "lines",
      mask: "lines",
      linesClass: "line",
    });
    gsap.set(outroHeaderSplit.lines, { y: "100%" });
  });

  let areOutroLinesRevealed = false;
  let lastIntro = -1;
  let lastSlit = -1;

  // Duración en pantallas: 1.5 para la intro + 5 para el slit reveal
  const INTRO = 1.5;
  const SLIT = 5;
  const introShare = INTRO / (INTRO + SLIT);

  function updateSlit(scrollProgress) {
    const phase1Progress = gsap.utils.clamp(0, 1, scrollProgress / 0.25);
    const slitLeftEdge = gsap.utils.interpolate(0, 48, phase1Progress);
    const slitRightEdge = gsap.utils.interpolate(100, 52, phase1Progress);
    const phase2Progress = gsap.utils.clamp(0, 1, (scrollProgress - 0.25) / 0.2);
    const phase3Progress = gsap.utils.clamp(0, 1, (scrollProgress - 0.45) / 0.2);

    // Un solo set por elemento y por cuadro
    gsap.set(fgContent, {
      clipPath: `polygon(${slitLeftEdge}% 0%, ${slitRightEdge}% 0%, ${slitRightEdge}% 100%, ${slitLeftEdge}% 100%)`,
      rotate: gsap.utils.interpolate(0, 65, phase2Progress),
      scale: gsap.utils.interpolate(1, 0, phase3Progress),
    });
    gsap.set(fgOverlayDark, { opacity: phase1Progress });
    gsap.set(bgCopyLeft, { x: `${gsap.utils.interpolate(0, 100, phase3Progress)}%` });
    gsap.set(bgCopyRight, { x: `${gsap.utils.interpolate(0, -100, phase3Progress)}%` });

    const phase3OverlayProgress = gsap.utils.clamp(0, 1, (scrollProgress - 0.45) / 0.05);
    gsap.set(fgOverlayAccent, { opacity: phase3OverlayProgress });

    const phase4Progress = gsap.utils.clamp(0, 1, (scrollProgress - 0.65) / 0.2);
    const topImgBottomEdge = gsap.utils.interpolate(0, 100, phase4Progress);
    gsap.set(outroImgTop, {
      clipPath: `polygon(0% 0%, 100% 0%, 100% ${topImgBottomEdge}%, 0% ${topImgBottomEdge}%)`,
    });
    const bottomImgTopEdge = gsap.utils.interpolate(100, 0, phase4Progress);
    gsap.set(outroImgBottom, {
      clipPath: `polygon(0% ${bottomImgTopEdge}%, 100% ${bottomImgTopEdge}%, 100% 100%, 0% 100%)`,
    });

    if (!outroHeaderSplit) return;
    if (scrollProgress >= 0.9 && !areOutroLinesRevealed) {
      areOutroLinesRevealed = true;
      gsap.to(outroHeaderSplit.lines, { y: "0%", duration: 0.75, stagger: 0.1, ease: "power3.out" });
    } else if (scrollProgress < 0.9 && areOutroLinesRevealed) {
      areOutroLinesRevealed = false;
      gsap.to(outroHeaderSplit.lines, { y: "100%", duration: 0.25, stagger: -0.05, ease: "power3.out" });
    }
  }

  ScrollTrigger.create({
    trigger: hero,
    start: "top top",
    end: () => `+=${window.innerHeight * (INTRO + SLIT)}px`,
    pin: true,
    pinSpacing: true,
    invalidateOnRefresh: true,
    onLeave: () => strip.classList.add("is-hidden"),
    onEnterBack: () => strip.classList.remove("is-hidden"),
    onUpdate: (self) => {
      const p = self.progress;

      // Solo recalcula lo que cambió: durante la intro el slit no se toca y viceversa
      const introProgress = gsap.utils.clamp(0, 1, p / introShare);
      if (introProgress !== lastIntro) {
        lastIntro = introProgress;
        introTl.progress(introProgress);
        // El retrato de partículas se deshace con este mismo avance
        intro.dispatchEvent(new CustomEvent("intro:progreso", { detail: introProgress }));
      }

      const slitProgress = gsap.utils.clamp(0, 1, (p - introShare) / (1 - introShare));
      if (slitProgress !== lastSlit) {
        lastSlit = slitProgress;
        updateSlit(slitProgress);
      }
    },
  });
}
