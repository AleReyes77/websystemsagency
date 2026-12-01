# Web Systems Agency

Agency and portfolio site for web, software and mobile app development by Alejandro Reyes.

[Español](README.es.md)

## Preview

- **Quick:** open `public/documento.html` in a browser. It is the whole site in one file (it needs an internet connection for the libraries and fonts).
- **VS Code:** open this folder, install the recommended **Live Server** extension and use *Open with Live Server* on `public/index.html`.
  `index.html` does not work from `file://` because it uses JavaScript modules.

## Structure

```
public/                    The website
  index.html               All sections
  documento.html           The whole site in one file (generated, do not edit by hand)
  css/styles.css           Styles
  js/contenido.js          Editable content: projects, flipping tiles and the "Programo donde sea" sites
  js/nucleo.js             Smooth scroll (Lenis) and GSAP setup
  js/hero.js               Airplane-window zoom + slit reveal hero
  js/proyectos.js          Isometric pages, glitch typing, flipping tiles and 3D glyphs
  js/donde-sea.js          Floating 3D cards with delivered sites
  js/spotlight.js          Contact section with the cursor-following image strip
  js/footer.js             Blue ring and app-style icons
  assets/img/              Images, all in .webp
scripts/generar-documento.mjs   Builds public/documento.html
```

## Stack

Static HTML, CSS and ES modules. GSAP 3.13 (ScrollTrigger, SplitText), Lenis and Three.js 0.170 are loaded from CDNs through an import map.

## After editing

Rebuild the single-file version:

```
npm run documento
```
