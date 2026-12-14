// @ts-nocheck

// Coverflow "apilado" para los dos carruseles: las tarjetas vecinas se meten
// detras de la central (stretch las acerca, depth y scale las alejan) en vez
// de quedar en fila y cortadas por el borde del carrusel. Las que estan a mas
// de una posicion se desvanecen por CSS. Con movimiento reducido, efecto plano.
const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const reduceMotion = () => motionQuery.matches;

// En escritorio el carrusel es mas ancho (CSS), las vecinas se separan mas y
// se ven dos por lado; en movil, una por lado y bien juntas.
const desktopQuery = window.matchMedia('(min-width: 1024px)');

const stackedCoverflow = () => ({
  rotate: 28,
  stretch: desktopQuery.matches ? '48%' : '62%',
  depth: 160,
  scale: 0.86,
  modifier: 1,
  slideShadows: false,
});

// Desvanece las tarjetas que quedan fuera de la pila visible, en vez de
// dejarlas asomar cortadas por el borde.
function fadeFarSlides(swiper) {
  const limit = desktopQuery.matches ? 2 : 1;
  swiper.slides.forEach((slide) => {
    slide.style.opacity = Math.abs(slide.progress) > limit + 0.5 ? '0' : '';
  });
}

// Aplica la pila a un carrusel y la recalcula al cruzar el corte de escritorio.
function stackSwiper(swiper) {
  if (swiper.params.effect !== 'coverflow') return;
  fadeFarSlides(swiper);
  desktopQuery.addEventListener('change', () => {
    Object.assign(swiper.params.coverflowEffect, stackedCoverflow());
    swiper.update();
    fadeFarSlides(swiper);
  });
}

// El autoplay solo corre cuando el carrusel esta a la vista, la pestana visible
// y el foco de teclado no esta dentro. Swiper no lo desactiva del todo con
// prefers-reduced-motion, por eso se pasa autoplay: false en ese caso.
function autoplayWhileVisible(swiper) {
  if (reduceMotion() || !swiper.autoplay || !('IntersectionObserver' in window)) return;
  const el = swiper.el;
  let visible = false;
  // Se consulta el foco real en cada sync: el loop de Swiper mueve slides en
  // el DOM y un flag manual podia quedarse pegado si el slide enfocado se movia.
  const sync = () => {
    const run = visible && !reduceMotion() && !el.querySelector(':focus-visible');
    if (run !== swiper.autoplay.running) swiper.autoplay[run ? 'start' : 'stop']();
  };
  new IntersectionObserver(
    (entries) => {
      visible = entries[entries.length - 1].isIntersecting;
      sync();
    },
    { rootMargin: '100px' }
  ).observe(el);
  el.addEventListener('focusin', sync);
  el.addEventListener('focusout', () => setTimeout(sync, 0));
  motionQuery.addEventListener('change', sync);
}

const A11Y_MESSAGES = {
  prevSlideMessage: 'Diapositiva anterior',
  nextSlideMessage: 'Diapositiva siguiente',
  firstSlideMessage: 'Esta es la primera diapositiva',
  lastSlideMessage: 'Esta es la última diapositiva',
  paginationBulletMessage: 'Ir a la diapositiva {{index}}',
};

function initializeSwiper() {
  if (typeof Swiper === 'undefined') return;

  const swiper = new Swiper(".mySwiper", {
    effect: reduceMotion() ? "slide" : "coverflow",
    direction: "horizontal",
    centeredSlides: true,
    slidesPerView: "auto",
    watchSlidesProgress: true,
    coverflowEffect: stackedCoverflow(),
    on: { progress: fadeFarSlides },

    loop: true,
    autoplay: reduceMotion()
      ? false
      : {
          delay: 2000,
          disableOnInteraction: false,
          pauseOnMouseEnter: true,
        },

    pagination: {
      el: '.swiper-pagination',
      clickable: true,
    },

    grabCursor: true,
    // onlyInViewport evita que las flechas muevan la galeria desde el hero, y
    // pageUpDown: false deja que AvPag/RePag hagan scroll normal de la pagina.
    keyboard: {
      enabled: true,
      onlyInViewport: true,
      pageUpDown: false,
    },
    a11y: A11Y_MESSAGES,
  });

  stackSwiper(swiper);
  autoplayWhileVisible(swiper);
}

