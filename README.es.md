# Web Systems Agency

Agencia y portafolio de desarrollo web, software y apps móviles de Alejandro Reyes: el sitio y su backend de solicitudes de cotización.

[English](README.md) · © 2026 Alejandro Reyes. Todos los derechos reservados (ver [LICENSE](LICENSE)).

## Cómo verlo

- **Sitio + backend (recomendado):**
  ```
  npm install
  cp .env.example .env      # en Windows: copy .env.example .env
  npm run token             # guarda el token y copia la línea ADMIN_TOKEN_HASH=… en .env
  npm run dev
  ```
  Abre http://localhost:3000 (sitio) y http://localhost:3000/admin (panel de solicitudes).
- **Solo el diseño:** abre `public/documento.html` con doble clic. El formulario, en ese caso, ofrece enviar la solicitud por WhatsApp.
- **VS Code con Live Server:** clic derecho en `public/index.html` → *Open with Live Server* (sin backend).

## Variables de entorno

Se definen en `.env` (local) o en la configuración del hosting. **Nunca** se suben a GitHub. Cualquier secreto también se puede leer de un archivo con `NOMBRE_FILE=/ruta` (Docker Secrets).

| Variable | Para qué sirve |
| --- | --- |
| `ADMIN_TOKEN_HASH` | Hash (scrypt) del token del panel, generado con `npm run token`. El token lo guardas tú; en el servidor solo va el hash. Sin él, el panel está apagado. |
| `ADMIN_TOTP_SECRET` | Verificación en dos pasos del panel (`npm run 2fa`). **Obligatoria en producción.** |
| `ADMIN_SESION_MINUTOS` | Minutos sin uso tras los que se cierra la sesión del panel (30 por defecto; como máximo dura 8 horas). |
| `DATOS_CLAVE` | Clave que cifra los correos y WhatsApp guardados (`npm run clave`). **Obligatoria en producción.** |
| `IP_SALT` | Sal para guardar las IP como hash (`npm run sal`). |
| `NODE_ENV` | `production` al publicar: HTTPS estricto, cookie `__Host-` segura, verificación en dos pasos obligatoria y sirve `dist/`. |
| `SITIO_URL` | Dominio público, por ejemplo `https://tudominio.com` (para `robots.txt` y `sitemap.xml`). |
| `PORT`, `TRUST_PROXY` | Puerto y, detrás de Caddy, Nginx o Cloudflare, `TRUST_PROXY=1` para que los límites usen la IP real. |
| `DB_PATH` | Archivo de la base de datos SQLite. |
| `RESPALDOS`, `RESPALDOS_DIR`, `RESPALDOS_CONSERVAR` | Respaldo diario automático (activo por defecto, conserva 14). |
| `RESPALDO_CLAVE` | Con SMTP, envía cada día una copia **cifrada** del respaldo a tu correo (fuera del servidor). |
| `CORS_ORIGINS` | Solo si el sitio está en otro dominio que la API: dominios permitidos, separados por coma. |
| `LIMITE_CONTACTO_*`, `LIMITE_GLOBAL_POR_MINUTO` | Solicitudes del formulario por IP (5 cada 15 min) y peticiones por minuto a todo el sitio (600). |
| `SMTP_*`, `CORREO_DESTINO`, `CORREO_REMITENTE` | Correos de solicitudes nuevas, errores nuevos y respaldos cifrados (opcional). |
| `WHATSAPP_NUMERO`, `LOG_LEVEL` | Número para los enlaces de respuesta y nivel del registro. |

`ADMIN_TOKEN` (el token en texto) solo se acepta para desarrollo; en producción avisa al arrancar.

## Arquitectura

Un solo servidor sencillo (sin microservicios ni frameworks pesados), separado en capas para que cada cosa se pueda cambiar sin tocar las demás:

```
rutas (HTTP)  →  servicios (reglas de negocio)  →  repositorios (base de datos)
routes/           servicios/                        repositorios/
```

- **Rutas:** solo reciben la petición, validan con zod y responden.
- **Servicios:** antispam y duplicados de solicitudes, entrada al panel (token, código y sesiones) y monitoreo de errores. No saben nada de Express.
- **Repositorios:** las únicas consultas SQL, todas preparadas, con índices para los filtros y paginación (máximo 100 por página). Sin consultas dentro de bucles (N+1).
- **Sitio:** HTML, CSS y JavaScript; los textos y proyectos están en `js/contenido.js`, separados de las animaciones.

## Backend

Express 5 + SQLite (`node:sqlite`, incluido en Node 22.13+, sin dependencias nativas).

