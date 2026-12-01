# Web Systems Agency

Agencia y portafolio de desarrollo web, software y apps móviles de Alejandro Reyes.

[English](README.md)

## Cómo verlo

- **Rápido:** abre `public/documento.html` con doble clic. Es el sitio completo en un solo archivo (necesita internet para las librerías y las fuentes).
- **En VS Code:** abre esta carpeta, instala la extensión recomendada **Live Server** y haz clic derecho en `public/index.html` → *Open with Live Server*.
  `index.html` no funciona con doble clic porque usa módulos de JavaScript.

## Estructura

```
public/                    El sitio web
  index.html               Estructura de todas las secciones
  documento.html           Todo el sitio en un archivo (se genera, no lo edites a mano)
  css/styles.css           Estilos
  js/contenido.js          Textos editables: proyectos, fichas que giran y sitios de "Programo donde sea"
  js/nucleo.js             Scroll suave (Lenis) y GSAP
  js/hero.js               Zoom por la ventana del avión + slit reveal
  js/proyectos.js          Páginas isométricas, tipeo con glitch, fichas que giran y figuras 3D
  js/donde-sea.js          Cards flotantes en 3D con los sitios hechos
  js/spotlight.js          Sección de contacto con la tira de imágenes
  js/footer.js             Anillo azul e íconos del footer
  assets/img/              Imágenes, todas en .webp
scripts/generar-documento.mjs   Genera public/documento.html
```

## Imágenes pendientes

Guarda estos archivos en `.webp` con estos nombres exactos; el sitio los toma solos:

| Archivo | Qué es | Mientras tanto se muestra |
| --- | --- | --- |
| `public/assets/img/marca/logo.webp` | Tu logo (moneda con `</>`) | `logo.svg`, una versión vectorial |
| `public/assets/img/hero/escritorio.webp` | Tu foto programando en el escritorio | La foto del restaurante |

## Después de editar

Si cambias `public/index.html`, `public/css/` o `public/js/`, vuelve a generar el documento único:

```
npm run documento
```
