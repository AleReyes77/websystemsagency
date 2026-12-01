/*
 * Sección de proyectos:
 *  1. Páginas isométricas que entran y salen (tu código 3) con capturas de tus proyectos.
 *  2. Lista de proyectos.
 *  3. Efecto de tipeo con glitch (tu código 4).
 *  4. Fondo de fichas que giran (tu código 6) con tecnología de un lado y beneficio del otro.
 *  5. Figuras de programación transparentes flotando (tu código 5).
 */
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

const { reduced, whenVisible } = window.WSA;
const C = window.WSA_CONTENT;

const section = document.querySelector(".work");
const stage = section.querySelector(".work-stage");
const pagesContainer = section.querySelector(".animation-pages-container");

/* =====================================================================
   1. Páginas isométricas: primero el "wireframe" de cajas, luego la captura
   ===================================================================== */
let projectIndex = 0;

function nextProject() {
  const project = C.proyectos[projectIndex % C.proyectos.length];
  projectIndex++;
  return project;
}

function buildPage(initial) {
  const project = nextProject();
  const page = document.createElement("div");
  page.className = "animation-parts-page" + (initial ? " initial-load" : "");

  const boxes = [];
  for (let i = 1; i <= 4; i++) {
    const box = document.createElement("div");
    box.className = `box box${i}`;
    page.appendChild(box);
    boxes.push(box);
  }

  const figure = document.createElement("figure");
  figure.className = "page-shot";
  const img = document.createElement("img");
  img.src = project.pagina;
  img.alt = "";
  img.decoding = "async";
  const caption = document.createElement("figcaption");
  const name = document.createElement("strong");
  name.textContent = project.nombre;
  const type = document.createElement("span");
  type.textContent = project.tipo;
  caption.append(name, type);
  figure.append(img, caption);
  page.appendChild(figure);

  if (!initial) {
    const heights = randomHeights();
    const widths = randomWidths();
    boxes.forEach((box, i) => {
      box.style.height = heights[i] + "%";
      box.style.width = widths[i] + "%";
    });
  }
  return page;
}

function removeFirstItem() {
  pagesContainer.querySelectorAll(".animation-parts-page.removing").forEach((p) => p.remove());
  pagesContainer.querySelector(".animation-parts-page")?.classList.add("removing");
}

function addNewItem() {
  pagesContainer.appendChild(buildPage(false));
}

function randomHeights() {
  // 4 números que suman 90 (igual que tu código)
  const heights = [];
  let total = 0;
  for (let i = 0; i < 4; i++) {
    let randomHeight = rand10(10, 50);
    if (total + randomHeight > 90 - i * 10) randomHeight = 10;
    if (i === 0) randomHeight = rand10(10, 20);
    if (i === 3) randomHeight = 90 - total;
    total += randomHeight;
    heights.push(randomHeight);
  }
  return heights;
}

function randomWidths() {
  return Array.from({ length: 4 }, () => rand10(50, 90));
}

function rand10(min, max) {
  return Math.round((Math.random() * (max - min) + min) / 10) * 10;
}

for (let i = 0; i < 3; i++) pagesContainer.appendChild(buildPage(true));

if (!reduced) {
  let timer = null;
  let started = false;
  const tick = () => {
    addNewItem();
    removeFirstItem();
  };
  whenVisible(stage, (visible) => {
    if (visible && !timer) {
      if (!started) {
        started = true;
        tick();
      }
      timer = setInterval(tick, 2500);
    } else if (!visible && timer) {
      clearInterval(timer);
      timer = null;
    }
  });
}

/* =====================================================================
   2. Lista de proyectos
   ===================================================================== */
