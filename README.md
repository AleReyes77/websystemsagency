# Web Systems Agency

Agency and portfolio site for web, software and mobile app development by Alejandro Reyes, with its own backend for quote requests.

[Español](README.es.md)

## Run it

```
npm install
cp .env.example .env
npm run token      # paste the output into ADMIN_TOKEN in .env
npm run dev
```

Open http://localhost:3000 for the site and http://localhost:3000/admin for the request dashboard.
To preview only the design, open `public/documento.html` directly; its quote form then falls back to WhatsApp.

## Backend

Express 5 and SQLite through the built-in `node:sqlite` module (Node 22.13+, no native dependencies).

| Method | Route | Purpose |
| --- | --- | --- |
| GET | `/api/salud` | Health check (service and database) |
| GET | `/api/servicios` | Form options (services, budgets, timelines) |
| POST | `/api/contacto` | Receives a quote request |
| GET | `/api/admin/estadisticas` | Totals by status and service, last 30 days |
| GET | `/api/admin/solicitudes` | List with `estado`, `q`, `pagina`, `porPagina` filters |
| GET | `/api/admin/solicitudes/:id` | Detail with change history |
| PATCH | `/api/admin/solicitudes/:id` | Updates `estado` and `notas` |
| DELETE | `/api/admin/solicitudes/:id` | Permanently deletes a request |
| GET | `/api/admin/exportar` | Excel-friendly CSV export |

`/api/admin` routes require `Authorization: Bearer <ADMIN_TOKEN>`.

**Security**
- Per-field validation (zod) with readable messages and a 16 KB body limit.
- Captcha-free spam filtering: honeypot field, sub-3-second submissions, link-heavy messages and 10-minute duplicates.
- Per-IP rate limits and a lockout after 10 failed admin attempts.
- Constant-time token comparison; the dashboard is disabled when `ADMIN_TOKEN` is unset.
- Helmet headers and a tailored CSP: only first-party scripts, the CDNs in use and the import map allowed by hash.
- IP addresses stored as salted hashes; request logs never include form data.
- Prepared statements, formula-safe CSV export and header-injection-safe email notifications.
- Only `public/` is served; server code, `.env` and the database are never exposed.
- Structured JSON logs with request IDs, graceful shutdown and versioned migrations.
- Optional email notification for every new request (SMTP).

## Tests

```
npm test
```

31 tests covering the form, the dashboard API, security headers and static serving. GitHub Actions runs them on Node 22 and 24, then builds and smoke-tests the Docker image.

## Deploy

Any host with Node 22.13+, or Docker:

```
docker build -t websystemsagency .
docker run -d -p 3000:3000 -v wsa-data:/app/data --env-file .env websystemsagency
```

Behind Nginx or Cloudflare, set `TRUST_PROXY=1` so rate limits see the real client IP.

## Stack

Static HTML, CSS and ES modules; GSAP 3.13 (ScrollTrigger, SplitText), Lenis and Three.js 0.170 from CDNs through an import map. Node.js, Express 5, SQLite, zod, Helmet and Nodemailer on the server.
