/*
 * Footer: el anillo azul (tu código) se dibuja cuando el footer entra en pantalla,
 * y después de 5,5 s empieza a girar lento. Los íconos tipo app entran a la vez.
 */
const { reduced } = window.WSA;

const footer = document.querySelector(".site-footer");
const ring = footer.querySelector(".ring");

const io = new IntersectionObserver(
  (entries) => {
    if (!entries[0].isIntersecting) return;
    io.disconnect();
    footer.classList.add("loading-done");
    if (!reduced) setTimeout(() => ring.classList.add("spin"), 5500);
  },
  { threshold: 0.35 }
);
io.observe(footer);
