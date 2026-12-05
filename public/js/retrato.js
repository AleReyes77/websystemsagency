/*
 * Retrato de partículas de la intro.
 * Tu foto (assets/img/intro/retrato.webp) se convierte en miles de puntos con profundidad, sobre un
 * cielo de estrellas que se mueven solas y crecen cuando el mouse pasa cerca.
 *  - Al cargar, la cámara llega girando desde abajo y los puntos se juntan hasta formar tu cara.
 *  - Arrastrar con el mouse inclina la cámara: el retrato se abre en 3D y al soltar vuelve a su lugar.
 *  - Con el scroll se mantiene el zoom de la intro (hero.js) y además el retrato se deshace en
 *    partículas mientras desaparece.
 * Está hecho con WebGL directo (sin Three.js) para no descargar nada extra en la primera pantalla.
 * Si el navegador no tiene WebGL o no puede leer la imagen, se muestra la foto normal.
 */
const { gsap, whenVisible } = window.WSA;

const intro = document.querySelector(".intro");
if (intro) iniciarRetrato(intro).catch(() => intro.classList.add("sin-particulas"));

/* ---------- Shaders (programas que corren en la tarjeta de video) ---------- */

// Cada punto del retrato: su lugar en la foto, su color y una dirección para dispersarse
const VERTICES_RETRATO = `
attribute vec3 aPos;     // u, v (0 a 1 dentro de la foto, v hacia abajo) y profundidad (0 a -1)
attribute vec3 aColor;
attribute vec4 aRand;    // dirección de dispersión (xyz) y fase del parpadeo (w)
uniform vec4 uRect;      // izquierda, arriba, ancho y alto de la foto en la pantalla (px)
uniform float uDepth;    // profundidad máxima (px)
uniform vec2 uFocus;     // punto al que mira la cámara: la cara (px)
uniform vec3 uRight;     // ejes de la cámara (y hacia arriba)
uniform vec3 uUp;
uniform float uScatter;  // cuánto se separan los puntos (px)
uniform vec3 uZoom;      // zoom de la intro: escala y desplazamiento (px)
uniform vec2 uRes;       // tamaño del lienzo (px)
uniform float uSize;     // tamaño del punto (px reales de pantalla)
uniform float uTime;
varying vec3 vColor;
varying float vAlpha;
void main() {
  vec3 p = vec3(uRect.x + aPos.x * uRect.z, -(uRect.y + aPos.y * uRect.w), aPos.z * uDepth);
  p += aRand.xyz * uScatter;
  vec3 d = p - vec3(uFocus.x, -uFocus.y, 0.0);
  vec2 s = vec2(uFocus.x + dot(d, uRight), uFocus.y - dot(d, uUp));
  s = s * uZoom.x + uZoom.yz;
  vec2 clip = s / uRes * 2.0 - 1.0;
  gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
  gl_PointSize = uSize;
  vColor = aColor;
  vAlpha = 0.92 + 0.08 * sin(uTime * 1.6 + aRand.w * 6.2832);
}`;

// Cada estrella: avanza sola, da la vuelta al llegar al borde y crece cerca del mouse
const VERTICES_ESTRELLAS = `
attribute vec4 aStar;    // u, v (0 a 1) y velocidad (px por segundo)
attribute vec3 aColor;
attribute vec2 aExtra;   // tamaño y fase del parpadeo
uniform vec2 uRes;
uniform float uTime;
uniform vec2 uMouse;
uniform float uDpr;
uniform vec3 uZoom;
varying vec3 vColor;
varying float vAlpha;
void main() {
  vec2 p = mod(aStar.xy * uRes + aStar.zw * uTime, uRes);
  p = p * uZoom.x + uZoom.yz;
  float cerca = 1.0 - smoothstep(10.0, 60.0, distance(p, uMouse));
  gl_PointSize = (aExtra.x + 2.2 * cerca) * uDpr;
  vec2 clip = p / uRes * 2.0 - 1.0;
  gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
  vColor = aColor;
  vAlpha = mix(0.45 + 0.4 * sin(uTime * 0.9 + aExtra.y * 6.2832), 1.0, cerca);
}`;

// Puntos redondos con el borde suave (color premultiplicado por la transparencia)
const FRAGMENTOS = `
precision mediump float;
varying vec3 vColor;
varying float vAlpha;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float r = dot(c, c);
  if (r > 0.25) discard;
  float a = vAlpha * (1.0 - smoothstep(0.16, 0.25, r));
  gl_FragColor = vec4(vColor * a, a);
}`;

// Colores de las estrellas: los azules y grises de tu foto, unas blancas y unas del azul de la marca
const PALETA = ["#1f2e37", "#2b3f4f", "#3d566b", "#5d6268", "#6f8aa1", "#9fb8cc", "#d6e2ec", "#ffffff", "#8ab4ff", "#4a6a8a"];

