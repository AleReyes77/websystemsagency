// Genera la clave de verificación en dos pasos del panel /admin.
// Uso: npm run 2fa   → copia la clave en ADMIN_TOTP_SECRET (en .env o en tu hosting) y agrégala a tu app.
import { enlaceParaApp, nuevoSecreto } from "../server/lib/totp.js";

const secreto = nuevoSecreto();
const enGrupos = secreto.match(/.{1,4}/g).join(" ");

console.log(`
Verificación en dos pasos para el panel de Web Systems Agency

1. En tu app de autenticación (Google Authenticator, Microsoft Authenticator, Authy o 1Password)
   elige "Agregar cuenta" > "Ingresar una clave de configuración" y escribe:

     Cuenta: Web Systems Agency
     Clave:  ${enGrupos}
     Tipo:   Basada en el tiempo

   (o, si tu gestor de contraseñas lo permite, pega este enlace:
    ${enlaceParaApp(secreto)})

2. En el servidor define la variable:

     ADMIN_TOTP_SECRET=${secreto}

3. Reinicia el servidor. Desde ahora el panel pide el token y el código de 6 dígitos de la app.

Guarda la clave en un lugar seguro: si pierdes el teléfono, la necesitas para volver a agregarla.
No la subas a GitHub ni la compartas.
`);
