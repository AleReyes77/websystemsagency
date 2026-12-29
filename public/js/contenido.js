/*
 * Contenido editable de Web Systems Agency.
 * Cambia aquí los textos, proyectos, fichas y lugares sin tocar la lógica de las animaciones.
 */
window.WSA_CONTENT = {
  marca: 'Web Systems Agency',

  // Proyectos y repositorios de GitHub que aparecen en las páginas 3D animadas y en las cards.
  // "pagina" es una captura vertical (480×840) y "escritorio" una horizontal (768×432), ambas .webp.
  // "url": adónde lleva el botón "Ver proyecto" (el sitio publicado o el repositorio).
  // "privado": 'repositorio' muestra "Repositorio privado" y 'proyecto' muestra "Proyecto privado" (sin enlace).
  proyectos: [
    {
      nombre: 'Jeniffer Photography',
      tipo: 'Sitio web',
      descripcion: 'Sitio para una fotógrafa de bodas, quinceaños y cumpleaños en Nicaragua, con galerías 3D y reservas por WhatsApp.',
      stack: ['Node.js', 'Three.js', 'GSAP'],
      pagina: 'assets/img/proyectos/jeniffer-photography-pagina.webp',
      escritorio: 'assets/img/proyectos/jeniffer-photography-escritorio.webp',
      url: 'https://github.com/AleReyes77/jeniffer-photography-web'
    },
    {
      nombre: 'Huevos Habibí',
      tipo: 'Sitio web',
      descripcion: 'Sitio para una granja de San Ramón, Matagalpa: su historia, sus productos y cómo hacer pedidos.',
      stack: ['HTML', 'CSS', 'JavaScript'],
      pagina: 'assets/img/proyectos/huevos-habibi-pagina.webp',
      escritorio: 'assets/img/proyectos/huevos-habibi-escritorio.webp',
      url: 'https://github.com/AleReyes77/granja-habibi-web'
    },
    {
      nombre: 'Cruz Renovations',
      tipo: 'Landing page',
      descripcion: 'Landing para una empresa de remodelación en California, con formulario de presupuestos y páginas prerenderizadas para buscadores.',
      stack: ['React', 'TypeScript', 'PHP'],
      pagina: 'assets/img/proyectos/cruz-renovations-pagina.webp',
      escritorio: 'assets/img/proyectos/cruz-renovations-escritorio.webp',
      privado: 'repositorio'
    },
    {
      nombre: 'Adaptive Interface Engine',
      tipo: 'Software open source',
      descripcion: 'Motor que adapta la interfaz a cómo la usa cada persona: explica más simple tras una confusión, ayuda tras errores y confirma con más cuidado las acciones delicadas.',
      stack: ['Next.js', 'React', 'TypeScript'],
      pagina: 'assets/img/proyectos/adaptive-interface-engine-pagina.webp',
      escritorio: 'assets/img/proyectos/adaptive-interface-engine-escritorio.webp',
      url: 'https://adaptive-interface-engine.vercel.app'
    },
    {
      nombre: 'ClientHub',
      tipo: 'Aplicación web',
      descripcion: 'Portal de clientes para freelancers y agencias: proyectos, tareas, archivos y tickets, con roles y una vista privada para cada cliente.',
      stack: ['Next.js', 'Express', 'PostgreSQL'],
      pagina: 'assets/img/proyectos/clienthub-pagina.webp',
      escritorio: 'assets/img/proyectos/clienthub-escritorio.webp',
      url: 'https://github.com/AleReyes77/clienthub'
    },
    {
      nombre: 'Aftermath',
      tipo: 'Aplicación web',
      descripcion: 'Simulador que muestra las consecuencias de una decisión antes de tomarla y cuándo se vuelve caro cambiar de rumbo.',
      stack: ['Node.js', 'JavaScript', 'SVG'],
      pagina: 'assets/img/proyectos/aftermath-pagina.webp',
      escritorio: 'assets/img/proyectos/aftermath-escritorio.webp',
      url: 'https://github.com/AleReyes77/aftermath'
    },
    {
      nombre: 'Adversary Memory Lab',
      tipo: 'Software open source',
      descripcion: 'Laboratorio que recuerda las condiciones exactas en que cada defensa resistió o falló, juzga cada resultado contra el presente y evita que una conclusión se reutilice fuera de las condiciones en que se demostró.',
      stack: ['TypeScript', 'Node.js', 'SARIF'],
      pagina: 'assets/img/proyectos/adversary-memory-lab-pagina.webp',
      escritorio: 'assets/img/proyectos/adversary-memory-lab-escritorio.webp',
      url: 'https://github.com/AleReyes77/adversary-memory-lab'
    },
    {
      nombre: 'NULL VECTOR',
      tipo: 'Software open source',
      descripcion: 'Encuentra las zonas donde una evaluación de seguridad no sabe lo suficiente: mapea lo que se sabe y lo que no, revisa si la evidencia respalda las conclusiones y ordena lo desconocido por su riesgo.',
      stack: ['TypeScript', 'Node.js', 'SARIF'],
      pagina: 'assets/img/proyectos/null-vector-pagina.webp',
      escritorio: 'assets/img/proyectos/null-vector-escritorio.webp',
      url: 'https://github.com/AleReyes77/null-vector'
    },
    {
      nombre: 'The Missing Layer',
      tipo: 'Software open source',
      descripcion: 'Descubre lo que falta para que un sistema funcione: genera los escenarios de falla de un diseño y señala las respuestas, verificaciones y responsables que nadie construyó.',
      stack: ['TypeScript', 'Node.js', 'SARIF'],
      pagina: 'assets/img/proyectos/the-missing-layer-pagina.webp',
      escritorio: 'assets/img/proyectos/the-missing-layer-escritorio.webp',
      url: 'https://github.com/AleReyes77/missing-layer'
    },
    {
      nombre: 'Web Performance Autopsy',
      tipo: 'Software open source',
      descripcion: 'Herramienta que explica por qué una web carga lento y qué conviene arreglar primero.',
      stack: ['TypeScript', 'CLI', 'Chrome DevTools'],
      pagina: 'assets/img/proyectos/web-performance-autopsy-pagina.webp',
      escritorio: 'assets/img/proyectos/web-performance-autopsy-escritorio.webp',
      url: 'https://github.com/AleReyes77/web-performance-autopsy'
    },
    {
      nombre: 'Ghost Work',
      tipo: 'Software open source',
      descripcion: 'Detector de trabajo invisible: reconstruye, desde los registros de eventos, el trabajo oculto alrededor de los procesos oficiales de una empresa.',
      stack: ['TypeScript', 'Node.js', 'Dashboard'],
      pagina: 'assets/img/proyectos/ghost-work-pagina.webp',
      escritorio: 'assets/img/proyectos/ghost-work-escritorio.webp',
      url: 'https://github.com/AleReyes77/ghost-work'
    },
    {
      nombre: 'Phantom State',
      tipo: 'Software open source',
      descripcion: 'Encuentra los estados de seguridad a los que un sistema nunca debería llegar: roles, sesiones, servicios y cachés revisados con model checking.',
      stack: ['Python', 'Z3', 'TypeScript'],
      pagina: 'assets/img/proyectos/phantom-state-pagina.webp',
      escritorio: 'assets/img/proyectos/phantom-state-escritorio.webp',
      url: 'https://github.com/AleReyes77/phantom-state'
    },
    {
      nombre: 'Interface Archaeology',
      tipo: 'Software open source',
      descripcion: 'Análisis estático y mapas interactivos de arquitectura para proyectos React y Next.js: componentes, flujos de datos, APIs y el impacto de cada cambio.',
      stack: ['Next.js', 'React Flow', 'TypeScript'],
      pagina: 'assets/img/proyectos/interface-archaeology-pagina.webp',
      escritorio: 'assets/img/proyectos/interface-archaeology-escritorio.webp',
      url: 'https://github.com/AleReyes77/interface-archaeology'
    },
    {
      nombre: 'Web Systems Agency',
      tipo: 'Este sitio',
      descripcion: 'Portafolio de la agencia con animaciones 3D y un backend propio para las solicitudes de cotización y su panel de administración.',
      stack: ['Three.js', 'GSAP', 'Express'],
      pagina: 'assets/img/proyectos/websystemsagency-pagina.webp',
      escritorio: 'assets/img/proyectos/websystemsagency-escritorio.webp',
      url: 'https://github.com/AleReyes77/websystemsagency'
    },
    {
      nombre: 'Web 2025 Evolución',
      tipo: 'Sitio interactivo',
      descripcion: 'Sitio tecnológico con partículas y gráficos 3D, asistente virtual en chat, portafolio, precios y blog.',
      stack: ['Three.js', 'Particles.js', 'JavaScript'],
      pagina: 'assets/img/proyectos/web-2025-evolucion-pagina.webp',
      escritorio: 'assets/img/proyectos/web-2025-evolucion-escritorio.webp',
      url: 'https://github.com/AleReyes77/Classic-Interactive-Web-Proyect'
    },
    {
      nombre: 'NovaVisionWeb',
      tipo: 'Portafolio',
      descripcion: 'Portafolio de desarrollador full-stack con proyectos destacados, servicios y contacto.',
      stack: ['HTML', 'CSS', 'JavaScript'],
      pagina: 'assets/img/proyectos/novavisionweb-pagina.webp',
      escritorio: 'assets/img/proyectos/novavisionweb-escritorio.webp',
      url: 'https://github.com/AleReyes77/-Proyecto-Portafolio-2026'
    },
    {
      nombre: 'Jeniffer Photography 2.0',
      tipo: 'Sitio web',
      descripcion: 'Segunda edición del sitio de la fotógrafa, en morado y negro, con portafolio de retratos.',
      stack: ['HTML', 'CSS', 'JavaScript'],
      pagina: 'assets/img/proyectos/jeniffer-photography-v2-pagina.webp',
      escritorio: 'assets/img/proyectos/jeniffer-photography-v2-escritorio.webp',
      url: 'https://github.com/AleReyes77/Jeniffer-Photography-Edition-2.0'
    },
    {
      nombre: 'Jeniffer Photography 1.0',
      tipo: 'Sitio web',
      descripcion: 'Primera versión del sitio: diseño holográfico, carrusel interactivo, partículas y modo claro u oscuro.',
      stack: ['Three.js', 'GSAP', 'CSS'],
      pagina: 'assets/img/proyectos/jeniffer-photography-v1-pagina.webp',
      escritorio: 'assets/img/proyectos/jeniffer-photography-v1-escritorio.webp',
      url: 'https://github.com/AleReyes77/Jeniffer-Photography'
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

  // Sección "Más Proyectos": cards flotantes con más sitios web que he hecho.
  // Agrega o quita sitios aquí; las capturas van en assets/img/webs/ en formato .webp.
  dondeSea: {
    frases: ['MÁS PROYECTOS', 'ENTREGO A TIEMPO', 'CERO EXCUSAS', 'HECHO A MANO'],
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
