// Monitoreo de errores: un solo lugar para registrar los errores del navegador y del servidor
// y avisar por correo la primera vez que aparece cada uno.
export function crearServicioErrores({ errores, correo, registro }) {
  return {
    reportar({ origen, mensaje, detalle = "", pagina = "", navegador = "" }, { idPeticion } = {}) {
      const { nuevo } = errores.registrar({ origen, mensaje, detalle, pagina, navegador });
      if (nuevo) {
        registro.aviso(origen === "servidor" ? "error nuevo en el servidor" : "error nuevo en el navegador", {
          id: idPeticion,
          mensaje: String(mensaje).slice(0, 120),
        });
        correo.notificarError?.({ origen, mensaje, pagina }).catch(() => {});
      }
      return { nuevo };
    },
    listar: (limite = 100) => errores.listar(limite),
    contar: () => errores.contar(),
    marcarRevisados: () => errores.borrarTodo(),
  };
}