const list = section.querySelector(".work-items");
C.proyectos.forEach((project) => {
  const li = document.createElement("li");
  li.className = "work-item";

  const shot = document.createElement("div");
  shot.className = "work-item-shot";
  const img = document.createElement("img");
  img.src = project.escritorio;
  img.alt = `Captura de ${project.nombre}`;
  img.loading = "lazy";
  img.decoding = "async";
  img.width = 768;
  img.height = 432;
  shot.appendChild(img);

  const body = document.createElement("div");
  body.className = "work-item-body";
  const title = document.createElement("h3");
  title.textContent = project.nombre;
  const type = document.createElement("p");
  type.className = "work-item-type";
  type.textContent = project.tipo;
  const desc = document.createElement("p");
  desc.className = "work-item-desc";
  desc.textContent = project.descripcion;
  const stack = document.createElement("ul");
  stack.className = "work-item-stack";
  stack.setAttribute("aria-label", "Tecnologías");
  project.stack.forEach((tech) => {
    const t = document.createElement("li");
    t.textContent = tech;
    stack.appendChild(t);
  });
  body.append(title, type, desc, stack);

  // "Ver proyecto" lleva al sitio publicado o al repositorio; si es privado, solo se indica
  if (project.privado) {
    const badge = document.createElement("p");
    badge.className = "work-item-privado";
    badge.textContent = project.privado === "proyecto" ? "Proyecto privado" : "Repositorio privado";
    body.appendChild(badge);
  } else if (project.url) {
    const link = document.createElement("a");
    link.className = "work-item-link";
    link.href = project.url;
    link.target = "_blank";
    link.rel = "noopener";
    link.textContent = "Ver proyecto";
    link.setAttribute("aria-label", `Ver proyecto: ${project.nombre} (se abre en otra pestaña)`);
    body.appendChild(link);
  }

  li.append(shot, body);
  list.appendChild(li);
});

/* =====================================================================
   3. Efecto de tipeo con glitch (tu código, ahora se activa al verse en pantalla)
   ===================================================================== */
function applyTypingEffect(header, defaultTypingSpeed = 35) {
  const isGlitchy = header.hasAttribute("data-glitch-cycles") || header.hasAttribute("data-glitch-chance");
  const preserveLayout = header.hasAttribute("data-preserve-layout");

  const defaultSymbols = "!<>-_\\/[]{}—=+*^?#_@";
  const glitchSymbolsStart = header.getAttribute("data-glitch-symbols-start") || defaultSymbols;
  const glitchSymbolsEnd = header.getAttribute("data-glitch-symbols-end") || defaultSymbols;
  const glitchSymbolsVariance = parseFloat(header.getAttribute("data-glitch-symbols-variance")) || 1;

  const customGlitchCycles = parseInt(header.getAttribute("data-glitch-cycles"), 10);
  const customGlitchInterval = parseInt(header.getAttribute("data-glitch-interval"), 10) || 35;
  const typingSpeed = parseInt(header.getAttribute("data-typing-speed"), 10) || defaultTypingSpeed;
  const glitchChance = parseFloat(header.getAttribute("data-glitch-chance")) || 0.4;

  const fullText = header.textContent;
  header.textContent = "";
  header.removeAttribute("data-typing-pending");

  // Texto para lectores de pantalla
  const srText = document.createElement("span");
  srText.className = "visually-hidden";
  srText.textContent = fullText;
  header.appendChild(srText);

  if (preserveLayout) {
    if (window.getComputedStyle(header).position === "static") header.style.position = "relative";
    const placeholderWrapper = document.createElement("span");
    placeholderWrapper.setAttribute("aria-hidden", "true");
    placeholderWrapper.style.visibility = "hidden";
    placeholderWrapper.style.pointerEvents = "none";
    placeholderWrapper.textContent = fullText;
    header.appendChild(placeholderWrapper);
  }

  const animationWrapper = document.createElement("span");
  animationWrapper.setAttribute("aria-hidden", "true");
  if (preserveLayout) {
    Object.assign(animationWrapper.style, { position: "absolute", top: "0", left: "0", width: "100%", height: "100%" });
  }
  header.appendChild(animationWrapper);

  const charSpans = fullText.split("").map((char) => {
    const span = document.createElement("span");
    span.textContent = char;
    span.className = "type-char";
    animationWrapper.appendChild(span);
    return span;
  });

  const caret = document.createElement("span");
  caret.className = "typing-caret";
  if (charSpans.length > 0) animationWrapper.insertBefore(caret, charSpans[0]);
  else animationWrapper.appendChild(caret);

  let i = 0;
  function typeNext() {
    if (i < charSpans.length) {
      const currentSpan = charSpans[i];
      animationWrapper.insertBefore(caret, currentSpan.nextSibling);
      currentSpan.classList.add("visible");

      if (isGlitchy && currentSpan.textContent !== " " && Math.random() < glitchChance) {
        const originalChar = currentSpan.textContent;
        let glitchCycles = 0;
        const maxCycles = !isNaN(customGlitchCycles) ? customGlitchCycles : Math.floor(Math.random() * 3) + 2;
        const glitchInterval = setInterval(() => {
          const progress = glitchCycles / maxCycles;
          const activeSymbols = Math.random() * glitchSymbolsVariance < progress ? glitchSymbolsEnd : glitchSymbolsStart;
          currentSpan.textContent = activeSymbols[Math.floor(Math.random() * activeSymbols.length)];
          glitchCycles++;
          if (glitchCycles >= maxCycles) {
            clearInterval(glitchInterval);
            currentSpan.textContent = originalChar;
          }
        }, customGlitchInterval);
      }
      i++;
      setTimeout(typeNext, typingSpeed);
    } else {
      setTimeout(() => caret.remove(), 1200);
    }
  }
  setTimeout(typeNext, typingSpeed);
}

