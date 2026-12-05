/*
 * Galería infinita de proyectos.
 * Las capturas se apilan en profundidad: al hacer scroll, la del frente sale hacia abajo,
 * las demás avanzan un lugar y, al llegar al final, la pila vuelve a empezar sin cortes.
 * Clic en la imagen = abre el proyecto en otra pestaña (los privados no tienen enlace).
 * En computadoras, un cursor circular propio dice "Ver proyecto" (o "Privado").
 */
const { gsap, reduced, whenVisible } = window.WSA;
const PROYECTOS = window.WSA_CONTENT.proyectos;

const seccion = document.querySelector(".galeria");
const escenario = seccion.querySelector(".galeria-escenario");
const pila = seccion.querySelector(".galeria-pila");
const contador = seccion.querySelector(".galeria-contador");
const cursor = seccion.querySelector(".galeria-cursor");

const TOTAL = PROYECTOS.length;
const LUGARES = 9; // capturas visibles en la pila: 8 detrás y la del frente
const FRENTE = LUGARES - 1;

const vuelta = (v) => ((v % TOTAL) + TOTAL) % TOTAL;
const mezcla = (a, b, t) => a + (b - a) * t;
// Curva que acelera hacia el frente: las de atrás quedan juntas, las de adelante se separan
const curva = (t, k) => (Math.exp(k * t) - 1) / (Math.exp(k) - 1);
// La captura grande de cada proyecto (galeria/<nombre>.webp); si no existe, se usa la de la card
const imagenGrande = (p) => p.escritorio.replace("/proyectos/", "/galeria/").replace("-escritorio.webp", ".webp");

// La altura de la sección depende de cuántos proyectos hay: cada uno avanza con 26vh de scroll
seccion.style.setProperty("--galeria-pasos", TOTAL);

/* ---------- Capturas: cada una es un enlace al proyecto (o un bloque si es privado) ---------- */
const cartas = PROYECTOS.map((p) => {
  const conEnlace = Boolean(p.url) && !p.privado;
  const el = document.createElement(conEnlace ? "a" : "div");
  el.className = "galeria-carta" + (conEnlace ? "" : " es-privado");
  el.tabIndex = -1; // solo la del frente se puede enfocar con el teclado
  el.draggable = false;
  if (conEnlace) {
    el.href = p.url;
    el.target = "_blank";
    el.rel = "noopener noreferrer";
    el.setAttribute("aria-label", `Ver proyecto: ${p.nombre} (se abre en otra pestaña)`);
  }

  const img = document.createElement("img");
  img.alt = conEnlace ? "" : `Captura de ${p.nombre}`;
  img.decoding = "async";
  img.draggable = false;
  img.width = 1200;
  img.height = 675;
  img.dataset.src = imagenGrande(p);
  img.addEventListener("error", () => img.src !== new URL(p.escritorio, location.href).href && (img.src = p.escritorio));
  el.append(img);

  if (!conEnlace) {
    const etiqueta = document.createElement("span");
    etiqueta.className = "galeria-privado";
    etiqueta.textContent = p.privado === "proyecto" ? "Proyecto privado" : "Repositorio privado";
    el.append(etiqueta);
  }
  pila.append(el);
  return { el, proyecto: p, conEnlace };
});

// Las imágenes se descargan cuando la galería se acerca a la pantalla
whenVisible(
  seccion,
  (visible) => {
    if (!visible) return;
    for (const { el } of cartas) {
      const img = el.querySelector("img[data-src]");
      if (img) {
        img.src = img.dataset.src;
        img.removeAttribute("data-src");
      }
    }
  },
  "1500px"
);

/* ---------- Medidas de la pila según la pantalla ---------- */
let ancho = 0; // ancho de la captura del frente
let altoEscenario = 0;
let arribaAtras = 0; // dónde empieza la pila (la captura más lejana)
let arribaFrente = 0; // dónde queda la captura del frente

function medir() {
  const w = escenario.clientWidth;
  const h = escenario.clientHeight;
  const movil = w < 760;
  ancho = Math.round(Math.min(w * (movil ? 0.9 : 0.58), ((h * 0.6) * 16) / 9));
  altoEscenario = h;
  arribaAtras = movil ? h * 0.24 : Math.max(96, h * 0.13);
  arribaFrente = h * (movil ? 0.86 : 0.9) - (ancho * 9) / 16;
  pila.style.setProperty("--carta-ancho", `${ancho}px`);
}

