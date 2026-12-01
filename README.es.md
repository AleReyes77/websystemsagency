# Web Systems Agency

Agencia y portafolio de desarrollo web, software y apps móviles de Alejandro Reyes: el sitio y su backend de solicitudes de cotización.

[English](README.md) · © 2026 Alejandro Reyes. Todos los derechos reservados (ver [LICENSE](LICENSE)).

## Cómo verlo

- **Sitio + backend (recomendado):**
  ```
  npm install
  cp .env.example .env      # en Windows: copy .env.example .env
  npm run token             # copia el resultado en ADMIN_TOKEN dentro de .env
  npm run dev
  ```
  Abre http://localhost:3000 (sitio) y http://localhost:3000/admin (panel de solicitudes).
- **Solo el diseño:** abre `public/documento.html` con doble clic. El formulario, en ese caso, ofrece enviar la solicitud por WhatsApp.
- **VS Code con Live Server:** clic derecho en `public/index.html` → *Open with Live Server* (sin backend).

## Variables de entorno

Se definen en `.env` (local) o en la configuración del hosting. **Nunca** se suben a GitHub.

| Variable | Para qué sirve |
| --- | --- |
| `ADMIN_TOKEN` | Clave del panel `/admin` (mínimo 24 caracteres, se genera con `npm run token`). Sin ella el panel está apagado. |
| `ADMIN_TOTP_SECRET` | Verificación en dos pasos del panel (`npm run 2fa`). **Obligatoria en producción.** |
| `IP_SALT` | Sal para guardar las IP como hash (`npm run token`). |
| `NODE_ENV` | `production` al publicar: activa HTTPS estricto, exige la verificación en dos pasos y sirve `dist/`. |
| `PORT`, `TRUST_PROXY` | Puerto y, detrás de Cloudflare o Nginx, `TRUST_PROXY=1` para que el límite por IP use la IP real. |
| `DB_PATH` | Archivo de la base de datos SQLite. |
| `RESPALDOS`, `RESPALDOS_DIR`, `RESPALDOS_CONSERVAR` | Respaldo diario automático (activo por defecto, conserva 14). |
| `CORS_ORIGINS` | Solo si el sitio está en otro dominio que la API: dominios permitidos, separados por coma. |
| `LIMITE_CONTACTO_MAXIMO`, `LIMITE_CONTACTO_MINUTOS` | Solicitudes por IP (por defecto 5 cada 15 min). |
| `SMTP_*`, `CORREO_DESTINO`, `CORREO_REMITENTE` | Aviso por correo de solicitudes nuevas y de errores nuevos (opcional). |
| `WHATSAPP_NUMERO`, `LOG_LEVEL` | Número para los enlaces de respuesta y nivel del registro. |

## Backend

Express 5 + SQLite (`node:sqlite`, incluido en Node 22.13+, sin dependencias nativas).

| Método | Ruta | Qué hace |
| --- | --- | --- |
| GET | `/api/salud` | Estado del servicio y de la base de datos |
| GET | `/api/servicios` | Opciones del formulario (servicios, presupuestos, plazos) |
| POST | `/api/contacto` | Recibe una solicitud de cotización |
| POST | `/api/errores` | Recibe los errores de JavaScript del navegador de los visitantes |
| GET | `/api/admin/acceso` | Indica si el panel pide el código de verificación |
| POST / DELETE | `/api/admin/sesion` | Entrar (token + código) y salir del panel |
| GET | `/api/admin/estadisticas` | Totales por estado y servicio, últimos 30 días y errores |
| GET | `/api/admin/solicitudes` | Lista con filtros `estado`, `q`, `pagina`, `porPagina` |
| GET / PATCH / DELETE | `/api/admin/solicitudes/:id` | Detalle con historial, cambiar `estado` y `notas`, borrar |
| GET | `/api/admin/exportar` | Descarga CSV para Excel |
| GET / DELETE | `/api/admin/errores` | Errores del sitio y marcarlos como revisados |
| GET | `/api/admin/respaldo` | Descarga una copia completa de la base de datos |

Las rutas de `/api/admin` (menos `acceso` y `sesion`) piden `Authorization: Bearer <llave de sesión>`.

## Seguridad

**Contra hackeos**
- Ninguna contraseña ni llave en el código: todo va en variables de entorno. Una prueba revisa en cada cambio que no se haya subido ningún secreto, `.env`, base de datos ni respaldo.
- Nada que llega del formulario se da por seguro: cada campo se valida con zod, las consultas son preparadas (sin inyección SQL) y el sitio y el panel muestran los datos como texto, nunca como HTML (sin XSS). El CSV está protegido contra fórmulas y los correos contra inyección de cabeceras.
- El servidor revisa los permisos en cada petición del panel, no solo la interfaz.
- Panel con **verificación en dos pasos** (código de 6 dígitos de una app de autenticación, que no se puede reutilizar), sesiones que vencen a las 8 horas y bloqueo tras 10 intentos fallidos. El token largo nunca queda guardado en el navegador.
- CSP estricta: solo scripts propios, los dos CDN que usa y el import map autorizado por hash. También `frame-ancestors 'none'`, HSTS y `Permissions-Policy`.
- CORS cerrado: otro dominio no puede usar la API desde un navegador, aunque copie la interfaz.
- Nunca se sirven `.git`, `.env`, respaldos, bases de datos, registros ni mapas de código (`.map`). Solo se publica la carpeta del sitio.
- Docker con el mínimo de permisos: usuario sin privilegios, código de solo lectura y probado en la integración continua con `--read-only --cap-drop=ALL`.
- Las IP se guardan como hash con sal y los registros no guardan datos del formulario.