if (!reduced) {
  section.querySelectorAll(".typed").forEach((el) => {
    el.setAttribute("data-typing-pending", "");
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          io.disconnect();
          applyTypingEffect(el, 35);
        }
      },
      { threshold: 0.6 }
    );
    io.observe(el);
  });
}

whenVisible(stage, (visible) => visible && stage.classList.add("is-inview"));

// Las figuras 3D se atenúan sobre la lista de proyectos para que el texto se lea
gsap
  .timeline({
    scrollTrigger: { trigger: section.querySelector(".work-list"), start: "top 85%", end: "bottom 15%", scrub: true },
  })
  .to(section.querySelector(".work-sticky--fx"), { opacity: 0.22, ease: "none", duration: 0.2 })
  .to(section.querySelector(".work-sticky--fx"), { opacity: 0.22, ease: "none", duration: 0.6 })
  .to(section.querySelector(".work-sticky--fx"), { opacity: 0.7, ease: "none", duration: 0.2 });

// La sombra sobre las fichas se aclara al llegar al texto final para que se lean
gsap.to(section.querySelector(".work-shade"), {
  opacity: 0.15,
  ease: "none",
  scrollTrigger: { trigger: section.querySelector(".work-manifest"), start: "top bottom", end: "center center", scrub: true },
});

/* =====================================================================
   4. Fondo: fichas que giran (tu código 6, actualizado a Three.js moderno)
   ===================================================================== */
const DEG = Math.PI / 180;