// Distancia de la cámara (la misma escala que la animación original: arrastrar 100 px la mueve 1)
const DISTANCIA = 4;
// Profundidad del retrato respecto a su alto
const PROFUNDIDAD = 0.76;

async function iniciarRetrato(intro) {
  const canvas = intro.querySelector(".intro-particulas");
  const marco = intro.querySelector(".intro-frame");
  const img = intro.querySelector(".intro-img");
  const gl = canvas?.getContext("webgl", { alpha: true, antialias: false, premultipliedAlpha: true });
  if (!gl || !img) throw new Error("sin WebGL");

  // Espera la foto (hero.js ya la acomodó en la pantalla cuando termina de cargar)
  if (!img.complete) await new Promise((ok, falla) => {
    img.addEventListener("load", ok, { once: true });
    img.addEventListener("error", falla, { once: true });
  });
  await img.decode().catch(() => {});
  if (!img.naturalWidth) throw new Error("sin foto");
  await new Promise(requestAnimationFrame);

  /* ---------- Medidas ---------- */
  let W = 0;
  let H = 0;
  let dpr = 1;
  const rect = { x: 0, y: 0, w: 0, h: 0 };
  const foco = { x: 0, y: 0 };
  const fuga = { x: 0, y: 0 };
  let perspectiva = 500;

  function medir() {
    W = intro.clientWidth;
    H = intro.clientHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    // La foto oculta marca dónde va el retrato (la posiciona hero.js)
    rect.x = img.offsetLeft;
    rect.y = img.offsetTop;
    rect.w = img.offsetWidth;
    rect.h = img.offsetHeight;
    foco.x = rect.x + (parseFloat(img.dataset.focusX) || 0.5) * rect.w;
    foco.y = rect.y + (parseFloat(img.dataset.focusY) || 0.5) * rect.h;
    const estilo = getComputedStyle(intro);
    perspectiva = parseFloat(estilo.perspective) || 500;
    const [px, py] = estilo.perspectiveOrigin.split(" ").map(parseFloat);
    fuga.x = Number.isFinite(px) ? px : W / 2;
    fuga.y = Number.isFinite(py) ? py : H / 2;
  }
  medir();

  /* ---------- Puntos del retrato: se leen los píxeles de la foto ---------- */
  const celda = W >= 900 ? 2.2 : 3; // separación entre puntos (px)
  const columnas = Math.max(80, Math.min(340, Math.round(rect.w / celda)));
  const retrato = muestrear(img, columnas);
  const estrellas = crearEstrellas(Math.round(Math.min(1400, Math.max(260, (W * H) / 1100))));

  /* ---------- Programas y datos en la tarjeta de video ---------- */
  const progRetrato = crearPrograma(gl, VERTICES_RETRATO, FRAGMENTOS, ["aPos", "aColor", "aRand"]);
  const progEstrellas = crearPrograma(gl, VERTICES_ESTRELLAS, FRAGMENTOS, ["aStar", "aColor", "aExtra"]);
  const bufRetrato = subir(gl, retrato.datos);
  const bufEstrellas = subir(gl, estrellas);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);

  intro.classList.add("con-particulas");

  /* ---------- Mouse: las estrellas cercanas crecen y se puede arrastrar el retrato ---------- */
  let mouseX = -9999;
  let mouseY = -9999;
  let arrastrando = false;
  let ultimoX = 0;
  let ultimoY = 0;
  // Cámara: empieza abajo (como la animación original) y sube hasta quedar de frente
  let camX = 0;
  let camY = -20;

  window.addEventListener(
    "pointermove",
    (e) => {
      if (e.pointerType !== "mouse") return;
      mouseX = e.clientX;
      mouseY = e.clientY;
      if (!arrastrando) return;
      camX = gsap.utils.clamp(-6, 6, camX + (e.clientX - ultimoX) / 100);
      camY = gsap.utils.clamp(-6, 6, camY - (e.clientY - ultimoY) / 100);
      ultimoX = e.clientX;
      ultimoY = e.clientY;
    },
    { passive: true }
  );
  document.documentElement.addEventListener("mouseleave", () => {
    mouseX = mouseY = -9999;
  });
  intro.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    arrastrando = true;
    ultimoX = e.clientX;
    ultimoY = e.clientY;
    intro.classList.add("is-arrastrando");
    e.preventDefault(); // que no seleccione el título al arrastrar
  });
  const soltar = () => {
    arrastrando = false;
    intro.classList.remove("is-arrastrando");
  };
  window.addEventListener("pointerup", soltar);
  window.addEventListener("blur", soltar);

  /* ---------- Avance de la intro (lo avisa hero.js con el scroll) ---------- */
  let progreso = 0;
  intro.addEventListener("intro:progreso", (e) => {
    progreso = e.detail;
    actualizarCiclo();
  });

  /* ---------- Cada cuadro ---------- */
  const inicio = performance.now();
  let anterior = inicio;

  function cuadro() {
    const ahora = performance.now();
    const dt = Math.min((ahora - anterior) / 1000, 0.1);
    anterior = ahora;
    const t = (ahora - inicio) / 1000;
    const suave = 1 - Math.pow(0.94, dt * 60);

    // Sin arrastre, la cámara vuelve a quedar de frente (así la cara se ve nítida); con el scroll se
    // inclina poco a poco
    if (!arrastrando) {
      const objetivoY = -0.4 * progreso * progreso;
      camX += (0 - camX) * suave;
      camY += (objetivoY - camY) * suave;
    }
    const ejes = ejesCamara(camX, camY);

    // Llegada: los puntos vienen de lejos y se juntan. Con el scroll la cara se mantiene al principio
    // y después se deshace en partículas
    const llegada = Math.min(t / 2.4, 1);
    const dispersion = rect.h * (0.9 * Math.pow(1 - llegada, 3) + 0.6 * Math.pow(progreso, 2.6));

    // Zoom de la intro tal como lo deja hero.js en el marco (escala + profundidad con perspectiva)
    const s = gsap.getProperty(marco, "scale");
    const z = gsap.getProperty(marco, "z");
    const k = perspectiva / Math.max(perspectiva - z, 1);
    const zoom = s * k;
    const zx = fuga.x * (1 - k) + foco.x * k * (1 - s);
    const zy = fuga.y * (1 - k) + foco.y * k * (1 - s);
    // Las estrellas, que están más lejos, se acercan menos
    const zoomCielo = 1 + (zoom - 1) * 0.25;

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT);

    // Estrellas
    usar(gl, progEstrellas, bufEstrellas, [4, 3, 2]);
    const ue = progEstrellas.u;
    gl.uniform2f(ue.uRes, W, H);
    gl.uniform1f(ue.uTime, t);
    gl.uniform2f(ue.uMouse, mouseX, mouseY);
    gl.uniform1f(ue.uDpr, dpr);
    gl.uniform3f(ue.uZoom, zoomCielo, fuga.x * (1 - zoomCielo), fuga.y * (1 - zoomCielo));
    gl.drawArrays(gl.POINTS, 0, estrellas.length / 9);

    // Retrato
    usar(gl, progRetrato, bufRetrato, [3, 3, 4]);
    const ur = progRetrato.u;
    gl.uniform4f(ur.uRect, rect.x, rect.y, rect.w, rect.h);
    gl.uniform1f(ur.uDepth, rect.h * PROFUNDIDAD);
    gl.uniform2f(ur.uFocus, foco.x, foco.y);
    gl.uniform3fv(ur.uRight, ejes.derecha);
    gl.uniform3fv(ur.uUp, ejes.arriba);
    gl.uniform1f(ur.uScatter, dispersion);
    gl.uniform3f(ur.uZoom, zoom, zx, zy);
    gl.uniform2f(ur.uRes, W, H);
    // Los puntos se tocan un poco entre sí para que la foto se vea entera; con el zoom crecen menos
    gl.uniform1f(ur.uSize, Math.min(48, Math.max(1, (rect.w / columnas) * 1.18 * dpr * Math.pow(zoom, 0.75))));
    gl.uniform1f(ur.uTime, t);
    gl.drawArrays(gl.POINTS, 0, retrato.cantidad);
  }

  /* ---------- Solo se dibuja mientras la intro se ve ---------- */
  let visible = false;
  let corriendo = false;
  function actualizarCiclo() {
    const debe = visible && progreso < 1;
    if (debe && !corriendo) {
      corriendo = true;
      anterior = performance.now();
      gsap.ticker.add(cuadro);
    } else if (!debe && corriendo) {
      corriendo = false;
      gsap.ticker.remove(cuadro);
    }
  }
  whenVisible(intro, (v) => {
    visible = v;
    actualizarCiclo();
  });

  new ResizeObserver(() => {
    medir();
    if (!corriendo) cuadro();
  }).observe(intro);

  // Si la tarjeta de video se reinicia, se vuelve a la foto normal
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    visible = false;
    actualizarCiclo();
    intro.classList.remove("con-particulas");
    intro.classList.add("sin-particulas");
  });
}