| Método | Ruta | Qué hace |
| --- | --- | --- |
| GET | `/api/salud` | Estado del servicio y de la base de datos |
| GET | `/api/servicios` | Opciones del formulario (servicios, presupuestos, plazos) |
| POST | `/api/contacto` | Recibe una solicitud de cotización |
| POST | `/api/errores` | Recibe los errores de JavaScript del navegador de los visitantes |
| GET | `/api/admin/acceso` | Indica si el panel pide el código de verificación |
| POST / DELETE | `/api/admin/sesion` | Entrar (token + código) y salir: pone y borra la cookie de sesión |
| GET | `/api/admin/estadisticas` | Totales por estado y servicio, últimos 30 días y errores |
| GET | `/api/admin/solicitudes` | Lista con filtros `estado`, `q`, `pagina`, `porPagina` |
| GET / PATCH / DELETE | `/api/admin/solicitudes/:id` | Detalle con historial, cambiar `estado` y `notas`, borrar |
| GET | `/api/admin/exportar` | Descarga CSV para Excel |
| GET / DELETE | `/api/admin/errores` | Errores del sitio y marcarlos como revisados |
| GET | `/api/admin/respaldo` | Descarga una copia completa de la base de datos |
| GET | `/robots.txt`, `/sitemap.xml` | Para buscadores, con el dominio de `SITIO_URL` |

Las rutas de `/api/admin` (menos `acceso` y `sesion`) exigen la cookie de sesión.

## Seguridad

**Ataques comunes**
- **Inyección SQL:** todas las consultas son preparadas; nunca se arma SQL con texto del usuario.
- **XSS:** el sitio y el panel muestran todo como texto, nunca como HTML, y la CSP estricta solo permite scripts propios, los dos CDN y el import map autorizado por hash. Se comprobó en el navegador que un script inyectado queda bloqueado.
- **CSRF:** la sesión vive en una cookie `SameSite=Strict`, y además el servidor rechaza cualquier cambio que no venga del propio sitio (`Sec-Fetch-Site` / `Origin`).
- **CORS:** cerrado; ningún otro dominio puede usar la API desde un navegador (nunca `*`).
- **Validación:** todo se valida en el servidor con zod, aunque el navegador ya lo haya revisado.
- **Fuerza bruta y saturación:** límite global de peticiones por IP, límite del formulario, del monitoreo de errores y bloqueo del panel tras 10 intentos fallidos.
- **Errores:** el visitante solo ve "Algo falló de nuestro lado" con un número de referencia; los detalles quedan en el registro privado y en el panel.
- **Subida de archivos:** el sitio no acepta archivos, así que ese riesgo no existe.

**Sesiones y credenciales**
- Los correos y WhatsApp de los clientes se guardan **cifrados** (AES-256-GCM) con `DATOS_CLAVE`, que no está en la base ni en los respaldos. El panel los muestra y los busca igual. Los anteriores se cifran solos en el primer arranque. Los nombres y mensajes no se cifran.
- El token del panel se guarda como **hash scrypt** (resistente a ataques con GPU), nunca en texto. Los secretos se pueden leer de archivos (Docker Secrets) en vez de variables.
- **Verificación en dos pasos** con códigos de un solo uso.
- La sesión es una llave nueva en cada inicio (rotación), en una cookie **HttpOnly** (JavaScript no la puede leer), **Secure** y con prefijo `__Host-` en producción. Se cierra tras 30 minutos sin uso o a las 8 horas.
- El panel no guarda nada en `localStorage` ni `sessionStorage`.
- **Control de acceso (IDOR):** cada petición del panel se revisa en el servidor; los identificadores son UUID y no hay datos de otros usuarios a los que saltar.

**Servidor e infraestructura**
- Nunca se sirven `.git`, `.env`, respaldos, bases de datos, registros ni mapas de código (`.map`).
- Cabeceras con Helmet: sin `X-Powered-By`, `frame-ancestors 'none'` (contra clickjacking), HSTS, `Permissions-Policy`.
- **Contenedor inmutable y con el mínimo de privilegios:** usuario sin privilegios, sistema de archivos de solo lectura, sin capacidades extra; solo `/app/data` es escribible.
- **HTTPS con Caddy** (`docker-compose.yml`): certificado gratis y renovado solo, HTTP redirige a HTTPS y la app no queda expuesta a internet. Cada proyecto en su contenedor y en su puerto interno, así no chocan con otros sitios del mismo servidor.
- Las IP se guardan como hash con sal y los registros no guardan datos del formulario.

