# Web Systems Agency

Agencia y portafolio de desarrollo web, software y apps móviles de Alejandro Reyes: el sitio y su backend de solicitudes de cotización.

[English](README.md)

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

## Backend

Express 5 + SQLite (`node:sqlite`, incluido en Node 22.13+, sin dependencias nativas).

| Método | Ruta | Qué hace |
| --- | --- | --- |
| GET | `/api/salud` | Estado del servicio y de la base de datos |
| GET | `/api/servicios` | Opciones del formulario (servicios, presupuestos, plazos) |
| POST | `/api/contacto` | Recibe una solicitud de cotización |
| GET | `/api/admin/estadisticas` | Totales por estado y servicio, últimos 30 días |
| GET | `/api/admin/solicitudes` | Lista con filtros `estado`, `q`, `pagina`, `porPagina` |
| GET | `/api/admin/solicitudes/:id` | Detalle con historial de cambios |
| PATCH | `/api/admin/solicitudes/:id` | Cambia `estado` y `notas` |
| DELETE | `/api/admin/solicitudes/:id` | Borra la solicitud y sus datos |
| GET | `/api/admin/exportar` | Descarga CSV para Excel |

Las rutas `/api/admin` piden `Authorization: Bearer <ADMIN_TOKEN>`.

**Seguridad y calidad**
- Validación de cada campo con mensajes claros (zod) y límite de 16 KB por petición.
- Antispam sin captchas: campo trampa, envíos de menos de 3 s, mensajes con muchos enlaces y duplicados en 10 minutos.
- Límite de solicitudes por IP y bloqueo tras 10 intentos fallidos de entrar al panel.
- Token del panel comparado en tiempo constante; panel desactivado si no hay `ADMIN_TOKEN`.
- Cabeceras de seguridad con Helmet y una CSP propia: solo scripts del sitio, los CDN usados y el import map autorizado por hash.
- Las IP se guardan como hash con sal, nunca en claro; los registros no guardan datos del formulario.
- Consultas preparadas (sin inyección SQL), CSV protegido contra fórmulas y correos sin inyección de cabeceras.
- Solo se sirve la carpeta `public/`; nunca el código del servidor, `.env` ni la base de datos.
- Registro en JSON con identificador por petición, apagado ordenado y migraciones versionadas.
- Aviso por correo de cada solicitud nueva si configuras SMTP (opcional).

## Pruebas

```
npm test
```

31 pruebas del formulario, el panel, la seguridad y el servidor. GitHub Actions las corre en Node 22 y 24 y además construye la imagen Docker y comprueba que responda.

## Publicar

Cualquier hosting con Node 22.13 o superior, o con Docker:

```
docker build -t websystemsagency .
docker run -d -p 3000:3000 -v wsa-datos:/app/data --env-file .env websystemsagency
```

Detrás de Nginx o Cloudflare, define `TRUST_PROXY=1` para que el límite por IP use la IP real.

## Estructura

```
public/                    El sitio web
  index.html               Todas las secciones y el formulario de cotización
  documento.html           Todo el sitio en un archivo (se genera con npm run documento)
  css/styles.css           Estilos
  js/contenido.js          Textos editables: proyectos, fichas y sitios de "Programo donde sea"
  js/contacto.js           Formulario de cotización
  admin/                   Panel de solicitudes
  assets/img/              Imágenes, todas en .webp
server/
  index.js                 Arranque y apagado ordenado
  app.js                   Aplicación Express
  config.js                Variables de entorno validadas
  db.js                    SQLite y migraciones
  repositorios/            Acceso a datos
  routes/                  Rutas públicas y de administración
  middleware/              Seguridad, límites, autenticación y registro
  lib/                     Validación, catálogo, correo, CSV y registro
tests/                     Pruebas (node:test + supertest)
```

## Imágenes pendientes

| Archivo | Qué es | Mientras tanto se muestra |
| --- | --- | --- |
| `public/assets/img/marca/logo.webp` | Tu logo (moneda con `</>`) | `logo.svg`, una versión vectorial |
| `public/assets/img/hero/escritorio.webp` | Tu foto programando en el escritorio | La foto del restaurante |

Después de cambiar algo en `public/`, regenera el documento único con `npm run documento`.
