// Genera el token del panel /admin y su hash.
// Uso: npm run token → el TOKEN lo guardas tú (gestor de contraseñas); en el servidor va SOLO el HASH.
import { randomBytes } from "node:crypto";
import { hashToken } from "../server/lib/credenciales.js";

const token = randomBytes(32).toString("base64url");

console.log(`
Token del panel de Web Systems Agency

1. Guarda este token en tu gestor de contraseñas (es lo que escribes para entrar al panel):

     ${token}

2. En el servidor (o en .env) define SOLO el hash, nunca el token:

     ADMIN_TOKEN_HASH=${hashToken(token)}

Si alguien lee las variables del servidor, con el hash no puede entrar.
No subas ninguno de los dos a GitHub.
`);
