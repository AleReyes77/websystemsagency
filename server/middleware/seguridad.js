// Cabeceras de seguridad (Helmet) con una política de contenido (CSP) hecha a la medida del sitio:
// solo permite scripts propios, los CDN que usa (esm.sh y jsDelivr) y el import map exacto de index.html.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import helmet from "helmet";

// Hash SHA-256 de cada <script> en línea (el import map) para autorizarlo sin 'unsafe-inline'
export function hashesScriptsEnLinea(html) {
  const hashes = [];
  const regex = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = regex.exec(html))) {
    if (!m[1].trim()) continue;
    hashes.push(`'sha256-${createHash("sha256").update(m[1], "utf8").digest("base64")}'`);
  }
  return hashes;
}

export function seguridad(config) {
  let hashes = [];
  try {
    hashes = hashesScriptsEnLinea(readFileSync(join(config.carpetaPublica, "index.html"), "utf8"));
  } catch {
    // sin index.html (por ejemplo en algunas pruebas) no hay scripts en línea que autorizar
  }

  // Un CDN entero sirve paquetes de cualquiera: solo se admiten las librerías y versiones de index.html.
  const cdnScripts = [
    "https://esm.sh/gsap@3.13.0", "https://esm.sh/gsap@3.13.0/",
    "https://esm.sh/lenis@1.3.4", "https://esm.sh/lenis@1.3.4/",
    "https://cdn.jsdelivr.net/npm/three@0.170.0/",
  ];
  return helmet({
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        "default-src": ["'self'"],
        "script-src": ["'self'", ...cdnScripts, ...hashes],
        "script-src-attr": ["'none'"],
        "style-src": ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com", "https://fonts.cdnfonts.com"],
        "font-src": ["'self'", "data:", "https://fonts.gstatic.com", "https://fonts.cdnfonts.com"],
        "img-src": ["'self'", "data:", "blob:"],
        "connect-src": ["'self'", ...cdnScripts],
        "worker-src": ["'self'", "blob:"],
        "object-src": ["'none'"],
        "base-uri": ["'self'"],
        "form-action": ["'self'"],
        "frame-ancestors": ["'none'"],
        ...(config.produccion ? { "upgrade-insecure-requests": [] } : {}),
      },
    },
    // Los módulos y fuentes vienen de CDN sin cabecera CORP: no exigirla
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: { policy: "same-site" },
    referrerPolicy: { policy: "strict-origin-when-cross-origin" },
    strictTransportSecurity: config.produccion ? { maxAge: 31536000, includeSubDomains: true } : false,
  });
}

export function permisos(_req, res, next) {
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=(), usb=()");
  next();
}
