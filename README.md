# Web Systems Agency

Agency and portfolio site for web, software and mobile app development by Alejandro Reyes, with its own backend for quote requests.

[Español](README.es.md) · © 2026 Alejandro Reyes. All rights reserved (see [LICENSE](LICENSE)).

## Run it

```
npm install
cp .env.example .env
npm run token      # paste the output into ADMIN_TOKEN in .env
npm run dev
```

Open http://localhost:3000 for the site and http://localhost:3000/admin for the request dashboard.
To preview only the design, open `public/documento.html` directly; its quote form then falls back to WhatsApp.

## Environment variables

Set them in `.env` locally or in your host's settings. They are **never** committed.

| Variable | Purpose |
| --- | --- |
| `ADMIN_TOKEN` | Dashboard key (24+ characters, `npm run token`). The dashboard is off without it. |
| `ADMIN_TOTP_SECRET` | Two-factor authentication for the dashboard (`npm run 2fa`). **Required in production.** |
| `IP_SALT` | Salt for hashed IP addresses (`npm run token`). |
| `NODE_ENV` | `production` when deployed: strict HTTPS, required 2FA and serving `dist/`. |
| `PORT`, `TRUST_PROXY` | Port, and `TRUST_PROXY=1` behind Cloudflare or Nginx so rate limits see the real IP. |
| `DB_PATH` | SQLite database file. |
| `RESPALDOS`, `RESPALDOS_DIR`, `RESPALDOS_CONSERVAR` | Automatic daily backups (on by default, keeps 14). |
| `CORS_ORIGINS` | Only when the site and the API are on different domains: allowed origins, comma-separated. |
| `LIMITE_CONTACTO_MAXIMO`, `LIMITE_CONTACTO_MINUTOS` | Requests per IP (5 every 15 minutes by default). |
| `SMTP_*`, `CORREO_DESTINO`, `CORREO_REMITENTE` | Optional email alerts for new requests and new errors. |
| `WHATSAPP_NUMERO`, `LOG_LEVEL` | Number for reply links and log level. |

## Backend

Express 5 and SQLite through the built-in `node:sqlite` module (Node 22.13+, no native dependencies).

| Method | Route | Purpose |
| --- | --- | --- |
| GET | `/api/salud` | Health check (service and database) |
| GET | `/api/servicios` | Form options (services, budgets, timelines) |
| POST | `/api/contacto` | Receives a quote request |
| POST | `/api/errores` | Receives JavaScript errors from visitors' browsers |
| GET | `/api/admin/acceso` | Tells the login form whether a 2FA code is required |
| POST / DELETE | `/api/admin/sesion` | Sign in (token + code) and sign out |
| GET | `/api/admin/estadisticas` | Totals by status and service, last 30 days and errors |
| GET | `/api/admin/solicitudes` | List with `estado`, `q`, `pagina`, `porPagina` filters |
| GET / PATCH / DELETE | `/api/admin/solicitudes/:id` | Detail with history, update `estado` and `notas`, delete |
| GET | `/api/admin/exportar` | Excel-friendly CSV export |
| GET / DELETE | `/api/admin/errores` | Site errors, and marking them as reviewed |
| GET | `/api/admin/respaldo` | Downloads a full database backup |

`/api/admin` routes (except `acceso` and `sesion`) require `Authorization: Bearer <session key>`.

## Security

- No credentials in the code: everything lives in environment variables. A test checks every change for committed secrets, `.env` files, databases and backups.
- User input is never trusted: zod validation, prepared statements (no SQL injection) and text-only rendering in the site and dashboard (no XSS). Formula-safe CSV and header-injection-safe emails.
- Access is checked on the server for every dashboard request, not just in the UI.
- Two-factor authentication (single-use 6-digit TOTP codes), 8-hour sessions and a lockout after 10 failed attempts. The long token is never stored in the browser.
- Strict CSP (own scripts, the two CDNs in use and the import map by hash), `frame-ancestors 'none'`, HSTS and `Permissions-Policy`.
- Closed CORS: other domains cannot use the API from a browser, even with a cloned interface.
- `.git`, `.env`, backups, databases, logs and source maps are never served.
- Least-privilege Docker image: non-root user, read-only code, tested in CI with `--read-only --cap-drop=ALL`.
- IP addresses stored as salted hashes; logs never include form data.

**Code protection:** business logic runs on the server; `npm run build` produces `dist/` with minified JavaScript and CSS, no comments and no source maps, which is what production serves. The code is licensed with all rights reserved. Anything that runs in a browser can be viewed, so the full source stays private only if the GitHub repository is private.

## Backups and monitoring

- A verified backup is created on startup and every 24 hours in `data/respaldos/` (14 kept). Run `npm run respaldo` for a manual one, or use **Descargar respaldo** in the dashboard for an off-server copy. Restore with the server stopped: `npm run restaurar -- <file> --confirmar`.
- Browser errors (`js/vigia.js`) and server errors appear under **Errores del sitio** in the dashboard, grouped and counted, without personal data. With SMTP configured, the first occurrence of each error sends an email (at most one every 15 minutes).

## Workflow

Never edit files on the live server. Work on a branch, run `npm test`, open a pull request and merge once GitHub Actions passes (tests on Node 22 and 24, `npm audit` and a hardened Docker smoke test). Dependabot opens weekly npm updates and monthly GitHub Actions and Docker updates.

## Tests

```
npm test
```

84 tests covering the form, the dashboard API, 2FA, backup and restore, error monitoring, blocked files, CORS, the minified build, committed secrets, images, broken links and an up-to-date `documento.html`.

## Deploy

Any host with Node 22.13+ (run `npm run build` before `npm start`), or Docker:

```
docker build -t websystemsagency .
docker run -d -p 3000:3000 -v wsa-data:/app/data --env-file .env \
  --read-only --cap-drop=ALL --security-opt=no-new-privileges websystemsagency
```

Putting Cloudflare (or another WAF) in front hides the server IP and filters bots and attacks; set `TRUST_PROXY=1`.

## Stack

Static HTML, CSS and ES modules; GSAP 3.13 (ScrollTrigger, SplitText), Lenis and Three.js 0.170 from CDNs through an import map. Node.js, Express 5, SQLite, zod, Helmet and Nodemailer on the server; esbuild for the production build.