// Carrusel de guias: mismo coverflow que la galeria, infinito. El marcado
// trae la lista dos veces para que el loop tenga tarjetas de sobra; los
// puntos de abajo son propios y cuentan solo las guias reales.
function initializeGuidesSwiper() {
  const el = document.querySelector('.guides-swiper');
  if (typeof Swiper === 'undefined' || !el) return;

  const total = el.querySelectorAll('.swiper-slide:not([aria-hidden])').length;
  const dotsEl = el.querySelector('.guides-pagination');
  const dots = Array.from({ length: total }, () => dotsEl.appendChild(document.createElement('span')));
  const paintDots = (s) => dots.forEach((d, i) => d.classList.toggle('is-active', i === s.realIndex % total));

  const swiper = new Swiper(el, {
    effect: reduceMotion() ? 'slide' : 'coverflow',
    centeredSlides: true,
    slidesPerView: 'auto',
    spaceBetween: reduceMotion() ? 16 : 0,
    loop: true,
    slideToClickedSlide: true,
    grabCursor: true,

    autoplay: reduceMotion()
      ? false
      : {
          delay: 3500,
          disableOnInteraction: false,
          pauseOnMouseEnter: true,
        },

    watchSlidesProgress: true,
    coverflowEffect: stackedCoverflow(),

    keyboard: {
      enabled: true,
      onlyInViewport: true,
      pageUpDown: false,
    },
    a11y: {
      ...A11Y_MESSAGES,
      // El DOM trae la lista dos veces por el loop; sin esto anuncia "1 / 8".
      slideLabelMessage: `{{index}} de ${total}`,
    },

    on: {
      init: paintDots,
      realIndexChange: paintDots,
      progress: fadeFarSlides,
    },
  });
  paintDots(swiper);
  stackSwiper(swiper);
  autoplayWhileVisible(swiper);
}

// Vista previa de proyectos: al pasar el raton (o enfocar con teclado) sobre
// una tarjeta, copia su captura y su pie a un unico elemento fijo y lo coloca
// encima de la tarjeta. Solo en dispositivos con hover real.
function initializeProjectPeek() {
  const cards = document.querySelectorAll('.project-card');
  if (!cards.length || !window.matchMedia('(hover: hover)').matches) return;

  const peek = document.createElement('div');
  peek.className = 'project-peek';
  peek.setAttribute('aria-hidden', 'true');
  document.body.appendChild(peek);

  let current = null;

  const place = () => {
    if (!current) return;
    const r = current.getBoundingClientRect();
    const w = peek.offsetWidth;
    const h = peek.offsetHeight;
    const left = Math.min(Math.max(8, r.left + r.width / 2 - w / 2), window.innerWidth - w - 8);
    // Encima de la tarjeta; si no cabe arriba, debajo.
    let top = r.top - h + 20;
    if (top < 72) top = r.bottom - 20;
    peek.style.left = `${Math.round(left)}px`;
    peek.style.top = `${Math.round(top)}px`;
  };

  const show = (card) => {
    const source = card.querySelector('.project-preview');
    if (!source) return;
    current = card;
    const img = source.querySelector('img');
    const caption = source.querySelector('.project-preview-caption');
    peek.replaceChildren();
    if (img) {
      const clone = img.cloneNode();
      clone.loading = 'eager';
      peek.appendChild(clone);
    }
    if (caption) {
      const cap = document.createElement('span');
      cap.className = 'project-peek-caption';
      cap.textContent = caption.textContent;
      peek.appendChild(cap);
    }
    place();
    const img2 = peek.querySelector('img');
    if (img2 && !img2.complete) img2.addEventListener('load', place, { once: true });
    peek.classList.add('is-visible');
  };

  const hide = (card) => {
    if (current !== card) return;
    current = null;
    peek.classList.remove('is-visible');
  };

  cards.forEach((card) => {
    card.addEventListener('pointerenter', () => show(card));
    card.addEventListener('pointerleave', () => hide(card));
    card.addEventListener('focus', () => show(card));
    card.addEventListener('blur', () => hide(card));
  });

  window.addEventListener('scroll', place, { passive: true });
  window.addEventListener('resize', place);

  // Las capturas viven dentro de .project-preview (display:none) con
  // loading="lazy", asi que el primer hover tenia que descargarlas en ese
  // momento. Se calientan cuando Proyectos esta por entrar en pantalla.
  const previews = [...document.querySelectorAll('.project-preview img')];
  const warm = [];
  const warmPreviews = () => {
    for (const img of previews) {
      const preload = new Image();
      preload.decoding = 'async';
      preload.fetchPriority = 'low';
      if (img.sizes) preload.sizes = img.sizes;
      if (img.srcset) preload.srcset = img.srcset;
      preload.src = img.currentSrc || img.src;
      warm.push(preload);
    }
  };
  const projects = document.querySelector('#projects');
  if (projects && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        warmPreviews();
      },
      { rootMargin: '400px' }
    );
    observer.observe(projects);
  } else {
    warmPreviews();
  }
}