**Contra el robo de código**
- Lo importante corre en el servidor; `npm run build` publica el JavaScript y el CSS minificados, sin comentarios ni mapas de código; licencia con todos los derechos reservados.

## Medidas avanzadas: qué se aplicó y qué no hace falta

| Medida | Decisión |
| --- | --- |
| Compilar el frontend a WebAssembly | No. El JavaScript del sitio son animaciones (GSAP, Three.js) que no ganan nada en WebAssembly, el sitio pesaría más y WebAssembly también se puede descompilar. La lógica valiosa ya está en el servidor y el código público sale minificado. |
| mTLS (certificados de cliente) | No para los visitantes (un sitio público no puede pedirles certificados). Para el panel ya hay verificación en dos pasos; si algún día lo usa un equipo, se puede agregar `client_auth` en Caddy. |
| Servidores inmutables | **Sí:** imagen Docker de solo lectura que se reemplaza completa en cada versión, sin cambios a mano en el servidor. |
| RASP | No hace falta a esta escala: son agentes comerciales para sistemas grandes. Aquí lo cubren la validación estricta, la CSP, los límites, el bloqueo de archivos y el monitoreo de errores. |
| Gestión dinámica de secretos (Vault) | Se cubre con secretos en archivos (Docker Secrets o los del hosting) y el token guardado como hash. Vault sería sobreingeniería para un solo servidor. |

## SEO, accesibilidad y estados de la interfaz

- Título, descripción, Open Graph, `alt` en todas las imágenes, un solo `h1`, `lang="es"` y datos estructurados (`ProfessionalService`) para Google.
- `robots.txt` (bloquea `/admin/` y `/api/`) y `sitemap.xml` con el dominio real.
- El contenido principal está en el HTML desde el servidor; las animaciones se agregan encima.
- Diseño responsive (probado en celular), enlace para saltar al contenido, campos con etiqueta y navegación con teclado. Una prueba revisa que no falten `alt` ni etiquetas.
- El formulario muestra "Enviando…", errores por campo y la alternativa por WhatsApp; el panel muestra estado de carga, listas vacías y avisos si algo no carga.

## Respaldos

- El servidor crea un respaldo al arrancar y después cada 24 horas en `data/respaldos/` (se conservan 14). Cada respaldo se comprueba al crearlo: se abre, se revisa su integridad y se cuentan las solicitudes.
- **Fuera del servidor:** con `RESPALDO_CLAVE` y SMTP, cada respaldo llega a tu correo cifrado con AES-256-GCM. Sin la clave no se puede leer y si alguien lo modifica, se detecta. También está el botón **Descargar respaldo** en el panel.
- Copia manual: `npm run respaldo`.
- Los correos y WhatsApp van cifrados también dentro del respaldo: para leerlos hace falta la misma `DATOS_CLAVE`. Guárdala en tu gestor de contraseñas, nunca junto a los respaldos; si se pierde, esos datos no se recuperan. Los respaldos hechos antes de activar el cifrado siguen siendo legibles hasta que se reemplazan.
- Restaurar (con el servidor detenido): `npm run restaurar -- ruta/al/respaldo --confirmar`. Acepta el respaldo normal o el cifrado (con `RESPALDO_CLAVE`) y antes guarda una copia de la base actual.
- Las pruebas crean, cifran y restauran respaldos en cada cambio.

## Monitoreo de errores

- Si algo falla en el navegador de un visitante (`js/vigia.js`) o en el servidor, queda en **Errores del sitio** dentro del panel, agrupado y con cuántas veces pasó. No se guardan datos personales.
- Con SMTP configurado llega un correo la primera vez que aparece cada error (como máximo uno cada 15 minutos).
- `GET /api/salud` sirve para un monitor de disponibilidad externo (por ejemplo UptimeRobot).

## Cómo publicar cambios (nunca editar en el servidor)

1. Haz el cambio en tu computadora, en una rama: `git switch -c mi-cambio`.
2. Revísalo con `npm run dev` y corre `npm test` (y `npm run documento` si cambiaste `public/`).
3. Sube la rama y abre un pull request. GitHub Actions corre las pruebas en Node 22 y 24, revisa dependencias vulnerables, prueba la imagen Docker y el despliegue con HTTPS.
4. Cuando todo pase, une el pull request a `main` (está protegida) y publica desde ahí.

Para un entorno de pruebas (staging), levanta el mismo `docker-compose.yml` en otro dominio y con otros secretos antes de pasarlo a producción.

## Dependencias al día

