/*
 * Contenido editable de Web Systems Agency.
 * Cambia aquí los textos, proyectos, fichas y lugares sin tocar la lógica de las animaciones.
 */
window.WSA_CONTENT = {
  marca: 'Web Systems Agency',

  // Proyectos que aparecen en las páginas 3D animadas y en la lista de proyectos.
  // "pagina" es una captura vertical (480×840) y "escritorio" una horizontal (768×432).
  proyectos: [
    {
      nombre: 'Jeniffer Photography',
      tipo: 'Sitio web',
      descripcion: 'Sitio para una fotógrafa de bodas, quinceaños y cumpleaños en Nicaragua, con reservas por WhatsApp.',
      stack: ['Node.js', 'Three.js', 'GSAP'],
      pagina: 'assets/img/proyectos/jeniffer-photography-pagina.webp',
      escritorio: 'assets/img/proyectos/jeniffer-photography-escritorio.webp',
      url: ''
    },
    {
      nombre: 'Huevos Habibí',
      tipo: 'Sitio web',
      descripcion: 'Sitio para una granja de San Ramón, Matagalpa: su historia, sus productos y cómo hacer pedidos.',
      stack: ['HTML', 'CSS', 'JavaScript'],
      pagina: 'assets/img/proyectos/huevos-habibi-pagina.webp',
      escritorio: 'assets/img/proyectos/huevos-habibi-escritorio.webp',
      url: ''
    },
    {
      nombre: 'Cruz Renovations',
      tipo: 'Landing page',
      descripcion: 'Landing para una empresa de remodelación en California, con páginas prerenderizadas para buscadores.',
      stack: ['Vite', 'TypeScript', 'Playwright'],
      pagina: 'assets/img/proyectos/cruz-renovations-pagina.webp',
      escritorio: 'assets/img/proyectos/cruz-renovations-escritorio.webp',
      url: ''
    },
    {
      nombre: 'Aftermath',
      tipo: 'Aplicación web',
      descripcion: 'Simulador que muestra las consecuencias de una decisión antes de tomarla.',
      stack: ['Node.js', 'JavaScript', 'SVG'],
      pagina: 'assets/img/proyectos/aftermath-pagina.webp',
      escritorio: 'assets/img/proyectos/aftermath-escritorio.webp',
      url: ''
    },
    {
      nombre: 'Web Performance Autopsy',
      tipo: 'Software open source',
      descripcion: 'Herramienta que explica por qué una web carga lento y qué conviene arreglar primero.',
      stack: ['TypeScript', 'CLI', 'Chrome DevTools'],
      pagina: 'assets/img/proyectos/web-performance-autopsy-pagina.webp',
      escritorio: 'assets/img/proyectos/web-performance-autopsy-escritorio.webp',
      url: 'https://github.com/AleReyes77/web-performance-autopsy'
    }
  ],

  // Fichas que giran en el fondo de la sección de proyectos (36 = cuadrícula de 6×6).
  // "codigo" va en la cara oscura; "valor" en la cara azul (lo que gana el cliente).
  fichas: [
    { codigo: '<html>', valor: 'Sitios web a medida' },
    { codigo: 'React', valor: 'Interfaces rápidas' },
    { codigo: 'Next.js', valor: 'SEO desde el día uno' },
    { codigo: 'Node.js', valor: 'APIs y backend' },
    { codigo: 'TypeScript', valor: 'Menos errores en producción' },
    { codigo: 'Flutter', valor: 'Apps iOS y Android' },
    { codigo: 'React Native', valor: 'Una app, dos tiendas' },
    { codigo: 'Swift', valor: 'Apps nativas iOS' },
    { codigo: 'Kotlin', valor: 'Apps nativas Android' },
    { codigo: 'Python', valor: 'Automatiza tareas' },
    { codigo: 'PostgreSQL', valor: 'Datos bien ordenados' },
    { codigo: 'Docker', valor: 'Despliegues repetibles' },
    { codigo: 'git push', valor: 'Avances cada semana' },
    { codigo: 'npm run build', valor: 'Carga en segundos' },
    { codigo: '200 OK', valor: 'Sitio siempre arriba' },
    { codigo: '✓ tests', valor: 'Pruebas automáticas' },
    { codigo: 'CI/CD', valor: 'Publicar sin miedo' },
    { codigo: 'HTTPS', valor: 'Seguro por defecto' },
    { codigo: 'a11y', valor: 'Accesible para todos' },
    { codigo: 'UX/UI', valor: 'Fácil de usar' },
    { codigo: 'Figma', valor: 'Prototipo antes del código' },
    { codigo: 'Stripe', valor: 'Cobros en línea' },
    { codigo: 'WhatsApp API', valor: 'Reservas por WhatsApp' },
    { codigo: 'AWS', valor: 'Crece contigo' },
    { codigo: 'Firebase', valor: 'Datos en tiempo real' },
    { codigo: 'GSAP', valor: 'Animaciones que venden' },
    { codigo: 'Three.js', valor: 'Experiencias 3D' },
    { codigo: 'LCP < 2.5s', valor: 'Google lo premia' },
    { codigo: 'README.md', valor: 'Documentación incluida' },
    { codigo: '/admin', valor: 'Tú editas tu contenido' },
    { codigo: '{ }', valor: 'Código propio, sin plantillas' },
    { codigo: 'git clone', valor: 'El código es tuyo' },
    { codigo: 'uptime', valor: 'Soporte después de publicar' },
    { codigo: 'sprint', valor: 'Entregas por etapas' },
    { codigo: 'bug → fix', valor: 'Correcciones incluidas' },
    { codigo: 'deploy', valor: 'De la idea a producción' }
  ],

  // Sección "Programo donde sea": cards flotantes con sitios web que he hecho.
  // Agrega o quita sitios aquí; las capturas van en assets/img/webs/ en formato .webp.
  dondeSea: {
    frases: ['PROGRAMO DONDE SEA', 'ENTREGO A TIEMPO', 'CERO EXCUSAS', 'HECHO A MANO'],
    sitios: [
      {
        nombre: 'Dra. Valentina Reyes',
        tipo: 'Abogada',
        texto: 'Sitio para una abogada de derecho corporativo y civil, con consulta gratuita desde la portada.',
        etiquetas: ['Servicios', 'Testimonios', 'Contacto'],
        img: 'assets/img/webs/abogada-valentina-reyes.webp'
      },
      {
        nombre: 'Ferretería Alisson',
        tipo: 'Ferretería',
        texto: 'Catálogo con buscador y carrito para una ferretería de Ciudad Darío, Matagalpa.',
        etiquetas: ['Productos', 'Carrito', 'Galería'],
        img: 'assets/img/webs/ferreteria-alisson.webp'
      },
      {
        nombre: 'Arctic',
        tipo: 'Arquitectura',
        texto: 'Portafolio de un estudio de arquitectura e interiorismo, con una ficha por proyecto.',
        etiquetas: ['Proyectos', 'Interiorismo', 'Estudio'],
        img: 'assets/img/webs/arctic.webp'
      },
      {
        nombre: 'Alchemico',
        tipo: 'Restaurante',
        texto: 'Sitio para un restaurante italiano moderno, con su menú y galería de platos.',
        etiquetas: ['Menú', 'Galería', 'Italiano'],
        img: 'assets/img/webs/alchemico.webp'
      },
      {
        nombre: 'Skand Villae',
        tipo: 'Arquitectura 3D',
        texto: 'Presentación de una villa con concepto, planos y un modelo 3D que se gira 360°.',
        etiquetas: ['Three.js', '360°', 'Planos'],
        img: 'assets/img/webs/skand-villae.webp'
      },
      {
        nombre: 'Vanguard Cut',
        tipo: 'Barbería',
        texto: 'Sitio para una barbería moderna con servicios, galería, testimonios y reservas.',
        etiquetas: ['Reservas', 'Servicios', 'Galería'],
        img: 'assets/img/webs/vanguard-cut.webp'
      },
      {
        nombre: 'Web 2025 Evolución',
        tipo: 'Sitio tecnológico',
        texto: 'Sitio con asistente virtual en chat, portafolio, precios y blog.',
        etiquetas: ['Chatbot', 'React', 'Three.js'],
        img: 'assets/img/webs/web-2025-evolucion.webp'
      }
    ]
  }
};
