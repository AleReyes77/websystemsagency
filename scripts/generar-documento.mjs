// Genera documento.html: el sitio completo en un solo archivo (CSS y JS incrustados).
// Uso: node scripts/generar-documento.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "public");
const read = (p) => readFileSync(join(root, p), "utf8");

export function generarDocumento() {
  let html = read("index.html");

  // La CSS usa rutas relativas a css/ (../assets/...); en el documento único van desde la raíz.
  html = html.replace(/<link rel="stylesheet" href="(css\/[^"]+)">/g, (_, href) => {
    const css = read(href).replaceAll("../assets/", "assets/");
    return `<style>\n${css}\n</style>`;
  });

  html = html.replace(/<script src="(js\/[^"]+)"><\/script>/g, (_, src) => `<script>\n${read(src)}\n</script>`);

  html = html.replace(
    /<script type="module" src="(js\/[^"]+)"><\/script>/g,
    (_, src) => `<script type="module">\n/* ===== ${src} ===== */\n${read(src)}\n</script>`
  );

  const aviso =
    "<!--\n  documento.html: Web Systems Agency en un solo archivo.\n" +
    "  Se genera desde public/index.html, public/css/ y public/js/ con: npm run documento\n" +
    "  Ábrelo con doble clic o con Live Server. Las imágenes se leen de la carpeta assets/.\n-->\n";

  return html.replace("<!DOCTYPE html>", "<!DOCTYPE html>\n" + aviso);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync(join(root, "documento.html"), generarDocumento());
  console.log("documento.html generado");
}
