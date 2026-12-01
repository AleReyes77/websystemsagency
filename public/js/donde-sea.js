/*
 * "Más Proyectos" (antes "Programo donde sea"): solo las cards flotantes del hyper scroll 3D,
 * ahora dentro de su propia sección y con capturas de sitios web hechos.
 */
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

const { reduced, lenis, whenVisible } = window.WSA;
const C = window.WSA_CONTENT.dondeSea;
const SITIOS = C.sitios;

const section = document.querySelector(".anywhere");
const world3D = section.querySelector(".world-3d");
const countNow = section.querySelector(".anywhere-count-now");
const srList = section.querySelector(".anywhere-list");

const Z_GAP = 800;
// Una frase cada dos cards: frase, card, card, frase, card, card…
const ITEM_COUNT = SITIOS.length + Math.ceil(SITIOS.length / 2);

// Lista accesible con los sitios (las cards 3D son decorativas para lectores de pantalla)
SITIOS.forEach((s) => {
  const li = document.createElement("li");
  li.textContent = `${s.nombre} (${s.tipo}): ${s.texto}`;
  srList.appendChild(li);
});

function buildCard(site, number) {
  const card = document.createElement("div");
  card.className = "card-3d";
  card.setAttribute("aria-hidden", "true");

  const media = document.createElement("div");
  media.className = "card-image";
  if (site.img) {
    const img = document.createElement("img");
    img.dataset.src = site.img;
    img.alt = "";
    img.decoding = "async";
    img.width = 960;
    img.height = 470;
    media.appendChild(img);
  } else {
    media.classList.add("card-image--pendiente");
    const note = document.createElement("span");
    note.textContent = "captura en camino";
    media.append(note);
  }

  const tag = document.createElement("span");
  tag.className = "card-tag";
  tag.textContent = `${String(number).padStart(2, "0")} · ${site.tipo}`;

  const title = document.createElement("h3");
  title.className = "card-title";
  title.textContent = site.nombre;

  const desc = document.createElement("p");
  desc.className = "card-desc";
  desc.textContent = site.texto;

  const tech = document.createElement("div");
  tech.className = "card-tech";
  site.etiquetas.forEach((t) => {
    const badge = document.createElement("span");
    badge.className = "tech-badge";
    badge.textContent = t;
    tech.appendChild(badge);
  });

  card.append(media, tag, title, desc, tech);
  return card;
}

let items3D = [];

function initHyper3D() {
  world3D.innerHTML = "";
  items3D = [];
  let cardIndex = 0;
  const radius = Math.min(window.innerWidth * 0.6, 900);

  for (let i = 0; i < ITEM_COUNT; i++) {
    const isText = i % 3 === 0;
    const el = document.createElement("div");
    el.className = "item-3d";
    let site = null;

    if (isText) {
      const textEl = document.createElement("div");
      textEl.className = "text-3d";
      textEl.textContent = C.frases[(i / 3) % C.frases.length];
      textEl.setAttribute("aria-hidden", "true");
      el.appendChild(textEl);
    } else {
      const index = cardIndex % SITIOS.length;
      site = SITIOS[index];
      el.appendChild(buildCard(site, index + 1));
      cardIndex++;
    }

    // Las cards se alternan a izquierda y derecha para no tapar el centro
    const angle = (i / ITEM_COUNT) * Math.PI * 2;
    const side = cardIndex % 2 === 0 ? 1 : -1;
    const x = isText ? 0 : side * radius * (0.45 + Math.random() * 0.25);
    const y = isText ? 0 : Math.sin(angle) * radius * 0.18 + (Math.random() - 0.5) * 120;
    const rotZ = isText ? 0 : (Math.random() - 0.5) * 24;

    world3D.appendChild(el);
    items3D.push({ el, x, y, rotZ, baseZ: -i * Z_GAP - 400 - Math.random() * 200, site, lastAlpha: -1 });
  }
}

function loadImages() {
  section.querySelectorAll("img[data-src]").forEach((img) => {
    img.src = img.dataset.src;
    img.removeAttribute("data-src");
  });
}

initHyper3D();

// Carga las capturas cuando la sección se acerca
whenVisible(section, (visible) => visible && loadImages(), "1200px");

const trigger = ScrollTrigger.create({ trigger: section, start: "top top", end: "bottom bottom" });
const TRAVEL = ITEM_COUNT * Z_GAP + 1200;

let mouseX = 0;
let mouseY = 0;
section.addEventListener("pointermove", (e) => {
  mouseX = e.clientX / window.innerWidth - 0.5;
  mouseY = e.clientY / window.innerHeight - 0.5;
});

let tiltX = 0;
let tiltY = 0;
let lastSite = null;

function updateHyper3D() {
  const velocity = lenis ? lenis.velocity : 0;
  tiltX += (velocity * 0.05 + mouseY * 6 - tiltX) * 0.08;
  tiltY += (velocity * 0.03 + mouseX * 8 - tiltY) * 0.08;
  world3D.style.transform = `translate(-50%, -50%) rotateX(${-tiltX}deg) rotateY(${tiltY}deg)`;

  const currentDist = trigger.progress * TRAVEL;
  const now = performance.now();
  let closest = null;
  let closestZ = -Infinity;

  items3D.forEach((item) => {
    const z = item.baseZ + currentDist;

    let alpha = 1;
    const farDistance = -3000;
    const nearDistance = 700;
    if (z < farDistance) alpha = 0;
    else if (z < farDistance + 1500) alpha = (z - farDistance) / 1500;
    else if (z > nearDistance) alpha = 1 - (z - nearDistance) / 500;
    alpha = Math.round(Math.max(0, Math.min(1, alpha)) * 100) / 100;

    // Solo toca el DOM cuando algo cambió
    if (alpha !== item.lastAlpha) {
      item.el.style.opacity = alpha;
      if ((alpha > 0) !== (item.lastAlpha > 0)) item.el.style.visibility = alpha > 0 ? "visible" : "hidden";
      item.el.style.pointerEvents = alpha > 0.6 ? "auto" : "none";
      item.lastAlpha = alpha;
    }

    if (alpha > 0) {
      const floatRot = reduced ? 0 : Math.sin(now * 0.001 + item.baseZ) * 4;
      const floatY = reduced ? 0 : Math.sin(now * 0.002 + item.baseZ) * 16;
      item.el.style.transform = `translate3d(${item.x}px, ${item.y + floatY}px, ${z}px) rotateZ(${item.rotZ + floatRot}deg)`;
    }

    if (item.site && z < nearDistance && z > closestZ) {
      closestZ = z;
      closest = item.site;
    }
  });

  if (closest && closest !== lastSite) {
    lastSite = closest;
    countNow.textContent = `${SITIOS.indexOf(closest) + 1} de ${SITIOS.length}: ${closest.nombre}`;
  }
}

updateHyper3D();
whenVisible(section, (visible) => (visible ? gsap.ticker.add(updateHyper3D) : gsap.ticker.remove(updateHyper3D)));

let resizeTimer;
let lastWidth = window.innerWidth;
window.addEventListener("resize", () => {
  // En celulares la barra del navegador cambia el alto: solo se rehace si cambia el ancho
  if (window.innerWidth === lastWidth) return;
  lastWidth = window.innerWidth;
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    initHyper3D();
    loadImages();
    updateHyper3D();
  }, 200);
});