**Contra el robo de código**
- Lo importante (validación, antispam, datos y panel) corre en el servidor; el navegador solo recibe el resultado.
- `npm run build` genera `dist/`: el JavaScript y el CSS salen minificados y sin comentarios, el HTML sin comentarios y nunca se generan mapas de código fuente. En producción se sirve `dist/`.
- El código tiene licencia con todos los derechos reservados (`LICENSE`).
- Todo lo que corre en un navegador se puede ver. Para que nadie lea el código fuente completo, el repositorio de GitHub debe ser privado.

## Respaldos

- El servidor crea un respaldo al arrancar y después cada 24 horas en `data/respaldos/` (se conservan 14). Cada respaldo se comprueba al crearlo: se abre, se revisa su integridad y se cuentan las solicitudes.
- Copia manual: `npm run respaldo`. Para guardarlo fuera del servidor: botón **Descargar respaldo** en el panel.
- Restaurar (con el servidor detenido): `npm run restaurar -- data/respaldos/respaldo-AAAA-MM-DD.db --confirmar`. Antes de reemplazar la base de datos guarda una copia de la actual.
- Las pruebas restauran un respaldo en cada cambio para comprobar que funciona.

## Monitoreo de errores

- Si algo falla en el navegador de un visitante (`js/vigia.js`) o en el servidor, queda en **Errores del sitio** dentro del panel, agrupado y con cuántas veces pasó. No se guardan datos personales.
- Con SMTP configurado llega un correo la primera vez que aparece cada error (como máximo uno cada 15 minutos).
- `GET /api/salud` sirve para un monitor de disponibilidad externo (por ejemplo UptimeRobot).

## Cómo publicar cambios (nunca editar en el servidor)

1. Haz el cambio en tu computadora, en una rama: `git switch -c mi-cambio`.
2. Revísalo con `npm run dev` y corre `npm test` (y `npm run documento` si cambiaste `public/`).
3. Sube la rama y abre un pull request. GitHub Actions corre las pruebas en Node 22 y 24, revisa dependencias vulnerables y prueba la imagen Docker.
4. Cuando todo pase, une el pull request a `main` y el hosting publica desde ahí.

Para un entorno de pruebas (staging), publica la misma imagen con otra base de datos y otro dominio antes de pasarla a producción.

## Dependencias al día

- Dependabot (`.github/dependabot.yml`) abre cada semana pull requests con actualizaciones de npm, y cada mes de GitHub Actions y Docker.
- `npm audit` corre en cada cambio. Solo hay 6 dependencias de producción, cada una con un motivo claro: express, helmet, express-rate-limit, compression, zod y nodemailer. La verificación en dos pasos, los respaldos y el monitoreo usan solo módulos incluidos en Node.

## Pruebas

```
npm test
```

84 pruebas: formulario, panel, verificación en dos pasos, respaldos y restauración, errores, archivos prohibidos, CORS, sitio minificado, secretos en el repositorio, imágenes, enlaces rotos y `documento.html` al día.

## Publicar

Cualquier hosting con Node 22.13 o superior (ejecuta `npm run build` antes de `npm start`), o con Docker:

```
docker build -t websystemsagency .
docker run -d -p 3000:3000 -v wsa-datos:/app/data --env-file .env \
  --read-only --cap-drop=ALL --security-opt=no-new-privileges websystemsagency
```

Recomendado: poner Cloudflare (u otro WAF) delante del servidor para ocultar su IP y frenar bots y ataques, con `TRUST_PROXY=1`.

## Estructura

```
public/                    El sitio web (código fuente)
  index.html               Todas las secciones y el formulario de cotización
  documento.html           Todo el sitio en un archivo (se genera con npm run documento)
  css/styles.css           Estilos
  js/contenido.js          Textos editables: proyectos, fichas y sitios de "Más Proyectos"
  js/contacto.js           Formulario de cotización
  js/vigia.js              Avisa al servidor de errores en el navegador
  admin/                   Panel de solicitudes
  assets/img/              Imágenes, todas en .webp
dist/                      El sitio minificado para publicar (npm run build, no se sube a Git)
server/
  index.js                 Arranque, respaldos programados y apagado ordenado
  app.js                   Aplicación Express
  config.js                Variables de entorno validadas
  db.js                    SQLite y migraciones
  repositorios/            Acceso a datos (solicitudes y errores)
  routes/                  Rutas públicas y de administración
  middleware/              Seguridad, límites, autenticación y registro
  lib/                     Validación, verificación en dos pasos, sesiones, respaldos, correo, CSV y registro
scripts/                   build, documento, 2fa, respaldo y restaurar
tests/                     Pruebas (node:test + supertest)
```

## Imágenes pendientes

| Archivo | Qué es | Mientras tanto se muestra |
| --- | --- | --- |
| `public/assets/img/marca/logo.webp` | Tu logo (moneda con `</>`) | `logo.svg`, una versión vectorial |

Después de cambiar algo en `public/`, regenera el documento único con `npm run documento`.
