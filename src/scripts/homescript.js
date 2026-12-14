// @ts-nocheck

// Coverflow "apilado" para los dos carruseles: las tarjetas vecinas se meten
// detras de la central (stretch las acerca, depth y scale las alejan) en vez
// de quedar en fila y cortadas por el borde del carrusel. Las que estan a mas
// de una posicion se desvanecen por CSS. Con movimiento reducido, efecto plano.
const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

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
    autoplay: {
      delay: 2000,
      disableOnInteraction: false,
    },

    pagination: {
      el: '.swiper-pagination',
      clickable: true,
    },

    grabCursor: true,
    keyboard: {
      enabled: true,
      onlyInViewport: false,
    },
  });

  stackSwiper(swiper);

  // El autoplay corria tambien con la galeria fuera de pantalla, moviendo
  // slides que nadie estaba viendo.
  const el = swiper.el;
  if (el && swiper.autoplay && 'IntersectionObserver' in window) {
    new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) swiper.autoplay.start();
          else swiper.autoplay.stop();
        }
      },
      { rootMargin: '100px' }
    ).observe(el);
  }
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

    autoplay: {
      delay: 3500,
      disableOnInteraction: false,
      pauseOnMouseEnter: true,
    },

    watchSlidesProgress: true,
    coverflowEffect: stackedCoverflow(),

    keyboard: {
      enabled: true,
      onlyInViewport: true,
    },

    on: {
      init: paintDots,
      realIndexChange: paintDots,
      progress: fadeFarSlides,
    },
  });
  paintDots(swiper);
  stackSwiper(swiper);

  // Igual que la galeria: no avanza mientras no se ve.
  if (swiper.autoplay && 'IntersectionObserver' in window) {
    new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) swiper.autoplay.start();
          else swiper.autoplay.stop();
        }
      },
      { rootMargin: '100px' }
    ).observe(el);
  }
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
}

function initializeRevealObserver() {
  const revealEls = document.querySelectorAll('.reveal, .reveal-left, .reveal-right, .reveal-scale');
  if (!revealEls.length) return;

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('show');
        }
      });
    },
    { threshold: 0.15, rootMargin: '0px 0px -10% 0px' }
  );

  revealEls.forEach((el) => observer.observe(el));
}

document.addEventListener('DOMContentLoaded', () => {
  setTimeout(initializeSwiper, 100);
  setTimeout(initializeGuidesSwiper, 100);
  initializeProjectPeek();
  initializeRevealObserver();
});