function initializeRevealObserver() {
  const revealEls = document.querySelectorAll('.reveal, .reveal-left, .reveal-right, .reveal-scale');
  if (!revealEls.length) return;

  // threshold 0 + margen inferior: una seccion mas alta que la ventana (o con
  // zoom alto) nunca alcanzaba el 15% visible y se quedaba en opacity 0.
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('show');
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0, rootMargin: '0px 0px -25% 0px' }
  );

  revealEls.forEach((el) => observer.observe(el));
}

// Deriva lenta de nubes y cordilleras. Vitra las anima con keyframes infinitos
// sobre capas de 200-400% con mascara SVG; eso obliga a recomponer capas
// enormes cada frame. Avanzar transform cada 50 ms (20 Hz) conserva el mismo
// movimiento visible con una fraccion del coste, y funciona en cualquier
// navegador con o sin scroll-driven animations.
function initializeSceneryDrift() {
  const home = document.querySelector('#home.vitra-scenery-inline');
  if (!home || reduceMotion()) return;

  const styles = getComputedStyle(home);
  const speed = parseFloat(styles.getPropertyValue('--vitra-scenery-speed')) || 1;
  const layers = [
    { el: home.querySelector('.vitra-scenery-clouds'), base: 400 / speed, landscapeOnly: true },
    { el: home.querySelector('.vitra-scenery-ridge-far'), base: 480 / speed, landscapeOnly: false },
    { el: home.querySelector('.vitra-scenery-ridge-mid'), base: 160 / speed, landscapeOnly: false },
  ].filter((layer) => layer.el);
  if (!layers.length) return;

  // Vitra duplica --vitra-scenery-span y el ancho de las cordilleras en
  // retrato (aspect-ratio <= 4/5) para mantener la misma velocidad en px.
  const portrait = window.matchMedia('(max-aspect-ratio: 4/5)');
  let elapsed = 0;
  let last = performance.now();
  const step = () => {
    const now = performance.now();
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    // Mismo apagado que aplica Vitra cuando el hero sale de pantalla; la
    // pestana oculta tambien congela (el intervalo se limita a 1 Hz ahi).
    // Si se activa reduced-motion con la pagina abierta, la deriva para.
    if (reduceMotion() || document.hidden || home.classList.contains('vitra-motion-paused')) return;
    elapsed += dt;
    for (const layer of layers) {
      const duration = layer.base * (portrait.matches && !layer.landscapeOnly ? 2 : 1);
      const phase = (elapsed / duration) % 1;
      layer.el.style.transform = `translateX(${(-phase * 50).toFixed(4)}%) skew(0.3deg)`;
    }
  };
  window.setInterval(step, 50);
}

document.addEventListener('DOMContentLoaded', () => {
  setTimeout(initializeSwiper, 100);
  setTimeout(initializeGuidesSwiper, 100);
  initializeProjectPeek();
  initializeRevealObserver();
  initializeSceneryDrift();
});
