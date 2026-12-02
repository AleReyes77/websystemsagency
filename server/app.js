// Arma la aplicación Express. Recibe sus dependencias para poder probarla sin red ni disco.
// Capas: rutas (HTTP) → servicios (reglas de negocio) → repositorios (base de datos).
import { existsSync } from "node:fs";
import { join } from "node:path";
import compression from "compression";
import express from "express";
import { crearCorreo } from "./lib/correo.js";
import { crearRegistro } from "./lib/registro.js";
import { crearSesiones } from "./lib/sesiones.js";
import { limitesDeLaApi } from "./middleware/limites.js";
import { cors, registrarPeticiones } from "./middleware/peticiones.js";
import { permisos, seguridad } from "./middleware/seguridad.js";
import { crearRepositorioErrores } from "./repositorios/errores.js";
import { crearRepositorioSolicitudes } from "./repositorios/solicitudes.js";
import { rutasAdmin } from "./routes/admin.js";
import { rutasPublicas } from "./routes/publico.js";
import { rutasSeo } from "./routes/seo.js";
import { crearServicioAcceso } from "./servicios/acceso.js";
import { crearServicioErrores } from "./servicios/errores.js";
import { crearServicioSolicitudes } from "./servicios/solicitudes.js";

// Rutas que empiezan con punto (/.git, /.env…) salvo /.well-known/, y extensiones de respaldos, bases de datos,
// registros, mapas de código fuente y comprimidos
const ARCHIVO_PROHIBIDO = /(^|\/)\.(?!well-known\/)|\.(map|bak|old|orig|sql|db|sqlite3?|log|env|swp|zip|tar|gz|7z|rar)$/i;

export function crearApp({ config, db, registro = crearRegistro(config.nivelRegistro), correo, reloj } = {}) {
  const app = express();
  correo ??= crearCorreo(config.smtp, registro);

  const solicitudes = crearRepositorioSolicitudes(db, reloj);
  const monitoreo = crearServicioErrores({ errores: crearRepositorioErrores(db, reloj), correo, registro });
  const servicioSolicitudes = crearServicioSolicitudes({ config, solicitudes, correo, registro });
  const sesiones = crearSesiones({ duracionMs: config.sesion.duracionMs, inactividadMs: config.sesion.inactividadMs });
  const acceso = crearServicioAcceso({ config, sesiones, registro });
  const limites = limitesDeLaApi(config);
  const deps = { config, db, solicitudes, servicioSolicitudes, monitoreo, acceso, correo, registro, limites };

  app.disable("x-powered-by");
  app.set("trust proxy", config.trustProxy);
  app.set("query parser", "simple");

  app.use(registrarPeticiones(registro));
  app.use(limites.global);
  app.use(seguridad(config));
  app.use(permisos);
  app.use(compression());

  // Nunca se sirven archivos ocultos (.git, .env), respaldos, bases de datos, registros ni mapas de código
  app.use((req, res, next) => (ARCHIVO_PROHIBIDO.test(req.path) ? res.status(404).type("text").send("No encontrado") : next()));

  // ---------- API ----------
  app.use("/api", cors(config.origenesPermitidos), limites.general);
  app.use("/api", rutasPublicas(deps));
  app.use("/api/admin", rutasAdmin(deps));
  app.use("/api", (_req, res) => res.status(404).json({ ok: false, error: "ruta_no_encontrada" }));

  // ---------- robots.txt y sitemap.xml para buscadores ----------
  app.use(rutasSeo(config));

  // ---------- Sitio estático (solo la carpeta del sitio: public/ o dist/) ----------
  const publica = config.carpetaPublica;
  // documento.html es la versión de un solo archivo para abrir con doble clic; en el servidor se usa index.html
  app.get("/documento.html", (_req, res) => res.redirect(301, "/"));
  app.use(
    express.static(publica, {
      index: "index.html",
      dotfiles: "ignore",
      setHeaders(res, ruta) {
        if (/[\\/]assets[\\/]/.test(ruta)) res.setHeader("Cache-Control", "public, max-age=2592000");
        else res.setHeader("Cache-Control", "no-cache");
      },
    })
  );
  app.get("/admin", (_req, res) => res.redirect(301, "/admin/"));

  app.use((req, res) => {
    const pagina404 = join(publica, "404.html");
    if (req.accepts("html") && existsSync(pagina404)) return res.status(404).sendFile(pagina404);
    res.status(404).type("text").send("No encontrado");
  });

  // ---------- Errores: mensaje genérico al visitante, detalles solo en el registro y en el panel ----------
  // eslint-disable-next-line no-unused-vars
  app.use((error, req, res, _next) => {
    if (error.type === "entity.parse.failed") {
      return res.status(400).json({ ok: false, error: "json_invalido", mensaje: "El cuerpo no es un JSON válido." });
    }
    if (error.type === "entity.too.large") {
      return res.status(413).json({ ok: false, error: "demasiado_grande", mensaje: "El mensaje es demasiado largo." });
    }
    registro.error("error no controlado", { id: req.id, ruta: req.path, error });
    try {
      monitoreo.reportar(
        {
          origen: "servidor",
          mensaje: error?.message || String(error),
          detalle: String(error?.stack || "").split("\n").slice(0, 6).join("\n"),
          pagina: `${req.method} ${req.path}`,
        },
        { idPeticion: req.id }
      );
    } catch {
      // si la base de datos es la que falla, queda al menos en el registro
    }
    res.status(500).json({ ok: false, error: "error_interno", mensaje: "Algo falló de nuestro lado.", id: req.id });
  });

  return app;
}
