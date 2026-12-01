// Autenticación del panel. El navegador usa una cookie de sesión HttpOnly + Secure + SameSite=Strict
// (JavaScript no la puede leer y otros sitios no la pueden enviar). Solo en desarrollo, sin verificación
// en dos pasos, también se acepta "Authorization: Bearer <ADMIN_TOKEN>" para scripts y pruebas.

const METODOS_SEGUROS = new Set(["GET", "HEAD", "OPTIONS"]);

export function leerCookie(req, nombre) {
  for (const parte of (req.get("cookie") || "").split(";")) {
    const i = parte.indexOf("=");
    if (i > 0 && parte.slice(0, i).trim() === nombre) {
      try {
        return decodeURIComponent(parte.slice(i + 1).trim());
      } catch {
        return "";
      }
    }
  }
  return "";
}

// Defensa contra CSRF además de SameSite=Strict: las acciones solo pueden venir del propio sitio
export function vieneDelMismoSitio(req, config) {
  const sitio = req.get("sec-fetch-site");
  if (sitio) return sitio === "same-origin" || sitio === "none";
  const origen = req.get("origin");
  if (!origen) return true; // clientes que no son navegadores (no envían cookies de terceros)
  return origen === `${req.protocol}://${req.get("host")}` || config.origenesPermitidos.includes(origen);
}

export const opcionesCookie = (config, maxAge) => ({
  httpOnly: true,
  secure: config.sesion.segura,
  sameSite: "strict",
  path: "/",
  ...(maxAge ? { maxAge } : {}),
});

const noAutorizado = (res) => {
  res.set("WWW-Authenticate", 'Bearer realm="admin"');
  return res.status(401).json({ ok: false, error: "no_autorizado", mensaje: "La sesión no es válida o venció. Vuelve a entrar." });
};

export function soloAdmin(config, acceso) {
  return (req, res, next) => {
    const bloqueo = acceso.noDisponible();
    if (bloqueo) return res.status(503).json({ ok: false, ...bloqueo });

    const [tipo, valor] = (req.get("authorization") || "").split(" ");
    if (tipo === "Bearer") return valor && acceso.aceptaTokenDirecto(valor) ? next() : noAutorizado(res);

    const llave = leerCookie(req, config.sesion.cookie);
    if (!llave || !acceso.sesionValida(llave)) return noAutorizado(res);
    if (!METODOS_SEGUROS.has(req.method) && !vieneDelMismoSitio(req, config)) {
      return res.status(403).json({ ok: false, error: "origen_no_permitido", mensaje: "Esta acción solo se puede hacer desde el panel." });
    }
    req.sesionAdmin = llave;
    next();
  };
}
