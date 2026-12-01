/*
 * Vigía de errores: si algo falla en el navegador de un visitante, le avisa al servidor
 * (POST /api/errores) para que aparezca en el panel antes de que alguien se queje.
 * No envía datos personales: solo el mensaje, el archivo, la línea y la página (sin parámetros).
 */
(function () {
  if (location.protocol === "file:" || !navigator.sendBeacon) return;

  var meta = document.querySelector('meta[name="wsa-api"]');
  var api = ((meta && meta.content) || "").replace(/\/$/, "");
  var enviados = 0;
  var vistos = {};

  function sinParametros(url) {
    return String(url || "").split(/[?#]/)[0].slice(0, 300);
  }

  function enviar(datos) {
    var clave = datos.mensaje + "|" + datos.fuente + "|" + datos.linea;
    if (enviados >= 5 || vistos[clave]) return; // como máximo 5 avisos por visita, sin repetir
    vistos[clave] = true;
    enviados++;
    datos.pagina = location.pathname.slice(0, 200);
    try {
      navigator.sendBeacon(api + "/api/errores", new Blob([JSON.stringify(datos)], { type: "application/json" }));
    } catch (e) {
      /* si no se puede avisar, no se hace nada más */
    }
  }

  window.addEventListener("error", function (e) {
    // Las imágenes que no cargan no traen mensaje (y el logo, por ejemplo, tiene una de respaldo)
    if (!e.message || e.message === "Script error.") return;
    enviar({
      mensaje: String(e.message).slice(0, 500),
      fuente: sinParametros(e.filename),
      linea: e.lineno || 0,
      columna: e.colno || 0,
      pila: e.error && e.error.stack ? String(e.error.stack).slice(0, 2000) : ""
    });
  });

  window.addEventListener("unhandledrejection", function (e) {
    var r = e.reason;
    enviar({
      mensaje: String((r && r.message) || r || "Promesa rechazada").slice(0, 500),
      fuente: "",
      linea: 0,
      columna: 0,
      pila: r && r.stack ? String(r.stack).slice(0, 2000) : ""
    });
  });
})();