// Posición de una captura según su lugar en la pila (0 = al fondo, 8 = al frente, 8 a 9 = saliendo)
function pose(lugar) {
  if (lugar <= FRENTE) {
    const t = lugar / FRENTE;
    return {
      y: mezcla(arribaAtras, arribaFrente, curva(t, 2.6)),
      escala: mezcla(0.47, 1, curva(t, 1.6)),
      giro: 0,
      opacidad: Math.min(1, lugar), // la más lejana aparece de a poco
      lejania: 1 - t,
    };
  }
  if (lugar < FRENTE + 1) {
    // La del frente sale hacia abajo, crece y se inclina hacia quien mira
    const u = lugar - FRENTE;
    return { y: mezcla(arribaFrente, altoEscenario + 60, u), escala: mezcla(1, 1.22, u), giro: -24 * u, opacidad: 1, lejania: 0 };
  }
  return null; // esperando su turno: oculta
}

/* ---------- Scroll → recorrido de la pila ---------- */
let objetivo = 0; // posición que pide el scroll
let actual = 0; // posición suavizada que se dibuja
let mouseX = 0;
let paralaje = 0;
let anterior = 0;
let activa = null;

medir();

// Avance del scroll dentro de la sección (0 al entrar, 1 al salir), medido en vivo con su posición real.
// Toda la sección = una vuelta completa: al final la pila queda igual que al principio.
function leerScroll() {
  const caja = seccion.getBoundingClientRect();
  const recorrido = caja.height - altoEscenario;
  objetivo = recorrido > 0 ? Math.min(1, Math.max(0, -caja.top / recorrido)) * TOTAL : 0;
}

function dibujar() {
  leerScroll();
  // Cuánto tiempo pasó desde el cuadro anterior (en cuadros de 60 fps) para suavizar igual en cualquier pantalla
  const tiempo = performance.now();
  const paso = anterior ? Math.min((tiempo - anterior) / (1000 / 60), 3) : 1;
  anterior = tiempo;
  const suavizado = reduced ? 1 : 1 - Math.pow(0.84, paso);
  actual += (objetivo - actual) * suavizado;
  paralaje += (mouseX - paralaje) * suavizado;

  let delFrente = null;
  let distanciaMinima = Infinity;
  cartas.forEach((carta, i) => {
    const lugar = vuelta(FRENTE + actual - i);
    const p = pose(lugar);
    const el = carta.el;
    if (!p) {
      if (el.style.visibility !== "hidden") el.style.visibility = "hidden";
      return;
    }
    const x = reduced ? 0 : paralaje * 50 * Math.pow(p.lejania, 1.5);
    el.style.visibility = "visible";
    el.style.opacity = p.opacidad;
    el.style.zIndex = String(Math.round(lugar * 100));
    el.style.transform = `translate3d(${x}px, ${p.y}px, 0) rotateX(${p.giro}deg) scale(${p.escala})`;
    const distancia = Math.abs(lugar - FRENTE);
    if (distancia < distanciaMinima) {
      distanciaMinima = distancia;
      delFrente = carta;
    }
  });

  // La captura del frente es la única enfocable con el teclado y la que muestra el contador
  if (delFrente !== activa) {
    if (activa) activa.el.tabIndex = -1;
    activa = delFrente;
    if (activa) {
      activa.el.tabIndex = 0;
      const n = PROYECTOS.indexOf(activa.proyecto) + 1;
      contador.textContent = `${String(n).padStart(2, "0")} / ${String(TOTAL).padStart(2, "0")} · ${activa.proyecto.nombre} — ${activa.proyecto.tipo}`;
    }
  }
  moverCursor();
}

/* ---------- Cursor propio (solo con mouse) ---------- */
const conMouse = window.matchMedia("(hover: hover) and (pointer: fine)");
let raton = null;

function moverCursor() {
  if (!raton || !conMouse.matches) return cursor.classList.remove("es-visible");
  const desplazando = Math.abs(objetivo - actual) > 0.004;
  const carta = desplazando ? null : document.elementFromPoint(raton.x, raton.y)?.closest(".galeria-carta");
  cursor.classList.toggle("es-visible", Boolean(carta));
  if (carta) cursor.classList.toggle("es-privado", carta.classList.contains("es-privado"));
  cursor.style.transform = `translate3d(${raton.x}px, ${raton.y}px, 0)`;
}

escenario.addEventListener("pointermove", (e) => {
  if (e.pointerType !== "mouse") return;
  raton = { x: e.clientX, y: e.clientY };
  mouseX = (e.clientX / window.innerWidth) * 2 - 1;
});
escenario.addEventListener("pointerleave", () => {
  raton = null;
  mouseX = 0;
  cursor.classList.remove("es-visible");
});

/* ---------- Solo se anima mientras se ve ---------- */
whenVisible(seccion, (visible) => (visible ? gsap.ticker.add(dibujar) : gsap.ticker.remove(dibujar)));
dibujar();

let anchoAnterior = window.innerWidth;
window.addEventListener("resize", () => {
  // En celulares la barra del navegador cambia el alto: solo se rehace si cambia el ancho
  if (window.innerWidth === anchoAnterior) return;
  anchoAnterior = window.innerWidth;
  medir();
});
