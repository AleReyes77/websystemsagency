/*
 * Formulario de cotización: se abre desde cualquier enlace con data-abrir-cotizacion
 * y envía la solicitud al backend (POST /api/contacto).
 * Si el sitio se abre como archivo (documento.html) o el servidor no responde,
 * ofrece seguir por WhatsApp con el mensaje ya escrito.
 */
const { lenis } = window.WSA;

const dialogo = document.querySelector("#cotizar");
const form = dialogo.querySelector(".cotizar-form");
const listo = dialogo.querySelector(".cotizar-listo");
const estado = dialogo.querySelector(".cotizar-estado");
const botonEnviar = dialogo.querySelector(".cotizar-enviar[type='submit']");
const enlaceWaListo = dialogo.querySelector(".cotizar-listo-wa");
const enlaceWaForm = form.querySelector(".cotizar-wa");

const API = (document.querySelector('meta[name="wsa-api"]')?.content || "").replace(/\/$/, "");
const sinServidor = location.protocol === "file:";
const NUMERO_WA = "50576287760";
let abiertoEn = 0;

const etiquetaDe = (select) => select.options[select.selectedIndex]?.text || "";

function mensajeWhatsapp() {
  const d = new FormData(form);
  const partes = [`Hola, soy ${d.get("nombre") || "…"}.`];
  if (form.servicio.value) partes.push(`Quiero cotizar: ${etiquetaDe(form.servicio)}.`);
  if (d.get("mensaje")) partes.push(String(d.get("mensaje")));
  return `https://wa.me/${NUMERO_WA}?text=${encodeURIComponent(partes.join(" "))}`;
}

function abrir(origen) {
  form.hidden = false;
  listo.hidden = true;
  form.origen.value = origen || "sitio";
  limpiarErrores();
  mostrarEstado("");
  abiertoEn = Date.now();
  dialogo.showModal();
  lenis?.stop();
  form.nombre.focus();
}

function cerrar() {
  dialogo.close();
}

dialogo.addEventListener("close", () => lenis?.start());
dialogo.addEventListener("click", (e) => {
  if (e.target === dialogo || e.target.closest?.("[data-cerrar]")) cerrar();
});

document.addEventListener("click", (e) => {
  // closest?.: algunos clics sintéticos (extensiones, lectores) no vienen de un elemento
  const disparador = e.target.closest?.("[data-abrir-cotizacion]");
  if (!disparador) return;
  e.preventDefault();
  e.stopPropagation();
  abrir(disparador.dataset.origen);
});

// El enlace "Prefiero WhatsApp" lleva lo que la persona ya escribió
enlaceWaForm.addEventListener("click", () => {
  enlaceWaForm.href = mensajeWhatsapp();
});

function mostrarEstado(texto, esError = false) {
  estado.textContent = texto;
  estado.classList.toggle("es-error", esError);
}

function limpiarErrores() {
  form.querySelectorAll("[aria-invalid]").forEach((el) => el.removeAttribute("aria-invalid"));
  form.querySelectorAll(".campo-error").forEach((el) => (el.textContent = ""));
}

function marcarErrores(campos) {
  let primero = null;
  for (const [nombre, texto] of Object.entries(campos)) {
    const control = form.elements[nombre];
    const error = form.querySelector(`#e-${nombre}`);
    if (!control || !error) continue;
    control.setAttribute("aria-invalid", "true");
    error.textContent = texto;
    primero ??= control;
  }
  primero?.focus();
}

// Revisión básica en el navegador (el servidor valida todo de nuevo)
function revisarLocal() {
  const campos = {};
  if (form.nombre.value.trim().length < 2) campos.nombre = "Escribe tu nombre.";
  if (!form.email.value.trim() && !form.whatsapp.value.trim()) campos.email = "Falta un correo o un WhatsApp.";
  if (form.email.value.trim() && !form.email.checkValidity()) campos.email = "Ese correo no parece válido.";
  if (!form.servicio.value) campos.servicio = "Elige qué necesitas.";
  if (form.mensaje.value.trim().length < 10) campos.mensaje = "Cuéntanos un poco más (al menos 10 caracteres).";
  if (!form.acepta.checked) campos.acepta = "Necesitamos tu permiso para responderte.";
  return campos;
}

function mostrarListo(texto, enlaceWa) {
  form.hidden = true;
  listo.hidden = false;
  listo.querySelector(".cotizar-listo-texto").textContent = texto;
  enlaceWaListo.href = enlaceWa || mensajeWhatsapp();
  enlaceWaListo.focus();
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  limpiarErrores();
  const locales = revisarLocal();
  if (Object.keys(locales).length) {
    marcarErrores(locales);
    mostrarEstado("Revisa los campos marcados.", true);
    return;
  }

  if (sinServidor) {
    mostrarListo("Este archivo no está conectado al servidor. Envíanos la solicitud por WhatsApp con un clic:", mensajeWhatsapp());
    return;
  }

  const datos = Object.fromEntries(new FormData(form));
  datos.acepta = form.acepta.checked;
  datos.abiertoEn = abiertoEn;

  botonEnviar.disabled = true;
  botonEnviar.textContent = "Enviando…";
  mostrarEstado("");
  try {
    const respuesta = await fetch(`${API}/api/contacto`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(datos),
    });
    const cuerpo = await respuesta.json().catch(() => ({}));

    if (respuesta.ok && cuerpo.ok) {
      form.reset();
      mostrarListo(cuerpo.mensaje, cuerpo.whatsapp);
    } else if (respuesta.status === 400 && cuerpo.campos) {
      marcarErrores(cuerpo.campos);
      mostrarEstado(cuerpo.mensaje || "Revisa los campos marcados.", true);
    } else {
      mostrarEstado(cuerpo.mensaje || "No pudimos enviar tu solicitud. Prueba por WhatsApp.", true);
    }
  } catch {
    mostrarEstado("No hay conexión con el servidor. Puedes enviarnos lo mismo por WhatsApp.", true);
    enlaceWaForm.href = mensajeWhatsapp();
  } finally {
    botonEnviar.disabled = false;
    botonEnviar.textContent = "Enviar solicitud";
  }
});
