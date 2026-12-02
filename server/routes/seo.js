// robots.txt y sitemap.xml con la dirección real del sitio (SITIO_URL), para que los buscadores
// encuentren la página y no indexen el panel ni la API.
import { statSync } from "node:fs";
import { join } from "node:path";
import express from "express";

export function rutasSeo(config) {
  const router = express.Router();

  // Sin SITIO_URL se usa el dominio de la petición, solo si es un nombre de host válido
  const base = (req) => {
    if (config.sitioUrl) return config.sitioUrl;
    const host = /^[a-z0-9.-]+(:\d+)?$/i.test(req.get("host") || "") ? req.get("host") : "localhost";
    return `${req.protocol}://${host}`;
  };

  router.get("/robots.txt", (req, res) => {
    res.type("text").set("Cache-Control", "public, max-age=86400");
    res.send(["User-agent: *", "Disallow: /admin/", "Disallow: /api/", "", `Sitemap: ${base(req)}/sitemap.xml`, ""].join("\n"));
  });

  router.get("/sitemap.xml", (req, res) => {
    let modificado = new Date();
    try {
      modificado = statSync(join(config.carpetaPublica, "index.html")).mtime;
    } catch {
      // sin index.html se usa la fecha de hoy
    }
    res.type("application/xml").set("Cache-Control", "public, max-age=86400");
    res.send(
      `<?xml version="1.0" encoding="UTF-8"?>\n` +
        `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
        `  <url><loc>${base(req)}/</loc><lastmod>${modificado.toISOString().slice(0, 10)}</lastmod><priority>1.0</priority></url>\n` +
        `</urlset>\n`
    );
  });

  return router;
}