async function initTiles() {
  const canvas = section.querySelector(".tiles-canvas");
  const THREE = await import("three");
  await Promise.all([
    document.fonts.load('500 40px "Geist Mono"'),
    document.fonts.load('500 40px "PP Neue Montreal"'),
  ]).catch(() => {});

  const CUBE_SIZE = 100;
  const GRID = 6;
  const TOTAL_CUBES = GRID * GRID;
  const WALL_SIZE = GRID * CUBE_SIZE;
  const HALF_WALL_SIZE = WALL_SIZE / 2;
  const TILT_X = -55 * DEG;
  const TURN_Z = -45 * DEG;
  const TEXT_STRETCH = 1 / Math.cos(55 * DEG) * 0.85; // compensa la inclinación para que el texto se lea
  const BG = 0x15171a;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(BG, 1);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(BG, 900, 2600);
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 10000);
  const group = new THREE.Group();

  // Caja (el "hueco" donde giran las fichas)
  const wallMat = new THREE.MeshLambertMaterial({ color: 0x0c0d10, side: THREE.DoubleSide });
  const wallGeom = new THREE.PlaneGeometry(WALL_SIZE, WALL_SIZE);
  const walls = [
    { p: [0, HALF_WALL_SIZE, -HALF_WALL_SIZE], r: [90, 0, 0] },
    { p: [HALF_WALL_SIZE, 0, -HALF_WALL_SIZE], r: [0, -90, 0] },
    { p: [0, -HALF_WALL_SIZE, -HALF_WALL_SIZE], r: [-90, 0, 0] },
    { p: [-HALF_WALL_SIZE, 0, -HALF_WALL_SIZE], r: [0, 90, 0] },
    { p: [0, 0, -WALL_SIZE], r: [0, 0, 0] },
  ];
  walls.forEach(({ p, r }) => {
    const wall = new THREE.Mesh(wallGeom, wallMat);
    wall.position.set(...p);
    wall.rotation.set(r[0] * DEG, r[1] * DEG, r[2] * DEG);
    wall.receiveShadow = true;
    group.add(wall);
  });

  // Piso alrededor del hueco
  const floorMat = new THREE.MeshLambertMaterial({ color: 0x24282e });
  const BIG = 12000;
  const strip = (BIG - WALL_SIZE) / 2;
  [
    { w: BIG, h: strip, x: 0, y: HALF_WALL_SIZE + strip / 2 },
    { w: BIG, h: strip, x: 0, y: -HALF_WALL_SIZE - strip / 2 },
    { w: strip, h: WALL_SIZE, x: HALF_WALL_SIZE + strip / 2, y: 0 },
    { w: strip, h: WALL_SIZE, x: -HALF_WALL_SIZE - strip / 2, y: 0 },
  ].forEach(({ w, h, x, y }) => {
    const tile = new THREE.Mesh(new THREE.PlaneGeometry(w, h), floorMat);
    tile.position.set(x, y, 0);
    tile.receiveShadow = true;
    group.add(tile);
  });

  // Texturas de cada cara
  const anisotropy = renderer.capabilities.getMaxAnisotropy();
  function labelTexture({ text, bg, fg, accent, font, weight, extraRotation, prompt }) {
    const S = 256;
    const c = document.createElement("canvas");
    c.width = c.height = S;
    const ctx = c.getContext("2d");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, S, S);
    ctx.strokeStyle = accent;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 3;
    ctx.strokeRect(9, 9, S - 18, S - 18);
    ctx.globalAlpha = 1;

    ctx.save();
    ctx.translate(S / 2, S / 2);
    ctx.rotate(TURN_Z + extraRotation);
    ctx.scale(1, TEXT_STRETCH);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = fg;

    // Divide en líneas cortas y ajusta el tamaño para que quepa en la diagonal
    const words = text.split(" ");
    const lines = [];
    words.forEach((word) => {
      const last = lines[lines.length - 1];
      if (last && (last + " " + word).length <= 12) lines[lines.length - 1] = last + " " + word;
      else lines.push(word);
    });
    const maxWidth = S * 0.74;
    let size = 46;
    const setFont = () => (ctx.font = `${weight} ${size}px ${font}`);
    setFont();
    while (size > 14 && Math.max(...lines.map((l) => ctx.measureText(l).width)) > maxWidth) {
      size -= 2;
      setFont();
    }
    const lineHeight = size * 1.05;
    const totalHeight = lineHeight * lines.length;
    if (prompt) {
      ctx.fillStyle = accent;
      ctx.font = `500 ${Math.round(size * 0.6)}px "Geist Mono", monospace`;
      ctx.fillText(prompt, 0, -totalHeight / 2 - size * 0.55);
      setFont();
      ctx.fillStyle = fg;
    }
    lines.forEach((line, i) => {
      ctx.fillText(line, 0, -totalHeight / 2 + lineHeight * (i + 0.5));
    });
    ctx.restore();

    const texture = new THREE.CanvasTexture(c);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = anisotropy;
    return texture;
  }

  const sideMat = new THREE.MeshLambertMaterial({ color: 0x3b7bff });
  const tileGeom = new THREE.BoxGeometry(CUBE_SIZE - 4, CUBE_SIZE - 4, 4);
  const tiles = [];
  const tweens = [];
  let row = 0;
  let col = 0;

  for (let i = 0; i < TOTAL_CUBES; i++) {
    const ficha = C.fichas[i % C.fichas.length];
    const axis = Math.random() < 0.5 ? "x" : "y";
    const backExtra = axis === "x" ? Math.PI : 0; // al girar en X la cara trasera queda de cabeza

    const front = new THREE.MeshLambertMaterial({
      map: labelTexture({ text: ficha.codigo, bg: "#1d2025", fg: "#eceef1", accent: "#3b7bff", font: '"Geist Mono", monospace', weight: 500, extraRotation: 0, prompt: ">" }),
    });
    const back = new THREE.MeshLambertMaterial({
      map: labelTexture({ text: ficha.valor, bg: "#2f6bff", fg: "#ffffff", accent: "#cfe0ff", font: '"PP Neue Montreal", "Helvetica Neue", Arial, sans-serif', weight: 500, extraRotation: backExtra }),
    });
    const tile = new THREE.Mesh(tileGeom, [sideMat, sideMat, sideMat, sideMat, front, back]);

    if (i % GRID === 0) {
      col = 1;
      row++;
    } else col++;
    const x = -((GRID * CUBE_SIZE) / 2 - CUBE_SIZE * col + CUBE_SIZE / 2);
    const y = -((GRID * CUBE_SIZE) / 2 - CUBE_SIZE * row + CUBE_SIZE / 2);
    tile.position.set(x, y, 0);
    tile.castShadow = true;
    tile.receiveShadow = true;
    group.add(tile);
    tiles.push(tile);

    if (!reduced) {
      const direction = Math.random() < 0.5 ? -Math.PI : Math.PI;
      tweens.push(
        gsap.to(tile.rotation, {
          [axis]: `+=${direction}`,
          duration: gsap.utils.random(3, 6),
          ease: "elastic.out(1, 0.3)",
          delay: gsap.utils.random(0.5, 6),
          repeat: -1,
          repeatRefresh: true,
          repeatDelay: gsap.utils.random(0.5, 2.5),
          paused: true,
        })
      );
    }
  }

  // Luces (como el original: una fuerte con sombra y una suave)
  const light = new THREE.DirectionalLight(0xffffff, 2.7);
  light.position.set(-WALL_SIZE, -WALL_SIZE, CUBE_SIZE * GRID);
  light.castShadow = true;
  light.shadow.mapSize.set(1024, 1024);
  Object.assign(light.shadow.camera, { left: -700, right: 700, top: 700, bottom: -700, near: 10, far: 3000 });
  light.shadow.bias = -0.0005;
  const softLight = new THREE.DirectionalLight(0xffffff, 1.9);
  softLight.position.set(WALL_SIZE, WALL_SIZE, CUBE_SIZE * GRID);
  group.add(light, light.target, softLight, new THREE.AmbientLight(0xffffff, 0.7));

  group.position.y = 40;
  group.rotation.set(TILT_X, 0, TURN_Z);
  scene.add(group);

  function resize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.position.set(0, 0, Math.max(800, 1150 / camera.aspect));
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener("resize", resize);

  const render = () => renderer.render(scene, camera);
  render();
  canvas.classList.add("is-ready");

  whenVisible(section, (visible) => {
    if (visible) {
      gsap.ticker.add(render);
      tweens.forEach((t) => t.resume());
    } else {
      gsap.ticker.remove(render);
      tweens.forEach((t) => t.pause());
    }
  });
}

