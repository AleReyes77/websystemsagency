# Web Systems Agency

Agency and portfolio site for web, software and mobile app development by Alejandro Reyes, with its own backend for quote requests.

[Español](README.es.md) · © 2026 Alejandro Reyes. All rights reserved (see [LICENSE](LICENSE)).

## Run it

```
npm install
cp .env.example .env
npm run token      # keep the token; paste the ADMIN_TOKEN_HASH=… line into .env
npm run dev
```

Open http://localhost:3000 for the site and http://localhost:3000/admin for the request dashboard.
To preview only the design, open `public/documento.html` directly; its quote form then falls back to WhatsApp.

## Environment variables

Set them in `.env` locally or in your host's secret settings; they are **never** committed. Any secret can also be read from a file with `NAME_FILE=/path` (Docker Secrets).

| Variable | Purpose |
| --- | --- |
| `ADMIN_TOKEN_HASH` | scrypt hash of the dashboard token (`npm run token`). You keep the token; the server only stores the hash. |
| `ADMIN_TOTP_SECRET` | Two-factor authentication (`npm run 2fa`). **Required in production.** |
| `ADMIN_SESION_MINUTOS` | Idle minutes before the dashboard session closes (30; 8 hours at most). |
| `DATOS_CLAVE` | Key that encrypts stored emails and WhatsApp numbers (`npm run clave`). **Required in production.** |
| `IP_SALT` | Salt for hashed IP addresses (`npm run sal`). |
| `NODE_ENV` | `production`: strict HTTPS, `__Host-` secure cookie, required 2FA, serves `dist/`. |
| `SITIO_URL` | Public origin, e.g. `https://yourdomain.com`, for `robots.txt` and `sitemap.xml`. |
| `PORT`, `TRUST_PROXY` | Port, and `TRUST_PROXY=1` behind Caddy, Nginx or Cloudflare. |
| `DB_PATH` | SQLite database file. |
| `RESPALDOS`, `RESPALDOS_DIR`, `RESPALDOS_CONSERVAR` | Automatic daily backups (on by default, keeps 14). |
| `RESPALDO_CLAVE` | With SMTP, emails an **encrypted** copy of each daily backup (off-server). |
| `CORS_ORIGINS` | Only when the site and the API are on different domains. |
| `LIMITE_CONTACTO_*`, `LIMITE_GLOBAL_POR_MINUTO` | Form requests per IP (5 per 15 min) and requests per minute to the whole site (600). |
| `SMTP_*`, `CORREO_DESTINO`, `CORREO_REMITENTE` | Optional emails for new requests, new errors and encrypted backups. |
| `WHATSAPP_NUMERO`, `LOG_LEVEL` | Number for reply links and log level. |

## Architecture

One simple server (no microservices, no heavy frameworks), split into layers: `routes/` (HTTP only) → `servicios/` (business rules: quote requests, dashboard access, error monitoring) → `repositorios/` (the only SQL, all prepared statements, indexed and paginated, no N+1 queries).

## Backend

| Method | Route | Purpose |
| --- | --- | --- |
| GET | `/api/salud` | Health check (service and database) |
| GET | `/api/servicios` | Form options |
| POST | `/api/contacto` | Receives a quote request |
| POST | `/api/errores` | Receives JavaScript errors from visitors' browsers |
| GET | `/api/admin/acceso` | Whether the login form needs a 2FA code |
| POST / DELETE | `/api/admin/sesion` | Sign in (token + code) and sign out; sets and clears the session cookie |
| GET | `/api/admin/estadisticas` | Totals by status and service, last 30 days and errors |
| GET | `/api/admin/solicitudes` | List with `estado`, `q`, `pagina`, `porPagina` filters |
| GET / PATCH / DELETE | `/api/admin/solicitudes/:id` | Detail with history, update `estado` and `notas`, delete |
| GET | `/api/admin/exportar` | Excel-friendly CSV export |
| GET / DELETE | `/api/admin/errores` | Site errors, and marking them as reviewed |
| GET | `/api/admin/respaldo` | Downloads a full database backup |
| GET | `/robots.txt`, `/sitemap.xml` | For search engines, using `SITIO_URL` |