/* Lee los píxeles de la foto: un punto por píxel donde hay luz (la cara, el pelo, los brillos de la
   chaqueta y el brillo azul), con su mismo color; en lo oscuro quedan pocos puntos y en el fondo ninguno.
   Devuelve: u, v, profundidad, r, g, b, dirección (3) y fase. */
function muestrear(img, columnas) {
  const filas = Math.round((columnas * img.naturalHeight) / img.naturalWidth);
  const lienzo = document.createElement("canvas");
  lienzo.width = columnas;
  lienzo.height = filas;
  const ctx = lienzo.getContext("2d", { willReadFrequently: true });
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, columnas, filas);
  const px = ctx.getImageData(0, 0, columnas, filas).data; // falla si la imagen no se puede leer

  const datos = [];
  for (let y = 0; y < filas; y++) {
    for (let x = 0; x < columnas; x++) {
      const i = (y * columnas + x) * 4;
      const r = px[i] / 255;
      const g = px[i + 1] / 255;
      const b = px[i + 2] / 255;
      const luz = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      // El fondo de la foto es gris muy oscuro (luz ≈ 0.09): de ahí para abajo no hay puntos.
      // Cerca de los bordes de la foto los puntos se van apagando para que no se note el rectángulo
      const borde = Math.min(1, x / (columnas * 0.06), (columnas - 1 - x) / (columnas * 0.06), (filas - 1 - y) / (filas * 0.1));
      const probabilidad = Math.min(1, Math.max(0, (luz - 0.1) / 0.07)) * borde;
      if (Math.random() > probabilidad) continue;
      // Dirección al azar dentro de una esfera, para dispersarse en 3D
      const tita = Math.random() * Math.PI * 2;
      const fi = Math.acos(Math.random() * 2 - 1);
      const largo = 0.35 + Math.random() * 0.65;
      datos.push(
        (x + 0.3 + Math.random() * 0.4) / columnas,
        (y + 0.3 + Math.random() * 0.4) / filas,
        -Math.random(),
        // Color de la foto con más contraste (su negro no es del todo negro)
        Math.min(1, Math.max(0, r - 0.06) * 1.3),
        Math.min(1, Math.max(0, g - 0.06) * 1.3),
        Math.min(1, Math.max(0, b - 0.05) * 1.3),
        Math.sin(fi) * Math.cos(tita) * largo,
        Math.sin(fi) * Math.sin(tita) * largo,
        Math.cos(fi) * largo,
        Math.random()
      );
    }
  }
  return { datos: new Float32Array(datos), cantidad: datos.length / 10 };
}

