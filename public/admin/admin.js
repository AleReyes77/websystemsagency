// Panel de solicitudes: habla con /api/admin usando el token guardado solo en esta pestaña.
const $ = (sel) => document.querySelector(sel);
const CLAVE = "wsa-admin-token";

const estado = { token: sessionStorage.getItem(CLAVE) || "", pagina: 1, filtro: "", q: "", seleccion: null, catalogo: null };

// ---------- Utilidades ----------
const fecha = (iso) =>
  iso ? new Date(iso).toLocaleString("es", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "";

function el(etiqueta, atributos = {}, ...hijos) {
  const nodo = document.createElement(etiqueta);
  for (const [k, v] of Object.entries(atributos)) {
    if (k === "class") nodo.className = v;
    else if (k.startsWith("on")) nodo.addEventListener(k.slice(2), v);
    else if (v !== undefined && v !== null && v !== false) nodo.setAttribute(k, v === true ? "" : v);
  }
  for (const h of hijos.flat()) if (h !== null && h !== undefined && h !== false) nodo.append(h);
  return nodo;
}

async function api(ruta, opciones = {}) {
  const respuesta = await fetch(`/api/admin${ruta}`, {
    ...opciones,
    headers: { Authorization: `Bearer ${estado.token}`, ...(opciones.body ? { "Content-Type": "application/json" } : {}) },
  });
  if (respuesta.status === 401) {
    salir("El token ya no es válido. Vuelve a entrar.");
    throw new Error("no autorizado");
  }
  if (respuesta.status === 204) return null;
  const cuerpo = respuesta.headers.get("content-type")?.includes("json") ? await respuesta.json() : await respuesta.blob();
  if (!respuesta.ok) throw Object.assign(new Error(cuerpo.mensaje || "Error"), { cuerpo, estado: respuesta.status });
  return cuerpo;
}

const etiqueta = (grupo, clave) => estado.catalogo?.[grupo]?.[clave] || clave || "";

// ---------- Acceso ----------
$("#form-acceso").addEventListener("submit", async (e) => {
  e.preventDefault();
  estado.token = $("#token").value.trim();
  $("#acceso-error").textContent = "";
  try {
    await iniciar();
    sessionStorage.setItem(CLAVE, estado.token);
  } catch (error) {
    if (error.estado === 503) $("#acceso-error").textContent = error.message;
    else if (error.estado === 429) $("#acceso-error").textContent = error.message;
    else if (error.message !== "no autorizado") $("#acceso-error").textContent = "No se pudo conectar con el servidor.";
  }
});

function salir(mensaje = "") {
  estado.token = "";
  sessionStorage.removeItem(CLAVE);
  $("#panel").hidden = true;
  $("#salir").hidden = true;
  $("#acceso").hidden = false;
  $("#acceso-error").textContent = mensaje;
}
$("#salir").addEventListener("click", () => salir());

async function iniciar() {
  estado.catalogo = await api("/catalogo");
  const select = $("#filtro-estado");
  select.length = 1;
  for (const [valor, texto] of Object.entries(estado.catalogo.estados)) select.append(el("option", { value: valor }, texto));
  $("#acceso").hidden = true;
  $("#panel").hidden = false;
  $("#salir").hidden = false;
  await Promise.all([cargarMetricas(), cargarLista()]);
}

// ---------- Métricas ----------
async function cargarMetricas() {
  const m = await api("/estadisticas");
  const caja = (valor, texto) => el("div", { class: "metrica" }, el("b", {}, String(valor)), el("span", {}, texto));
  $("#metricas").replaceChildren(
    caja(m.total, "Solicitudes"),
    caja(m.porEstado.nueva || 0, "Nuevas sin responder"),
    caja(m.ultimos30Dias, "Últimos 30 días"),
    caja(m.porEstado.ganada || 0, "Ganadas")
  );
}

// ---------- Lista ----------
async function cargarLista() {
  const params = new URLSearchParams({ pagina: estado.pagina, porPagina: 20 });
  if (estado.filtro) params.set("estado", estado.filtro);
  if (estado.q) params.set("q", estado.q);
  const r = await api(`/solicitudes?${params}`);
  const filas = r.datos.map((s) =>
    el(
      "tr",
      { tabindex: "0", "aria-selected": String(s.id === estado.seleccion), onclick: () => abrirDetalle(s.id), onkeydown: (e) => e.key === "Enter" && abrirDetalle(s.id) },
      el("td", {}, fecha(s.creadaEn)),
      el("td", {}, s.nombre, s.empresa ? el("small", {}, s.empresa) : null),
      el("td", {}, etiqueta("servicios", s.servicio)),
      el("td", {}, s.email || "", s.whatsapp ? el("small", {}, s.whatsapp) : null),
      el("td", {}, el("span", { class: `pill pill-${s.estado}` }, etiqueta("estados", s.estado)))
    )
  );
  $("#filas").replaceChildren(...filas);
  $("#vacio").hidden = r.total > 0;
  $("#pagina-info").textContent = `Página ${r.pagina} de ${r.paginas} · ${r.total} en total`;
  $("#anterior").disabled = r.pagina <= 1;
  $("#siguiente").disabled = r.pagina >= r.paginas;
}

$("#filtro-estado").addEventListener("change", (e) => {
  estado.filtro = e.target.value;
  estado.pagina = 1;
  cargarLista();
});

let espera;
$("#buscar").addEventListener("input", (e) => {
  clearTimeout(espera);
  espera = setTimeout(() => {
    estado.q = e.target.value.trim();
    estado.pagina = 1;
    cargarLista();
  }, 300);
});

$("#anterior").addEventListener("click", () => {
  estado.pagina--;
  cargarLista();
});
$("#siguiente").addEventListener("click", () => {
  estado.pagina++;
  cargarLista();
});

$("#exportar").addEventListener("click", async () => {
  const params = new URLSearchParams();
  if (estado.filtro) params.set("estado", estado.filtro);
  if (estado.q) params.set("q", estado.q);
  const archivo = await api(`/exportar?${params}`);
  const enlace = el("a", { href: URL.createObjectURL(archivo), download: `solicitudes-${new Date().toISOString().slice(0, 10)}.csv` });
  enlace.click();
  setTimeout(() => URL.revokeObjectURL(enlace.href), 1000);
});

// ---------- Detalle ----------
async function abrirDetalle(id) {
  estado.seleccion = id;
  const s = await api(`/solicitudes/${id}`);
  const panel = $("#detalle");
  $(".contenido").classList.add("con-detalle");
  panel.hidden = false;

  const selectEstado = el(
    "select",
    { id: "detalle-estado" },
    Object.entries(estado.catalogo.estados).map(([v, t]) => el("option", { value: v, selected: v === s.estado }, t))
  );
  const notas = el("textarea", { id: "detalle-notas" });
  notas.value = s.notas || "";
  const aviso = el("p", { class: "aviso", role: "status" });

  const fila = (titulo, valor) => (valor ? [el("dt", {}, titulo), el("dd", {}, valor)] : []);
  const wa = s.whatsapp ? `https://wa.me/${s.whatsapp.replace(/\D/g, "")}` : null;

  panel.replaceChildren(
    el("h2", {}, s.nombre),
    el(
      "dl",
      {},
      fila("Recibida", fecha(s.creadaEn)),
      fila("Correo", s.email ? el("a", { href: `mailto:${s.email}` }, s.email) : null),
      fila("WhatsApp", wa ? el("a", { href: wa, target: "_blank", rel: "noopener" }, s.whatsapp) : null),
      fila("Empresa", s.empresa),
      fila("Servicio", etiqueta("servicios", s.servicio)),
      fila("Presupuesto", etiqueta("presupuestos", s.presupuesto)),
      fila("Plazo", etiqueta("plazos", s.plazo)),
      fila("Desde", s.origen)
    ),
    el("p", { class: "mensaje" }, s.mensaje),
    el("label", { for: "detalle-estado" }, "Estado"),
    selectEstado,
    el("label", { for: "detalle-notas" }, "Notas internas"),
    notas,
    el(
      "div",
      { class: "acciones" },
      el("button", {
        class: "boton",
        type: "button",
        onclick: async () => {
          await api(`/solicitudes/${id}`, { method: "PATCH", body: JSON.stringify({ estado: selectEstado.value, notas: notas.value }) });
          aviso.textContent = "Cambios guardados.";
          await Promise.all([cargarLista(), cargarMetricas()]);
        },
      }, "Guardar"),
      el("button", {
        class: "boton boton-peligro",
        type: "button",
        onclick: async () => {
          if (!confirm(`¿Eliminar definitivamente la solicitud de ${s.nombre}? No se puede deshacer.`)) return;
          await api(`/solicitudes/${id}`, { method: "DELETE" });
          panel.hidden = true;
          $(".contenido").classList.remove("con-detalle");
          estado.seleccion = null;
          await Promise.all([cargarLista(), cargarMetricas()]);
        },
      }, "Eliminar")
    ),
    aviso,
    el("ul", { class: "historial" }, s.historial.map((h) => el("li", {}, `${fecha(h.fecha)} · ${h.accion}${h.detalle ? `: ${h.detalle}` : ""}`)))
  );
  cargarLista();
}

// ---------- Arranque ----------
if (estado.token) iniciar().catch(() => salir());
