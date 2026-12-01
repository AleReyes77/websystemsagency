/*
 * Spotlight (tu código): la tira de imágenes sigue al cursor y el texto
 * se levanta a su paso. En pantallas táctiles la tira baja con el scroll.
 */
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";

const { reduced, whenVisible } = window.WSA;

const spotlightSection = document.querySelector(".spotlight");
const marqueeStrip = spotlightSection.querySelector(".spotlight-marquee");
const marqueeTrack = spotlightSection.querySelector(".spotlight-marquee-track");

const config = {
  marqueeScrollSpeed: 100,
  stripFollowEase: 0.05,
  stripEdgeInset: 215, // un poco más abajo que el original para dejar libre la barra fija y los enlaces
  contentRiseRate: 0.85,
  risenTopGap: 100,
  liftHeadStart: 125,
  wakeStrength: 2.5,
  wakeReach: 125,
  lineSettleEase: 0.09,
};

let stripBaseTop = 0;
let stripHeight = 0;
let sectionHeight = 0;
let stripRestCenterY = 0;
let contentTopAtRest = 0;
let stripTargetY = 0;
let stripCurrentY = 0;
let stripPrevY = 0;
let hasPointerMoved = false;
let textLines = [];

function measureGeometry() {
  sectionHeight = spotlightSection.getBoundingClientRect().height;
  stripBaseTop = marqueeStrip.offsetTop;
  stripHeight = marqueeStrip.offsetHeight;
  stripRestCenterY = config.stripEdgeInset;
  let blockTop = Infinity;
  textLines.forEach((line) => {
    let y = 0;
    let node = line.el;
    while (node && node !== spotlightSection) {
      y += node.offsetTop;
      node = node.offsetParent;
    }
    line.restCenterY = y + line.el.offsetHeight / 2;
    blockTop = Math.min(blockTop, line.restCenterY - line.el.offsetHeight / 2);
  });
  contentTopAtRest = isFinite(blockTop) ? blockTop : sectionHeight * 0.4;
  if (!hasPointerMoved) {
    const restY = config.stripEdgeInset - stripBaseTop - stripHeight / 2;
    stripTargetY = restY;
    stripCurrentY = restY;
    stripPrevY = restY;
  }
}

function start() {
  // Marquee infinito
  const sourceItems = Array.from(marqueeTrack.children);
  const oneSetWidth = sourceItems.reduce((sum, item) => sum + item.offsetWidth, 0);
  const setsNeeded = Math.ceil(window.innerWidth / oneSetWidth) + 1;
  for (let copy = 0; copy < setsNeeded; copy++) {
    sourceItems.forEach((item) => marqueeTrack.appendChild(item.cloneNode(true)));
  }
  const marquee = gsap.to(marqueeTrack, {
    x: `-=${oneSetWidth}`,
    duration: oneSetWidth / config.marqueeScrollSpeed,
    ease: "none",
    repeat: -1,
    paused: true,
    modifiers: { x: (x) => `${gsap.utils.wrap(-oneSetWidth, 0, parseFloat(x))}px` },
  });

  const splitTargets = gsap.utils.toArray(
    ".spotlight-content-wrapper .spotlight-title, .spotlight-content-wrapper h3, .spotlight-copy p"
  );
  splitTargets.forEach((element) => {
    SplitText.create(element, {
      type: "lines",
      linesClass: "line",
      autoSplit: true,
      onSplit(instance) {
        textLines = textLines.filter((line) => line.source !== element);
        instance.lines.forEach((lineEl) => {
          textLines.push({ el: lineEl, restCenterY: 0, currentY: 0, source: element });
        });
        measureGeometry();
      },
    });
  });

  window.addEventListener("resize", measureGeometry);
  measureGeometry();

  function setTargetFromY(cursorY) {
    const wantedY = cursorY - stripBaseTop - stripHeight / 2;
    const highestY = config.stripEdgeInset - stripBaseTop - stripHeight / 2;
    const lowestY = sectionHeight - config.stripEdgeInset - stripBaseTop - stripHeight / 2;
    stripTargetY = gsap.utils.clamp(highestY, lowestY, wantedY);
  }

  spotlightSection.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse") return;
    hasPointerMoved = true;
    const bounds = spotlightSection.getBoundingClientRect();
    setTargetFromY(event.clientY - bounds.top);
  });

  // En celulares y tablets: la tira acompaña el scroll
  if (window.matchMedia("(hover: none)").matches) {
    ScrollTrigger.create({
      trigger: spotlightSection,
      start: "top 60%",
      end: "bottom bottom",
      onUpdate: (self) => {
        hasPointerMoved = true;
        const top = config.stripEdgeInset;
        const bottom = sectionHeight - config.stripEdgeInset;
        setTargetFromY(top + (bottom - top) * self.progress);
      },
    });
  }

  function tick() {
    stripCurrentY += (stripTargetY - stripCurrentY) * config.stripFollowEase;
    gsap.set(marqueeStrip, { y: stripCurrentY });
    const stripCenterY = stripBaseTop + stripCurrentY + stripHeight / 2;
    const stripVelocityY = stripCurrentY - stripPrevY;
    stripPrevY = stripCurrentY;
    const descentBelowRest = Math.max(0, stripCenterY - stripRestCenterY);
    const maxRise = Math.max(0, contentTopAtRest - config.risenTopGap);
    const contentRise = -Math.min(descentBelowRest * config.contentRiseRate, maxRise);
    textLines.forEach((line) => {
      const gapToStrip = line.restCenterY - stripCenterY;
      const reachedLine = stripCenterY + config.liftHeadStart >= line.restCenterY;
      const wakeInfluence = Math.exp(-(gapToStrip * gapToStrip) / (2 * config.wakeReach * config.wakeReach));
      const wakeOffset = stripVelocityY * wakeInfluence * config.wakeStrength;
      const lineTarget = (reachedLine ? contentRise : 0) + wakeOffset;
      line.currentY += (lineTarget - line.currentY) * config.lineSettleEase;
      gsap.set(line.el, { y: line.currentY });
    });
  }

  whenVisible(spotlightSection, (visible) => {
    if (visible) {
      measureGeometry();
      if (!reduced) marquee.resume();
      gsap.ticker.add(tick);
    } else {
      marquee.pause();
      gsap.ticker.remove(tick);
    }
  });
}

// Espera las fuentes para medir bien las líneas (los ítems del marquee tienen ancho fijo)
document.fonts.ready.then(start);