/* Estrellas: posición (0 a 1), velocidad (px/s, casi todas suben), color, tamaño y fase */
function crearEstrellas(cantidad) {
  const datos = new Float32Array(cantidad * 9);
  for (let n = 0; n < cantidad; n++) {
    const c = PALETA[Math.floor(Math.random() * PALETA.length)];
    datos.set(
      [
        Math.random(),
        Math.random(),
        (Math.random() - 0.5) * 45,
        (Math.random() - 1) * 45,
        parseInt(c.slice(1, 3), 16) / 255,
        parseInt(c.slice(3, 5), 16) / 255,
        parseInt(c.slice(5, 7), 16) / 255,
        1 + Math.random() * 0.6,
        Math.random(),
      ],
      n * 9
    );
  }
  return datos;
}

/* Ejes de la cámara que mira a la cara desde (camX, camY, DISTANCIA) */
function ejesCamara(camX, camY) {
  const largo = Math.hypot(camX, camY, DISTANCIA);
  const f = [-camX / largo, -camY / largo, -DISTANCIA / largo];
  // derecha = adelante × (0, 1, 0)
  const rl = Math.hypot(f[2], f[0]);
  const derecha = [-f[2] / rl, 0, f[0] / rl];
  // arriba = derecha × adelante
  const arriba = [
    -derecha[2] * f[1],
    derecha[2] * f[0] - derecha[0] * f[2],
    derecha[0] * f[1],
  ];
  return { derecha, arriba };
}

function crearPrograma(gl, vertices, fragmentos, atributos) {
  const compilar = (tipo, codigo) => {
    const shader = gl.createShader(tipo);
    gl.shaderSource(shader, codigo);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    return shader;
  };
  const p = gl.createProgram();
  gl.attachShader(p, compilar(gl.VERTEX_SHADER, vertices));
  gl.attachShader(p, compilar(gl.FRAGMENT_SHADER, fragmentos));
  // Los dos programas usan las posiciones 0, 1 y 2 para sus datos
  atributos.forEach((nombre, i) => gl.bindAttribLocation(p, i, nombre));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {};
  const total = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < total; i++) {
    const nombre = gl.getActiveUniform(p, i).name;
    u[nombre] = gl.getUniformLocation(p, nombre);
  }
  return { p, u };
}

function subir(gl, datos) {
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, datos, gl.STATIC_DRAW);
  return buffer;
}

function usar(gl, programa, buffer, tamanos) {
  gl.useProgram(programa.p);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  const paso = tamanos.reduce((a, b) => a + b, 0) * 4;
  let desde = 0;
  tamanos.forEach((tamano, i) => {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, tamano, gl.FLOAT, false, paso, desde);
    desde += tamano * 4;
  });
}