## Security

- **SQL injection:** prepared statements only. **XSS:** text-only rendering plus a strict CSP (own scripts, two CDNs, import map by hash). **CSRF:** `SameSite=Strict` session cookie plus a same-site check (`Sec-Fetch-Site` / `Origin`) on every change. **CORS:** closed, never `*`.
- Server-side zod validation, global and per-route rate limits, a lockout after 10 failed sign-ins, generic error messages for visitors, and no file uploads.
- Dashboard token stored as a **scrypt hash**; secrets readable from files; **single-use TOTP codes**; a new session key on every sign-in in an **HttpOnly, Secure, `__Host-`** cookie that expires after 30 idle minutes or 8 hours; nothing in `localStorage` or `sessionStorage`.
- Client emails and WhatsApp numbers are **encrypted at rest** (AES-256-GCM) with `DATOS_CLAVE`, which is never stored in the database or its backups. Dashboard search still works. Existing rows are encrypted on the first start. Names and messages are not encrypted.
- `.git`, `.env`, backups, databases, logs and source maps are never served. Helmet headers (no `X-Powered-By`, `frame-ancestors 'none'`, HSTS).
- **Immutable, least-privilege container** (read-only filesystem, non-root, no capabilities) behind **Caddy** with automatic HTTPS, HTTP→HTTPS redirect and the app never exposed directly.
- Code protection: business logic on the server; the published JavaScript and CSS are minified, without comments or source maps; all rights reserved.

WebAssembly, mTLS for visitors, RASP agents and Vault were evaluated and left out as over-engineering for a single-server site; see the Spanish README for the reasoning.

## SEO, accessibility and UI states

Title, description, Open Graph, `alt` on every image, a single `h1`, JSON-LD (`ProfessionalService`), `robots.txt` and `sitemap.xml`. Responsive layout, skip link, labelled fields and keyboard navigation. Loading, empty and error states in the form and the dashboard.

## Backups and monitoring

- A verified backup on startup and every 24 hours (14 kept). With `RESPALDO_CLAVE` and SMTP, each one is emailed encrypted with AES-256-GCM. Manual: `npm run respaldo`; download from the dashboard; restore (plain or encrypted) with the server stopped: `npm run restaurar -- <file> --confirmar`.
- Backups need the same `DATOS_CLAVE` to be read: keep it in your password manager, never next to them. If it is lost, those emails and numbers cannot be recovered. Backups made before encryption stay readable until they rotate out.
- Browser and server errors appear under **Errores del sitio** in the dashboard, without personal data, with an optional email on first occurrence.

## Workflow

Never edit files on the live server. Work on a branch, run `npm test`, open a pull request and merge into the protected `main` once GitHub Actions passes (tests on Node 22 and 24, `npm audit`, a hardened Docker smoke test and an HTTPS deployment test with Caddy). Dependabot keeps npm, GitHub Actions and Docker up to date.

## Tests

```
npm test
```

Over 100 tests: form, dashboard, 2FA, session cookie, CSRF, token hash, file secrets, plain and encrypted backup and restore, error monitoring, blocked files, CORS, rate limits, SEO, basic accessibility, minified build, committed secrets, images, broken links and an up-to-date `documento.html`.

## Deploy

On a VPS: open only ports 80, 443 and SSH (`ufw`), use SSH keys, point your domain to the server, put the secrets in `secretos/` (`npm run token`, `npm run 2fa`, `npm run sal`, `npm run clave` → `secretos/datos_clave`) and run:

```
DOMINIO=yourdomain.com docker compose up -d --build
```

Caddy obtains and renews the HTTPS certificate. On a Node host: `npm ci && npm run build`, then `npm start` with the variables in its secret settings and `TRUST_PROXY=1`.

## Stack

Static HTML, CSS and ES modules; GSAP 3.13, Lenis and Three.js 0.170 from CDNs. Node.js, Express 5, SQLite, zod, Helmet and Nodemailer on the server; esbuild for the production build; Caddy for HTTPS.