- Dependabot abre cada semana pull requests con actualizaciones de npm, y cada mes de GitHub Actions y Docker. GitHub además avisa de vulnerabilidades y bloquea envíos que contengan claves.
- `npm audit` corre en cada cambio. Solo hay 6 dependencias de producción: express, helmet, express-rate-limit, compression, zod y nodemailer. La verificación en dos pasos, el hash del token, el cifrado, los respaldos y el monitoreo usan solo módulos incluidos en Node.

## Pruebas

```
npm test
```

Más de 100 pruebas: formulario, panel, verificación en dos pasos, cookie de sesión, CSRF, hash del token, secretos en archivos, respaldos (normales y cifrados) y restauración, errores, archivos prohibidos, CORS, límites, SEO, accesibilidad básica, sitio minificado, secretos en el repositorio, imágenes, enlaces rotos y `documento.html` al día.

## Publicar

**Con tu propio servidor (VPS), recomendado:**

1. Firewall: deja abiertos solo el 80, el 443 y SSH.
   ```
   sudo ufw default deny incoming
   sudo ufw allow 80,443/tcp
   sudo ufw allow 22/tcp      # o el puerto SSH que uses
   sudo ufw enable
   ```
   Entra por SSH solo con llave (`PasswordAuthentication no` en `/etc/ssh/sshd_config`).
2. Apunta tu dominio a la IP del servidor.
3. Crea los secretos (en tu PC con `npm run token`, `npm run 2fa`, `npm run sal` y `npm run clave`) y guárdalos en el servidor:
   ```
   mkdir secretos
   nano secretos/admin_token_hash      # solo el valor de ADMIN_TOKEN_HASH
   nano secretos/admin_totp_secret     # solo el valor de ADMIN_TOTP_SECRET
   nano secretos/ip_salt               # el resultado de npm run sal
   nano secretos/datos_clave           # el resultado de npm run clave (guárdalo también en tu gestor de contraseñas)
   sudo chown 1000:1000 secretos/* && chmod 400 secretos/*
   ```
4. Arranca todo:
   ```
   DOMINIO=tudominio.com docker compose up -d --build
   ```
   Caddy saca el certificado HTTPS solo y lo renueva. Para actualizar: `git pull` y el mismo comando.

**En un hosting con Node** (Render, Railway…): `npm ci && npm run build` y `npm start`, con las variables en su panel de secretos y `TRUST_PROXY=1`.

Opcional: Cloudflare delante para ocultar la IP del servidor y filtrar bots.

## Estructura

```
public/                    El sitio web (código fuente)
  index.html               Todas las secciones y el formulario de cotización
  documento.html           Todo el sitio en un archivo (se genera con npm run documento)
  css/styles.css           Estilos
  js/contenido.js          Textos editables: proyectos, fichas y sitios de "Más Proyectos"
  js/contacto.js           Formulario de cotización
  js/retrato.js            Intro: tu retrato hecho de partículas sobre estrellas (WebGL)
  js/galeria.js            Galería infinita de proyectos: clic en la imagen abre el proyecto
  js/vigia.js              Avisa al servidor de errores en el navegador
  admin/                   Panel de solicitudes
  assets/img/              Imágenes, todas en .webp
  assets/img/galeria/      Capturas grandes (1200 px) de la galería; una por proyecto
  assets/img/intro/        Tu foto de la intro (de ella salen las partículas del retrato)
dist/                      El sitio minificado para publicar (npm run build, no se sube a Git)
server/
  index.js                 Arranque, respaldos programados y apagado ordenado
  app.js                   Aplicación Express (une las capas)
  config.js                Variables de entorno y secretos validados
  db.js                    SQLite y migraciones
  routes/                  Rutas públicas, de administración y SEO
  servicios/               Reglas de negocio: solicitudes, acceso al panel y monitoreo
  repositorios/            Acceso a datos (solicitudes y errores)
  middleware/              Seguridad, límites, autenticación y registro
  lib/                     Validación, dos pasos, credenciales, sesiones, cifrado, respaldos, correo, CSV y registro
deploy/Caddyfile           HTTPS y proxy con Caddy
docker-compose.yml         App + Caddy con secretos en archivos
scripts/                   build, documento, token, 2fa, sal, respaldo y restaurar
tests/                     Pruebas (node:test + supertest)
```

## Imágenes pendientes

| Archivo | Qué es | Mientras tanto se muestra |
| --- | --- | --- |
| `public/assets/img/marca/logo.webp` | Tu logo (moneda con `</>`) | `logo.svg`, una versión vectorial |

Después de cambiar algo en `public/`, regenera el documento único con `npm run documento`.
