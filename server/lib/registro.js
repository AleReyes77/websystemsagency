// Registro estructurado: una línea JSON por evento (fácil de leer en cualquier servidor o servicio de logs).
const PESO = { debug: 10, info: 20, aviso: 30, error: 40, silencio: 100 };

export function crearRegistro(nivel = "info", salida = process.stdout) {
  const minimo = PESO[nivel] ?? PESO.info;

  function escribir(nivelEvento, mensaje, datos = {}) {
    if (PESO[nivelEvento] < minimo) return;
    const evento = { t: new Date().toISOString(), nivel: nivelEvento, msg: mensaje, ...datos };
    if (datos.error instanceof Error) {
      evento.error = { nombre: datos.error.name, mensaje: datos.error.message, pila: datos.error.stack };
    }
    salida.write(JSON.stringify(evento) + "\n");
  }

  return {
    debug: (m, d) => escribir("debug", m, d),
    info: (m, d) => escribir("info", m, d),
    aviso: (m, d) => escribir("aviso", m, d),
    error: (m, d) => escribir("error", m, d),
  };
}