/* =====================================================================
   5. Figuras de programación transparentes (tu código 5 con nuevas formas)
   ===================================================================== */
async function initGlyphs() {
  const canvas = section.querySelector(".glyphs-canvas");
  const THREE = await import("three");
  const [{ RoomEnvironment }, { FontLoader }, { TextGeometry }, { RoundedBoxGeometry }] = await Promise.all([
    import("three/addons/environments/RoomEnvironment.js"),
    import("three/addons/loaders/FontLoader.js"),
    import("three/addons/geometries/TextGeometry.js"),
    import("three/addons/geometries/RoundedBoxGeometry.js"),
  ]);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(1); // las figuras son translúcidas: a 1x se ven igual y cuestan mucho menos
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const camera = new THREE.PerspectiveCamera(45, 1, 0.5, 100);
  camera.position.set(0, 0, 5);
  scene.add(new THREE.AmbientLight(0xffffff, 0.4));
  const dl = new THREE.DirectionalLight(0xffffff, 1.4);
  dl.position.set(5, 3, 2);
  scene.add(dl);

  let font = null;
  try {
    font = await new FontLoader().loadAsync(
      "https://cdn.jsdelivr.net/npm/three@0.170.0/examples/fonts/droid/droid_sans_mono_regular.typeface.json"
    );
  } catch (e) {
    console.warn("No se pudo cargar la fuente 3D; se usan solo figuras.", e);
  }

  const palette = [0x3b7bff, 0x8ab4ff, 0xe6eeff, 0x52a3ff, 0xb9c6da];
  // Material tipo vidrio: reflejos del entorno + transparencia (más liviano que MeshPhysicalMaterial)
  const glass = (color, opacity = 0.5) =>
    new THREE.MeshStandardMaterial({
      color,
      metalness: 0.2,
      roughness: 0.08,
      transparent: true,
      opacity,
      envMapIntensity: 1.7,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

  const builders = {
    text(str, m) {
      const geo = new TextGeometry(str, {
        font,
        size: 0.42,
        depth: 0.12,
        curveSegments: 5,
        bevelEnabled: true,
        bevelThickness: 0.025,
        bevelSize: 0.014,
        bevelSegments: 2,
      });
      geo.center();
      return new THREE.Mesh(geo, m);
    },
    atom(m) {
      const g = new THREE.Group();
      const torus = new THREE.TorusGeometry(0.46, 0.03, 12, 72);
      [0, 60, 120].forEach((a) => {
        const ring = new THREE.Mesh(torus, m);
        ring.scale.set(1, 0.36, 1);
        const holder = new THREE.Group();
        holder.rotation.z = a * DEG;
        holder.add(ring);
        g.add(holder);
      });
      g.add(new THREE.Mesh(new THREE.SphereGeometry(0.09, 24, 16), m));
      return g;
    },
    database(m) {
      const g = new THREE.Group();
      const cyl = new THREE.CylinderGeometry(0.32, 0.32, 0.15, 40);
      [-0.21, 0, 0.21].forEach((y) => {
        const c = new THREE.Mesh(cyl, m);
        c.position.y = y;
        g.add(c);
      });
      return g;
    },
    phone(m) {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(new RoundedBoxGeometry(0.46, 0.86, 0.07, 4, 0.07), m));
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 0.68), glass(0xffffff, 0.25));
      screen.position.z = 0.04;
      g.add(screen);
      return g;
    },
    cloud(m) {
      const g = new THREE.Group();
      [[-0.24, -0.04, 0.2], [0, 0.07, 0.29], [0.26, -0.03, 0.21], [0.05, -0.12, 0.2]].forEach(([x, y, r]) => {
        const s = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), m);
        s.position.set(x, y, 0);
        s.scale.z = 0.6;
        g.add(s);
      });
      return g;
    },
    gear(m) {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.085, 12, 40), m));
      const tooth = new THREE.BoxGeometry(0.13, 0.13, 0.13);
      for (let i = 0; i < 8; i++) {
        const t = new THREE.Mesh(tooth, m);
        const a = (i / 8) * Math.PI * 2;
        t.position.set(Math.cos(a) * 0.39, Math.sin(a) * 0.39, 0);
        t.rotation.z = a;
        g.add(t);
      }
      return g;
    },
    branch(m) {
      const g = new THREE.Group();
      const dot = new THREE.SphereGeometry(0.085, 20, 14);
      [[-0.2, -0.38], [-0.2, 0.38], [0.22, 0.12]].forEach(([x, y]) => {
        const d = new THREE.Mesh(dot, m);
        d.position.set(x, y, 0);
        g.add(d);
      });
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.76, 12), m);
      trunk.position.x = -0.2;
      g.add(trunk);
      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(-0.2, -0.2, 0),
        new THREE.Vector3(0.22, -0.15, 0),
        new THREE.Vector3(0.22, 0.12, 0)
      );
      g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.03, 10), m));
      return g;
    },
    terminal(m) {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(new RoundedBoxGeometry(0.95, 0.66, 0.06, 4, 0.06), m));
      if (font) {
        const prompt = builders.text(">_", glass(0xffffff, 0.7));
        prompt.scale.setScalar(0.6);
        prompt.position.set(-0.12, -0.02, 0.07);
        g.add(prompt);
      }
      return g;
    },
    cube(m) {
      return new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(0.6, 0.6, 0.6)),
        new THREE.LineBasicMaterial({ color: m.color, transparent: true, opacity: 0.75 })
      );
    },
    wifi(m) {
      const g = new THREE.Group();
      [0.16, 0.31, 0.46].forEach((r) => {
        const arc = new THREE.Mesh(new THREE.TorusGeometry(r, 0.035, 10, 40, Math.PI / 2), m);
        arc.rotation.z = Math.PI / 4;
        g.add(arc);
      });
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), m);
      g.add(dot);
      g.position.y = -0.2;
      const holder = new THREE.Group();
      holder.add(g);
      return holder;
    },
  };

  const textGlyphs = ["</>", "{ }", "=>", "( )", "[ ]", "#", ";", "&&", "$_", "01", "//", "!=", "fn", "npm", "API", "git"];
  const iconGlyphs = ["atom", "database", "phone", "cloud", "gear", "branch", "terminal", "cube", "wifi"];
  const recipe = [];
  const total = 28;
  for (let i = 0; i < total; i++) {
    if (font && i % 2 === 0) recipe.push({ kind: "text", value: textGlyphs[(i / 2) % textGlyphs.length] });
    else recipe.push({ kind: iconGlyphs[i % iconGlyphs.length] });
  }

  const meshes = recipe.map((r, i) => {
    const m = glass(palette[i % palette.length]);
    const obj = r.kind === "text" ? builders.text(r.value, m) : builders[r.kind](m);
    obj.userData = {
      isText: r.kind === "text",
      rotationSpeed: Math.random() * 0.01 + 0.004,
      phase: Math.random() * Math.PI * 2,
      baseScale: 0.75 + Math.random() * 0.35,
    };
    obj.position.set(0, 13 * (Math.random() * 2 - 1), 4 * (Math.random() * 2 - 1) - 1.2);
    obj.rotation.y = Math.PI * Math.random();
    scene.add(obj);
    return obj;
  });

  function spreadX() {
    const halfWidth = Math.tan(22.5 * DEG) * 5 * camera.aspect;
    meshes.forEach((obj, i) => {
      // reparte de lado a lado, alternando izquierda y derecha
      const side = i % 2 === 0 ? -1 : 1;
      obj.position.x = side * (0.25 + Math.random() * 0.75) * halfWidth * 0.95;
    });
  }

  function resize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    spreadX();
  }
  resize();
  window.addEventListener("resize", resize);

  // Progreso del scroll dentro de la sección (mueve la cámara de arriba abajo)
  const progress = ScrollTrigger.create({ trigger: section, start: "top bottom", end: "bottom top" });
  let pointerX = 0;
  window.addEventListener("pointermove", (e) => {
    pointerX = e.clientX / window.innerWidth - 0.5;
  });

  const clock = new THREE.Clock();
  const settings = { cameraRange: 10, scalePeriod: 8, amplitude: 0.06 };

  function update() {
    const time = clock.getElapsedTime();
    const pulse = 1 + settings.amplitude * Math.sin((Math.PI * 2 * time) / settings.scalePeriod);
    meshes.forEach((obj) => {
      const d = obj.userData;
      obj.scale.setScalar(d.baseScale * pulse);
      if (reduced) return;
      if (d.isText) {
        obj.rotation.y = Math.sin(time * 0.6 + d.phase) * 0.55;
        obj.rotation.x = Math.sin(time * 0.4 + d.phase) * 0.2;
      } else {
        obj.rotation.x += d.rotationSpeed;
        obj.rotation.y += d.rotationSpeed * 0.6;
      }
    });
    const p = progress.progress;
    camera.position.y = gsap.utils.mapRange(0, 1, settings.cameraRange, -settings.cameraRange, p);
    camera.position.x += (pointerX * 0.6 - camera.position.x) * 0.05;
    camera.lookAt(camera.position.x * 0.5, camera.position.y, 0);
    renderer.render(scene, camera);
  }

  update();
  canvas.classList.add("is-ready");
  whenVisible(section, (visible) => (visible ? gsap.ticker.add(update) : gsap.ticker.remove(update)));
}

// Prepara el 3D en un momento libre después de cargar (mientras se ve la intro),
// o antes si la persona llega rápido a la sección. Así no hay tirones al hacer scroll.
let started3D = false;
function start3D() {
  if (started3D) return;
  started3D = true;
  initTiles().catch((e) => console.error("Fondo de fichas:", e));
  initGlyphs().catch((e) => console.error("Figuras 3D:", e));
}
window.addEventListener("load", () => {
  const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 1500));
  idle(start3D, { timeout: 4000 });
});
whenVisible(section, (visible) => visible && start3D(), "1500px");
